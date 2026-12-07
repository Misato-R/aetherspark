# Starts the phone emulator with the working external webcam as the back camera.
# The emulator numbers webcams in the order Windows lists them, and that order can change,
# so this looks the camera up by name every time instead of trusting "webcam0".
param([string]$Camera = 'AC310', [switch]$Cold)
$emu = 'D:\Android\Sdk\emulator\emulator.exe'
$line = & $emu -webcam-list 2>&1 | Where-Object { $_ -match [regex]::Escape($Camera) } | Select-Object -First 1
$a = @('-avd', 'Aether_Phone', '-port', '5556', '-no-boot-anim')
if ($line -match "as '(webcam\d+)'") { $a += @('-camera-back', $Matches[1]); Write-Host "Back camera: $($Matches[1]) ($Camera)" }
else { Write-Host "Camera '$Camera' is not plugged in: starting without it (the lens screens show the emulator's built-in scene)." }
if ($Cold) { $a += '-no-snapshot-load' }
Start-Process -FilePath $emu -ArgumentList $a -WindowStyle Hidden
& 'D:\Android\Sdk\platform-tools\adb.exe' -s emulator-5556 wait-for-device
& 'D:\Android\Sdk\platform-tools\adb.exe' -s emulator-5556 reverse tcp:8081 tcp:8081 | Out-Null
& 'D:\Android\Sdk\platform-tools\adb.exe' -s emulator-5556 reverse tcp:8787 tcp:8787 | Out-Null
Write-Host 'Phone emulator is up.'
