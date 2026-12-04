; Hamza installer hooks: show the Arabic name (همزة) for the Start menu entry, shortcuts and the
; Apps & features entry. The product name, install folder and file names stay ASCII ("Hamza") so
; updates keep installing over the same copy.

!macro NSIS_HOOK_PREINSTALL
  ; Remove misspelled shortcuts left by v1.14.1 before the installer creates the corrected shortcuts.
  Delete "$SMPROGRAMS\حمزة.lnk"
  Delete "$DESKTOP\حمزة.lnk"
!macroend

!macro NSIS_HOOK_POSTINSTALL
  IfFileExists "$SMPROGRAMS\${PRODUCTNAME}.lnk" 0 aaz_no_start_lnk
    Delete "$SMPROGRAMS\همزة.lnk"
    Rename "$SMPROGRAMS\${PRODUCTNAME}.lnk" "$SMPROGRAMS\همزة.lnk"
  aaz_no_start_lnk:
  IfFileExists "$DESKTOP\${PRODUCTNAME}.lnk" 0 aaz_no_desktop_lnk
    Delete "$DESKTOP\همزة.lnk"
    Rename "$DESKTOP\${PRODUCTNAME}.lnk" "$DESKTOP\همزة.lnk"
  aaz_no_desktop_lnk:
  WriteRegStr SHCTX "${UNINSTKEY}" "DisplayName" "همزة"
!macroend

!macro NSIS_HOOK_PREUNINSTALL
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  Delete "$SMPROGRAMS\همزة.lnk"
  Delete "$DESKTOP\همزة.lnk"
  Delete "$SMPROGRAMS\حمزة.lnk"
  Delete "$DESKTOP\حمزة.lnk"
!macroend
