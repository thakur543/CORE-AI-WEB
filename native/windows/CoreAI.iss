[Setup]
AppId=CORE-AI-Preview
AppName=CORE AI
AppVersion=0.16.3-preview
DefaultDirName={localappdata}\Programs\CORE AI
DefaultGroupName=CORE AI
PrivilegesRequired=lowest
OutputDir=..\..\dist
OutputBaseFilename=CORE-AI-Windows-Setup-preview
Compression=lzma2
SolidCompression=yes
UninstallDisplayIcon={app}\CORE AI.exe
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
[Files]
Source: "..\..\dist\windows\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{group}\CORE AI"; Filename: "{app}\CORE AI.exe"
Name: "{autodesktop}\CORE AI"; Filename: "{app}\CORE AI.exe"
