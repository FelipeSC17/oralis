' Abre o iniciar-sistema.ps1 sem nenhuma janela na tela.
Set fso = CreateObject("Scripting.FileSystemObject")
pasta = fso.GetParentFolderName(WScript.ScriptFullName)
CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -File """ & pasta & "\iniciar-sistema.ps1""", 0, True
