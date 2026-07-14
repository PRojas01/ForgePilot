; ForgePilot Windows Installer
; NSIS Script for creating Windows installer

!include "MUI2.nsh"
!include "FileFunc.nsh"

; ── General ──────────────────────────────────────────────────────────────────
Name "ForgePilot"
OutFile "ForgePilot-Setup.exe"
InstallDir "$PROGRAMFILES\ForgePilot"
InstallDirRegKey HKLM "Software\ForgePilot" "InstallDir"
RequestExecutionLevel admin
Unicode True

; ── Version Info ─────────────────────────────────────────────────────────────
VIProductVersion "1.2.0.0"
VIAddVersionKey "ProductName" "ForgePilot"
VIAddVersionKey "CompanyName" "ForgePilot"
VIAddVersionKey "FileDescription" "AI-Powered Industrial Process Automation Framework"
VIAddVersionKey "FileVersion" "1.2.0"
VIAddVersionKey "ProductVersion" "1.2.0"
VIAddVersionKey "LegalCopyright" "MIT License"

; ── MUI Settings ────────────────────────────────────────────────────────────
!define MUI_ABORTWARNING
!define MUI_ICON "${NSISDIR}\Contrib\Graphics\Icons\modern-install.ico"
!define MUI_UNICON "${NSISDIR}\Contrib\Graphics\Icons\modern-uninstall.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${NSISDIR}\Contrib\Graphics\Wizard\win.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_BITMAP "${NSISDIR}\Contrib\Graphics\Header\win.bmp"

; ── Pages ────────────────────────────────────────────────────────────────────
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_LICENSE "LICENSE"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

; ── Languages ────────────────────────────────────────────────────────────────
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Spanish"

; ── Installer Init ───────────────────────────────────────────────────────────
Function .onInit
  ; Check if already installed
  ReadRegStr $0 HKLM "Software\ForgePilot" "InstallDir"
  StrCmp $0 "" done
  MessageBox MB_YESNO|MB_ICONQUESTION "ForgePilot is already installed.$\n$\nDo you want to uninstall the previous version?" IDYES uninst done
  uninst:
    ExecWait '"$0\uninstall.exe" /S _?=$0'
  done:
FunctionEnd

; ── Install Section ──────────────────────────────────────────────────────────
Section "ForgePilot (required)" SecMain
  SectionIn RO
  
  ; Set output path to installation directory
  SetOutPath "$INSTDIR"
  
  ; Create uninstaller
  WriteUninstaller "$INSTDIR\uninstall.exe"
  
  ; Install main executable
  File "forgepilot.exe"
  
  ; Install supporting files
  File "LICENSE"
  File "README.md"
  
  ; Create directories for components
  CreateDirectory "$INSTDIR\cli"
  CreateDirectory "$INSTDIR\components"
  CreateDirectory "$INSTDIR\templates"
  CreateDirectory "$INSTDIR\docs"
  
  ; Store installation folder
  WriteRegStr HKLM "Software\ForgePilot" "InstallDir" "$INSTDIR"
  
  ; Create uninstaller entries
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\ForgePilot" "DisplayName" "ForgePilot"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\ForgePilot" "UninstallString" '"$INSTDIR\uninstall.exe"'
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\ForgePilot" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\ForgePilot" "DisplayVersion" "1.2.0"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\ForgePilot" "Publisher" "ForgePilot"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\ForgePilot" "DisplayIcon" "$INSTDIR\forgepilot.exe"
  WriteRegDWORD HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\ForgePilot" "NoModify" 1
  WriteRegDWORD HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\ForgePilot" "NoRepair" 1
  
  ; Get size of installed files
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\ForgePilot" "EstimatedSize" "$0"
  
  ; Create Start Menu shortcuts
  CreateDirectory "$SMPROGRAMS\ForgePilot"
  CreateShortCut "$SMPROGRAMS\ForgePilot\ForgePilot.lnk" "$INSTDIR\forgepilot.exe"
  CreateShortCut "$SMPROGRAMS\ForgePilot\Uninstall.lnk" "$INSTDIR\uninstall.exe"
  
  ; Create Desktop shortcut (optional)
  CreateShortCut "$DESKTOP\ForgePilot.lnk" "$INSTDIR\forgepilot.exe"
  
  ; Add to PATH
  EnVar::AddValue "Path" "$INSTDIR"
  
  ; Display installation complete message
  MessageBox MB_OK "ForgePilot has been installed successfully!$\n$\nOpen Command Prompt and run 'forgepilot --help' to get started."
SectionEnd

; ── Uninstall Section ────────────────────────────────────────────────────────
Section "Uninstall"
  ; Remove files
  Delete "$INSTDIR\forgepilot.exe"
  Delete "$INSTDIR\LICENSE"
  Delete "$INSTDIR\README.md"
  Delete "$INSTDIR\uninstall.exe"
  
  ; Remove directories
  RMDir /r "$INSTDIR\cli"
  RMDir /r "$INSTDIR\components"
  RMDir /r "$INSTDIR\templates"
  RMDir /r "$INSTDIR\docs"
  RMDir "$INSTDIR"
  
  ; Remove from PATH
  EnVar::DeleteValue "Path" "$INSTDIR"
  
  ; Remove Start Menu shortcuts
  Delete "$SMPROGRAMS\ForgePilot\ForgePilot.lnk"
  Delete "$SMPROGRAMS\ForgePilot\Uninstall.lnk"
  RMDir "$SMPROGRAMS\ForgePilot"
  
  ; Remove Desktop shortcut
  Delete "$DESKTOP\ForgePilot.lnk"
  
  ; Remove registry keys
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\ForgePilot"
  DeleteRegKey HKLM "Software\ForgePilot"
  
  MessageBox MB_OK "ForgePilot has been uninstalled successfully."
SectionEnd
