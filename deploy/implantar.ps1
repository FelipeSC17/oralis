# Instala ou atualiza o Oralis no servidor do Oracle.
# Uso (no PowerShell, dentro de C:\Users\felip\SISTEMA\deploy):  .\implantar.ps1 -IP 1.2.3.4
# Nada secreto aparece na tela. As senhas de produção ficam só no servidor (e são reaproveitadas nas atualizações).
param(
    [Parameter(Mandatory)] [string] $IP,
    [string] $Dominio = 'oralis-clinica.duckdns.org',
    [switch] $SoPreparar   # gera o pacote e as configurações sem enviar (para testar)
)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$chave = Join-Path $env:USERPROFILE '.ssh\oralis_oracle'
$destino = "ubuntu@$IP"
$sshOpts = @('-i', $chave, '-o', 'StrictHostKeyChecking=accept-new', '-o', 'ConnectTimeout=15')
$utf8 = New-Object System.Text.UTF8Encoding($false)
$temp = Join-Path $env:TEMP 'oralis-implantacao'
Remove-Item -Recurse -Force $temp -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force $temp | Out-Null

function Ler([string]$arquivo, [string]$nome) {
    $linha = [System.IO.File]::ReadAllLines($arquivo, $utf8) | Where-Object { $_ -match "^$nome=" } | Select-Object -First 1
    if (-not $linha) { throw "$nome não encontrado em $arquivo" }
    $linha.Substring($nome.Length + 1).Trim()
}
function Segredo { $b = New-Object byte[] 32; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | ForEach-Object { $_.ToString('x2') }) }

# 1) Configurações de produção (geradas aqui, enviadas uma vez; o servidor guarda as dele)
$banco = Ler (Join-Path $PSScriptRoot 'supabase.txt') 'ORALIS'
$bancoEvolution = Ler (Join-Path $PSScriptRoot 'supabase.txt') 'EVOLUTION'
$appSecret = Ler (Join-Path $raiz 'backend\.env') 'APP_SECRET'   # o mesmo do notebook: abre a chave da IA salva no painel
$chaveEvolution = Segredo
$segredoWebhook = Segredo

[System.IO.File]::WriteAllText("$temp\.env", "DOMINIO=$Dominio`n", $utf8)
[System.IO.File]::WriteAllText("$temp\.env.producao", @"
DATABASE_URL=$banco
APP_SECRET=$appSecret
EVOLUTION_API_KEY=$chaveEvolution
WEBHOOK_SECRET=$segredoWebhook
CLINIC_NAME=Sorriso Perfeito
CLINIC_TIMEZONE=America/Sao_Paulo
"@.Replace("`r`n", "`n"), $utf8)
$modelo = [System.IO.File]::ReadAllText((Join-Path $PSScriptRoot '.env.evolution.example'), $utf8)
$modelo = $modelo -replace '(?m)^AUTHENTICATION_API_KEY=.*$', "AUTHENTICATION_API_KEY=$chaveEvolution"
$modelo = $modelo -replace '(?m)^DATABASE_CONNECTION_URI=.*$', "DATABASE_CONNECTION_URI=$bancoEvolution"
[System.IO.File]::WriteAllText("$temp\.env.evolution", $modelo.Replace("`r`n", "`n"), $utf8)

# 2) Pacote do sistema (sem node_modules, builds, senhas, bancos locais nem logs)
$pacote = "$temp\oralis.tar.gz"
Push-Location $raiz
& tar.exe -czf $pacote `
    --exclude=node_modules --exclude=.next --exclude='.next-*' --exclude=dist `
    --exclude='.env' --exclude='.env.producao' --exclude='.env.evolution' --exclude='supabase.txt' `
    --exclude=backups --exclude=logs --exclude='*.db' --exclude='*.db-journal' --exclude=migrations-sqlite-antigas `
    backend frontend deploy
Pop-Location
if ($LASTEXITCODE -ne 0) { throw 'Falha ao montar o pacote' }
Write-Host ("Pacote pronto: {0:N1} MB" -f ((Get-Item $pacote).Length / 1MB))
if ($SoPreparar) { Write-Host "Preparação conferida em $temp (nada enviado)."; return }

# 3) Espera a máquina terminar a configuração automática (Docker, portas, DuckDNS)
# Daqui em diante os erros dos programas externos (ssh/scp) são checados pelo $LASTEXITCODE:
# no PowerShell 5.1, com 'Stop', qualquer aviso do ssh interromperia o script.
$ErrorActionPreference = 'Continue'
Write-Host "Aguardando o servidor $IP ficar pronto..."
for ($i = 0; $i -lt 60; $i++) {
    & ssh.exe @sshOpts $destino 'test -f /var/log/oralis-pronto && docker version --format x' 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { break }
    Start-Sleep -Seconds 20
}
if ($LASTEXITCODE -ne 0) { throw 'O servidor não ficou pronto em 20 minutos' }

# 4) Envia e instala. As configurações só são copiadas se o servidor ainda não tiver as dele.
& scp.exe @sshOpts $pacote "$temp\.env" "$temp\.env.producao" "$temp\.env.evolution" "${destino}:/home/ubuntu/oralis/"
if ($LASTEXITCODE -ne 0) { throw 'Falha ao enviar os arquivos' }
$remoto = @'
set -e
cd /home/ubuntu/oralis
tar -xzf oralis.tar.gz && rm oralis.tar.gz
for f in .env .env.producao .env.evolution; do
  if [ -f "deploy/$f" ]; then rm -f "$f"; else mv "$f" "deploy/$f"; fi
done
chmod 600 deploy/.env*
cd deploy
sudo docker compose up -d --build
# O Caddyfile é um arquivo montado e o pacote o substitui por um novo: só reiniciando o Caddy ele lê a versão nova (~2 s).
sudo docker compose restart caddy
sleep 20
sudo sh criar-instancia.sh
sudo docker compose ps
'@
& ssh.exe @sshOpts $destino $remoto.Replace("`r`n", "`n")
if ($LASTEXITCODE -ne 0) { throw 'Falha na instalação no servidor' }
Remove-Item -Recurse -Force $temp
Write-Host "Pronto! Abra https://$Dominio"
