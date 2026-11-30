# Mantém o sistema ligado: se cair, liga de novo. Roda pela tarefa "Sorriso Perfeito" do Windows.
$raiz = Split-Path -Parent $PSScriptRoot
$pastaLogs = Join-Path $raiz 'logs'
New-Item -ItemType Directory -Force $pastaLogs | Out-Null
Set-Location $raiz

# Uma cópia só: se já houver outra rodando, esta sai (duas cópias derrubariam uma à outra).
$trava = New-Object System.Threading.Mutex($false, 'Local\OralisSistema')
if (-not $trava.WaitOne(0)) { exit }

# O banco (e a Evolution) rodam no Docker: sem ele aberto, o Oralis liga mas não funciona.
$dockerCli = 'C:\Program Files\Docker\Docker\resources\bin\docker.exe'
$dockerApp = 'C:\Program Files\Docker\Docker\Docker Desktop.exe'
function Garantir-Banco {
    if (-not (Test-Path $dockerCli)) { return }
    & $dockerCli info *> $null
    if ($LASTEXITCODE -ne 0 -and (Test-Path $dockerApp)) {
        if (-not (Get-Process 'Docker Desktop' -ErrorAction SilentlyContinue)) { Start-Process $dockerApp }
        # Espera o Docker ligar (até 3 minutos).
        for ($i = 0; $i -lt 36; $i++) {
            Start-Sleep -Seconds 5
            & $dockerCli info *> $null
            if ($LASTEXITCODE -eq 0) { break }
        }
    }
    # Espera o banco aceitar conexões (até 1 minuto).
    for ($i = 0; $i -lt 12; $i++) {
        & $dockerCli exec oralis_banco_local pg_isready -U oralis *> $null
        if ($LASTEXITCODE -eq 0) { return }
        & $dockerCli start oralis_banco_local *> $null
        Start-Sleep -Seconds 5
    }
}

while ($true) {
    Garantir-Banco
    # Libera as portas caso tenha sobrado algo de uma execução anterior.
    foreach ($porta in 3000, 3333) {
        Get-NetTCPConnection -State Listen -LocalPort $porta -ErrorAction SilentlyContinue | ForEach-Object {
            & taskkill.exe /PID $_.OwningProcess /T /F 2>$null | Out-Null
        }
    }
    # O log da vez anterior fica guardado: é nele que está o motivo da queda.
    $log = Join-Path $pastaLogs 'sistema.log'
    if (Test-Path $log) { Move-Item $log (Join-Path $pastaLogs 'sistema-anterior.log') -Force }
    & cmd.exe /c "npm.cmd run dev > `"$log`" 2>&1"
    Start-Sleep -Seconds 5
}
