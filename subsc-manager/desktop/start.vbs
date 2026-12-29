' Runs start.mjs without a console window. (ASCII only: Windows reads .vbs as Shift_JIS)
Set fso = CreateObject("Scripting.FileSystemObject")
script = fso.BuildPath(fso.GetParentFolderName(WScript.ScriptFullName), "start.mjs")
CreateObject("WScript.Shell").Run "node """ & script & """", 0, False
