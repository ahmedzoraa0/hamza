; Both installation scopes use the NSIS shell context selected by MultiUser.
; Never replace an extension's default value or Windows UserChoice.
!define PLAYER_CAP "Software\HamzaPlayer\Capabilities"
!define PLAYER_APP "Software\Classes\Applications\Hamza.exe"
!define PLAYER_ID "HamzaPlayer.Media"

!macro NSIS_HOOK_PREINSTALL
  Push $0
  ClearErrors
  GetTempFileName $0 "$INSTDIR"
  IfErrors hamza_denied
  Delete "$0"
  IfErrors hamza_denied
  CreateDirectory "$INSTDIR\codecs"
  IfErrors hamza_denied
  GetTempFileName $0 "$INSTDIR\codecs"
  IfErrors hamza_denied
  Delete "$0"
  IfErrors hamza_denied
  Goto hamza_valid
  hamza_denied:
  Pop $0
  MessageBox MB_OK|MB_ICONSTOP "تعذرت الكتابة في المجلد. اختر مجلدًا آخر أو ثبّت لجميع المستخدمين.$\r$\nCannot write to the selected folder. Select another folder or install for all users." /SD IDOK
  SetErrorLevel 5
  Abort
  hamza_valid:
  Pop $0
!macroend

!macro RegisterType ext
  WriteRegStr SHCTX "Software\Classes\.${ext}\OpenWithProgids" "${PLAYER_ID}" ""
  WriteRegStr SHCTX "${PLAYER_APP}\SupportedTypes" ".${ext}" ""
  WriteRegStr SHCTX "${PLAYER_CAP}\FileAssociations" ".${ext}" "${PLAYER_ID}"
!macroend

!macro UnregisterType ext
  DeleteRegValue SHCTX "Software\Classes\.${ext}\OpenWithProgids" "${PLAYER_ID}"
  DeleteRegKey /ifempty SHCTX "Software\Classes\.${ext}\OpenWithProgids"
  DeleteRegKey /ifempty SHCTX "Software\Classes\.${ext}"
!macroend

!macro MediaTypes action
  !insertmacro ${action} mp3
  !insertmacro ${action} wav
  !insertmacro ${action} flac
  !insertmacro ${action} ogg
  !insertmacro ${action} oga
  !insertmacro ${action} m4a
  !insertmacro ${action} aac
  !insertmacro ${action} opus
  !insertmacro ${action} wma
  !insertmacro ${action} aiff
  !insertmacro ${action} aif
  !insertmacro ${action} aifc
  !insertmacro ${action} alac
  !insertmacro ${action} weba
  !insertmacro ${action} mka
  !insertmacro ${action} mp2
  !insertmacro ${action} amr
  !insertmacro ${action} caf
  !insertmacro ${action} ac3
  !insertmacro ${action} dts
  !insertmacro ${action} wv
  !insertmacro ${action} ape
  !insertmacro ${action} mp4
  !insertmacro ${action} webm
  !insertmacro ${action} mkv
  !insertmacro ${action} mov
  !insertmacro ${action} m4v
  !insertmacro ${action} avi
  !insertmacro ${action} ogv
  !insertmacro ${action} 3gp
  !insertmacro ${action} 3g2
  !insertmacro ${action} ts
  !insertmacro ${action} mts
  !insertmacro ${action} m2ts
  !insertmacro ${action} flv
  !insertmacro ${action} wmv
  !insertmacro ${action} mpg
  !insertmacro ${action} mpeg
  !insertmacro ${action} xspf
  !insertmacro ${action} m3u8
  !insertmacro ${action} m3u
  !insertmacro ${action} pls
!macroend

!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr SHCTX "Software\Classes\${PLAYER_ID}" "" "همزة بلاير"
  WriteRegStr SHCTX "Software\Classes\${PLAYER_ID}" "FriendlyTypeName" "Hamza Player Media"
  WriteRegStr SHCTX "Software\Classes\${PLAYER_ID}\DefaultIcon" "" '"$INSTDIR\Hamza.exe",0'
  WriteRegStr SHCTX "Software\Classes\${PLAYER_ID}\shell\open\command" "" '"$INSTDIR\Hamza.exe" "%1"'
  WriteRegStr SHCTX "${PLAYER_APP}" "FriendlyAppName" "همزة بلاير"
  WriteRegStr SHCTX "${PLAYER_APP}\shell\open\command" "" '"$INSTDIR\Hamza.exe" "%1"'
  WriteRegStr SHCTX "${PLAYER_CAP}" "ApplicationName" "همزة بلاير"
  WriteRegStr SHCTX "${PLAYER_CAP}" "ApplicationDescription" "Hamza Player for audio, video and playlists"
  WriteRegStr SHCTX "${PLAYER_CAP}" "ApplicationIcon" '"$INSTDIR\Hamza.exe",0'
  !insertmacro MediaTypes RegisterType
  WriteRegStr SHCTX "Software\RegisteredApplications" "Hamza Player" "${PLAYER_CAP}"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  !insertmacro MediaTypes UnregisterType
  DeleteRegValue SHCTX "Software\RegisteredApplications" "Hamza Player"
  DeleteRegKey SHCTX "${PLAYER_CAP}"
  DeleteRegKey /ifempty SHCTX "Software\HamzaPlayer"
  DeleteRegKey SHCTX "${PLAYER_APP}"
  DeleteRegKey SHCTX "Software\Classes\${PLAYER_ID}"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend

; On normal removal, discard only our downloaded installers for this profile.
; Leave playlists, backups and other profiles alone. Upgrades may be running
; from this directory, so never clean it during an in-place update.
!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
    SetShellVarContext current
    Delete "$LOCALAPPDATA\${BUNDLEID}\updates\Hamza-Player-Setup-*.part"
    Delete "$LOCALAPPDATA\${BUNDLEID}\updates\Hamza-Player-Setup-*.exe"
    RMDir "$LOCALAPPDATA\${BUNDLEID}\updates"
    ClearErrors
  ${EndIf}
!macroend
