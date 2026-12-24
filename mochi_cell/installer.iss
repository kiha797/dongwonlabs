; 모찌셀 설치 프로그램 (Inno Setup 6)
; GitHub 의 .github/workflows/release.yml 이 자동으로 만듭니다.
; (dist 는 mochi_cell/app 화면과 mochi_cell/desk 를 묶어 빌드한 결과)
#define MyAppName "모찌셀"
#ifndef MyAppVersion
  #define MyAppVersion "1.0.0"
#endif
#define MyAppPublisher "동원LABS (동원약품그룹)"
#define MyAppExeName "MochiCell.exe"

[Setup]
AppId={{B7F06182-93A4-4F01-C162-MOCHICELL001}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL=https://labs.ipharmkorea.com
DefaultDirName={autopf}\MochiCell
DefaultGroupName={#MyAppName}
OutputDir=installer_output
OutputBaseFilename=MochiCell_Setup
SetupIconFile=dist\cell.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequiredOverridesAllowed=dialog
ChangesAssociations=yes
CloseApplications=yes

[Languages]
Name: "korean"; MessagesFile: "compiler:Languages\Korean.isl"

[Tasks]
Name: "desktopicon"; Description: "바탕화면에 바로가기 만들기"; GroupDescription: "추가 작업:"

[Files]
; 화면을 그리는 Microsoft Edge WebView2 런타임 (없는 PC 에만 설치)
Source: "dist\MicrosoftEdgeWebview2Setup.exe"; DestDir: "{tmp}"; Flags: deleteafterinstall; Check: NeedsWebView2
Source: "dist\MochiCell.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "dist\licenses\*"; DestDir: "{app}\licenses"; Flags: ignoreversion recursesubdirs

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{group}\{#MyAppName} 제거"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Registry]
; 오른쪽 클릭 메뉴 「모찌셀로 열기」
Root: HKA; Subkey: "Software\Classes\SystemFileAssociations\.xlsx\shell\MochiCell"; ValueType: string; ValueName: ""; ValueData: "모찌셀로 열기"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\SystemFileAssociations\.xlsx\shell\MochiCell"; ValueType: string; ValueName: "Icon"; ValueData: "{app}\{#MyAppExeName}"
Root: HKA; Subkey: "Software\Classes\SystemFileAssociations\.xlsx\shell\MochiCell\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""
Root: HKA; Subkey: "Software\Classes\SystemFileAssociations\.xlsm\shell\MochiCell"; ValueType: string; ValueName: ""; ValueData: "모찌셀로 열기"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\SystemFileAssociations\.xlsm\shell\MochiCell"; ValueType: string; ValueName: "Icon"; ValueData: "{app}\{#MyAppExeName}"
Root: HKA; Subkey: "Software\Classes\SystemFileAssociations\.xlsm\shell\MochiCell\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""
Root: HKA; Subkey: "Software\Classes\SystemFileAssociations\.csv\shell\MochiCell"; ValueType: string; ValueName: ""; ValueData: "모찌셀로 열기"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\SystemFileAssociations\.csv\shell\MochiCell"; ValueType: string; ValueName: "Icon"; ValueData: "{app}\{#MyAppExeName}"
Root: HKA; Subkey: "Software\Classes\SystemFileAssociations\.csv\shell\MochiCell\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""
; 엑셀이 없는 PC 에서는 .xlsx · .xlsm 을 두 번 누르면 모찌셀로 열리게 (엑셀 등 다른 프로그램이 있으면 그대로 둔다)
Root: HKA; Subkey: "Software\Classes\.xlsx"; ValueType: string; ValueName: ""; ValueData: "MochiCell_xlsx"; Flags: uninsdeletevalue; Check: NoOtherApp('.xlsx')
Root: HKA; Subkey: "Software\Classes\MochiCell_xlsx"; ValueType: string; ValueName: ""; ValueData: "통합 문서"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\MochiCell_xlsx\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#MyAppExeName},0"
Root: HKA; Subkey: "Software\Classes\MochiCell_xlsx\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""
Root: HKA; Subkey: "Software\Classes\.xlsm"; ValueType: string; ValueName: ""; ValueData: "MochiCell_xlsm"; Flags: uninsdeletevalue; Check: NoOtherApp('.xlsm')
Root: HKA; Subkey: "Software\Classes\MochiCell_xlsm"; ValueType: string; ValueName: ""; ValueData: "매크로 통합 문서"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\MochiCell_xlsm\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#MyAppExeName},0"
Root: HKA; Subkey: "Software\Classes\MochiCell_xlsm\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""

[Run]
Filename: "{tmp}\MicrosoftEdgeWebview2Setup.exe"; Parameters: "/silent /install"; StatusMsg: "Microsoft Edge WebView2 설치 중..."; Flags: waituntilterminated; Check: NeedsWebView2
Filename: "{app}\{#MyAppExeName}"; Description: "모찌셀 지금 실행"; Flags: nowait postinstall skipifsilent
; 자동 업데이트(조용히 설치)가 끝나면 프로그램을 다시 켠다
Filename: "{app}\{#MyAppExeName}"; Flags: nowait; Check: WizardSilent

[UninstallRun]
Filename: "taskkill"; Parameters: "/f /im {#MyAppExeName}"; Flags: runhidden; RunOnceId: "KillApp"

; 자동 업데이트 때는 설치 화면 대신 "업데이트하고 있어요" 창
#include "..\shared\installer_update.iss"

[Code]
function NeedsWebView2: Boolean;
var v: String;
begin
  Result := not (RegQueryStringValue(HKLM, 'SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', v) and (v <> '') and (v <> '0.0.0.0'))
        and not (RegQueryStringValue(HKCU, 'Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', v) and (v <> '') and (v <> '0.0.0.0'));
end;

function NoOtherApp(Ext: String): Boolean;
var cur: String;
begin
  Result := True;
  if RegQueryStringValue(HKCR, Ext, '', cur) then
    if (cur <> '') and (Pos('MochiCell', cur) = 0) then Result := False;
end;
