; During app installation, install ForceBindIP if it is not already present.
; The setup binary is embedded into the installer via the File directive.
!macro customInstall
  IfFileExists "$PROGRAMFILES32\ForceBindIP\ForceBindIP.exe" fbip_already_installed 0
    DetailPrint "Installing ForceBindIP..."
    InitPluginsDir
    File "/oname=$PLUGINSDIR\ForceBindIP-Setup.exe" "${PROJECT_DIR}\ForceBindIP-1.32-Setup.exe"
    ExecWait '"$PLUGINSDIR\ForceBindIP-Setup.exe" /S'
    Goto fbip_done
  fbip_already_installed:
    DetailPrint "ForceBindIP already installed, skipping."
  fbip_done:
!macroend
