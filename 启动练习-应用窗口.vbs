' Hejian - open the trainer in a dedicated Microsoft Edge app window.
' SAC-safe fallback: Edge is Microsoft-signed, so this works even when
' Smart App Control blocks unsigned .exe files.
Option Explicit
Dim fso, shell, scriptDir, source, baseDir, appDir, appHtml, profile, edge, url, args

Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
source = fso.BuildPath(scriptDir, "xiaohe-trainer.html")
If Not fso.FileExists(source) Then
  MsgBox "Cannot find xiaohe-trainer.html next to this script.", vbExclamation, "Hejian"
  WScript.Quit 1
End If

baseDir = fso.BuildPath(shell.ExpandEnvironmentStrings("%LOCALAPPDATA%"), "HejianXiaohe")
appDir = fso.BuildPath(baseDir, "EdgeApp")
profile = fso.BuildPath(appDir, "profile")
appHtml = fso.BuildPath(appDir, "app.html")

EnsureFolder baseDir
EnsureFolder appDir
EnsureFolder profile

' Keep a stable copy so the app window, localStorage and progress survive even if
' the project folder is moved. Refresh it on each launch so updates apply.
fso.CopyFile source, appHtml, True

edge = FindEdge()
If edge = "" Then
  MsgBox "Microsoft Edge was not found. Please install Edge or run the Electron EXE on a PC without Smart App Control.", vbExclamation, "Hejian"
  WScript.Quit 1
End If

url = "file:///" & Replace(Replace(appHtml, "\", "/"), " ", "%20")
args = "--app=" & Chr(34) & url & Chr(34) & _
       " --user-data-dir=" & Chr(34) & profile & Chr(34) & _
       " --start-maximized --no-first-run --no-default-browser-check"

' 1 = normal window, False = don't wait for Edge to exit.
shell.Run Chr(34) & edge & Chr(34) & " " & args, 1, False

Sub EnsureFolder(p)
  If Not fso.FolderExists(p) Then fso.CreateFolder p
End Sub

Function FindEdge()
  Dim candidates, p, regPath
  candidates = Array( _
    shell.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\Microsoft\Edge\Application\msedge.exe", _
    shell.ExpandEnvironmentStrings("%ProgramFiles%") & "\Microsoft\Edge\Application\msedge.exe", _
    shell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Microsoft\Edge\Application\msedge.exe")
  For Each p In candidates
    If fso.FileExists(p) Then
      FindEdge = p
      Exit Function
    End If
  Next
  On Error Resume Next
  regPath = shell.RegRead("HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe\")
  If Err.Number = 0 Then
    If fso.FileExists(regPath) Then
      FindEdge = regPath
      Exit Function
    End If
  End If
  Err.Clear
  On Error GoTo 0
  FindEdge = ""
End Function
