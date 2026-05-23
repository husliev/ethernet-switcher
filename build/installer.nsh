; Во время установки нашего приложения ставим ForceBindIP,
; если он ещё не установлен. Бинарь бандлится в инсталлятор директивой File.
!macro customInstall
  IfFileExists "$PROGRAMFILES32\ForceBindIP\ForceBindIP.exe" fbip_already_installed 0
    DetailPrint "Установка ForceBindIP..."
    InitPluginsDir
    File "/oname=$PLUGINSDIR\ForceBindIP-Setup.exe" "${PROJECT_DIR}\ForceBindIP-1.32-Setup.exe"
    ExecWait '"$PLUGINSDIR\ForceBindIP-Setup.exe" /S'
    Goto fbip_done
  fbip_already_installed:
    DetailPrint "ForceBindIP уже установлен, пропускаем."
  fbip_done:
!macroend
