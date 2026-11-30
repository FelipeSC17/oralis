# Cria a tarefa "Sorriso Perfeito": o sistema liga sozinho quando você entra no Windows.
# Para desfazer: Unregister-ScheduledTask -TaskName 'Sorriso Perfeito' -Confirm:$false
$usuario = "$env:USERDOMAIN\$env:USERNAME"
$oculto = Join-Path $PSScriptRoot 'iniciar-oculto.vbs'

$acao = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument "`"$oculto`"" -WorkingDirectory (Split-Path -Parent $PSScriptRoot)
$gatilho = New-ScheduledTaskTrigger -AtLogOn -User $usuario
$ajustes = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew -StartWhenAvailable
$quem = New-ScheduledTaskPrincipal -UserId $usuario -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName 'Sorriso Perfeito' -Action $acao -Trigger $gatilho -Settings $ajustes -Principal $quem -Force | Out-Null
Start-ScheduledTask -TaskName 'Sorriso Perfeito'
Write-Host 'Pronto! Aguarde cerca de 30 segundos e abra http://localhost:3000'
