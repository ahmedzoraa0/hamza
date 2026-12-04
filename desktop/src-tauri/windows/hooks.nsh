; Hamza installer hooks: show the corrected Arabic name (همزة) in shortcuts and Apps & features.
; Keep productName, install folder and executable names ASCII for in-place update compatibility.

!macro NSIS_HOOK_PREINSTALL
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ; Remove incorrectly spelled shortcuts created by v1.14.1 before renaming the new shortcuts.
  Delete "$SMPROGRAMS\حمزة.lnk"
  Delete "$DESKTOP\حمزة.lnk"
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
