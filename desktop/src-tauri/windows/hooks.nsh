; Hamza installer hooks: show the Arabic name (حمزة) for the Start menu entry, shortcuts and the
; Apps & features entry. The product name, install folder and file names stay ASCII ("Hamza") so
; updates keep installing over the same copy.

!macro NSIS_HOOK_PREINSTALL
!macroend

!macro NSIS_HOOK_POSTINSTALL
  IfFileExists "$SMPROGRAMS\${PRODUCTNAME}.lnk" 0 aaz_no_start_lnk
    Delete "$SMPROGRAMS\حمزة.lnk"
    Rename "$SMPROGRAMS\${PRODUCTNAME}.lnk" "$SMPROGRAMS\حمزة.lnk"
  aaz_no_start_lnk:
  IfFileExists "$DESKTOP\${PRODUCTNAME}.lnk" 0 aaz_no_desktop_lnk
    Delete "$DESKTOP\حمزة.lnk"
    Rename "$DESKTOP\${PRODUCTNAME}.lnk" "$DESKTOP\حمزة.lnk"
  aaz_no_desktop_lnk:
  WriteRegStr SHCTX "${UNINSTKEY}" "DisplayName" "حمزة"
!macroend

!macro NSIS_HOOK_PREUNINSTALL
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  Delete "$SMPROGRAMS\حمزة.lnk"
  Delete "$DESKTOP\حمزة.lnk"
!macroend
