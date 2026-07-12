; ForgePilot v1.0.0 Windows Installer (NSIS)
; Compile: makensis forgepilot.nsi

!define PRODUCT_NAME "ForgePilot"
!define PRODUCT_VERSION "1.0.0"
!define PRODUCT_PUBLISHER "ForgePilot"
!define PRODUCT_WEB_SITE "https://github.com/PRojas01/ForgePilot"
!define PRODUCT_DIR_REGKEY "Software\Microsoft\Windows\CurrentVersion\App Paths\forgepilot.bat"
!define PRODUCT_UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${PRODUCT_NAME}"
!define PRODUCT_UNINST_ROOT_KEY "HKLM"

SetCompressor lzma
RequestExecutionLevel admin

Name "${PRODUCT_NAME} ${PRODUCT_VERSION}"
OutFile "forgepilot-v${PRODUCT_VERSION}-win-x64.exe"
InstallDir "$PROGRAMFILES64\ForgePilot"
InstallDirRegKey HKLM "${PRODUCT_DIR_REGKEY}" ""
ShowInstDetails show
ShowUnInstDetails show

; Files to install
Section "ForgePilot" SEC01
  SetOutPath "$INSTDIR"
  File /r "installer-payload\*.*"

  ; Create launcher
  SetOutPath "$INSTDIR"
  File "forgepilot.bat"

  ; Add to PATH
  Push "$INSTDIR"
  Call AddToPath

  ; Create shortcuts
  CreateDirectory "$SMPROGRAMS\ForgePilot"
  CreateShortCut "$SMPROGRAMS\ForgePilot\ForgePilot CLI.lnk" "$INSTDIR\forgepilot.bat"
  CreateShortCut "$SMPROGRAMS\ForgePilot\Uninstall.lnk" "$INSTDIR\uninstall.exe"
  CreateShortCut "$DESKTOP\ForgePilot.lnk" "$INSTDIR\forgepilot.bat"
SectionEnd

; Uninstaller
Section -AdditionalIcons
  WriteIniStr "$INSTDIR\${PRODUCT_NAME}.url" "InternetShortcut" "URL" "${PRODUCT_WEB_SITE}"
  WriteUninstaller "$INSTDIR\uninstall.exe"
  WriteRegStr HKLM "${PRODUCT_DIR_REGKEY}" "" "$INSTDIR\forgepilot.bat"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "DisplayName" "$(^Name)"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "UninstallString" "$INSTDIR\uninstall.exe"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "DisplayVersion" "${PRODUCT_VERSION}"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "Publisher" "${PRODUCT_PUBLISHER}"
SectionEnd

Section Uninstall
  Delete "$INSTDIR\${PRODUCT_NAME}.url"
  Delete "$INSTDIR\uninstall.exe"
  RMDir /r "$INSTDIR"
  RMDir /r "$SMPROGRAMS\ForgePilot"

  ; Remove from PATH
  Push "$INSTDIR"
  Call un.RemoveFromPath

  DeleteRegKey ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}"
  DeleteRegKey HKLM "${PRODUCT_DIR_REGKEY}"
SectionEnd

; ── PATH manipulation functions ──────────────────────────────────────────────
Function AddToPath
  Exch $0
  Push $1
  Push $2
  ReadRegStr $1 HKCU "Environment" "PATH"
  StrCpy $2 $1
  DetailPrint "Adding to PATH: $0"
  StrCmp $2 "" AddPath
  StrCpy $2 "$1;$0"
  Goto AddPathCont
AddPath:
  StrCpy $2 "$0"
AddPathCont:
  WriteRegExpandStr HKCU "Environment" "PATH" $2
  SendMessage ${HWND_BROADCAST} ${WM_WININICHANGE} 0 "STR:Environment" /TIMEOUT=5000
  Pop $2
  Pop $1
  Pop $0
FunctionEnd

Function RemoveFromPath
  Exch $0
  Push $1
  Push $2
  ReadRegStr $1 HKCU "Environment" "PATH"
  StrCpy $2 ""
  DetailPrint "Removing from PATH: $0"
  StrCmp $1 "" Done
  Push $1
  Push "$0;"
  Call un.StrStr
  Pop $1
  StrCmp $1 "" NoSemi
    Push $1
    Push "$0;"
    Call un.StrDel
    Pop $1
    Goto Write
NoSemi:
  Push $1
  Push ";$0"
  Call un.StrStr
  Pop $1
  StrCmp $1 "" NoEnd
    Push $1
    Push ";$0"
    Call un.StrDel
    Pop $1
    Goto Write
NoEnd:
  Push $1
  Push "$0"
  Call un.StrDel
  Pop $1
Write:
  StrCmp $1 "" WriteEmpty
  WriteRegExpandStr HKCU "Environment" "PATH" $1
  SendMessage ${HWND_BROADCAST} ${WM_WININICHANGE} 0 "STR:Environment" /TIMEOUT=5000
  Goto Done
WriteEmpty:
  DeleteRegValue HKCU "Environment" "PATH"
Done:
  Pop $2
  Pop $1
  Pop $0
FunctionEnd

Function un.StrStr
  Exch $R1
  Exch
  Exch $R2
  Push $R3
  Push $R4
  Push $R5
  StrLen $R3 $R1
  StrCpy $R4 0
  StrLen $R5 $R2
  loop:
    StrCpy $R1 $R2 $R3 $R4
    StrCmp $R1 "" done
    StrCmp $R1 $R1 found
    IntOp $R4 $R4 + 1
    Goto loop
  found:
    StrCpy $R1 $R2 "" $R4
    IntOp $R4 $R4 + $R3
    Goto done2
  done:
    StrCpy $R1 ""
  done2:
    Pop $R5
    Pop $R4
    Pop $R3
    Pop $R2
    Exch $R1
FunctionEnd

Function un.StrDel
  Exch $R1
  Exch
  Exch $R2
  Push $R3
  Push $R4
  Push $R5
  StrLen $R3 $R1
  StrCpy $R4 0
  StrLen $R5 $R2
  loop:
    StrCpy $R1 $R2 $R3 $R4
    StrCmp $R1 "" done
    StrCmp $R1 $R1 found
    IntOp $R4 $R4 + 1
    Goto loop
  found:
    StrCpy $R2 $R2 $R4
    IntOp $R4 $R4 + $R3
    StrCpy $R1 $R2 "" $R4
    StrCpy $R2 $R2$R1
  done:
    Pop $R5
    Pop $R4
    Pop $R3
    Pop $R2
    Exch $R2
FunctionEnd
