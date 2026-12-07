# Aetherspark dev helper.  Usage:
#   .\dev.ps1 emu     boot phone + watch emulators
#   .\dev.ps1 watch   build + install the Wear OS app on the watch emulator
#   .\dev.ps1 phone   build + install + start the Expo phone app on the phone emulator
#   .\dev.ps1 pair    link phone + watch emulators for the Data Layer (after both booted)
#   .\dev.ps1 server  start the local server: Claude proxy + accounts, cloud save, friends (server\index.mjs); 'ai' still works
#   .\dev.ps1 metro   start Metro for the phone app (+ adb reverse)
#   .\dev.ps1 demo    everything for a demo: emulators, server, Metro, open the app
param([string]$cmd = "emu")

$env:JAVA_HOME = "D:\AndroidStudio\AS\jbr"
$env:ANDROID_HOME = "D:\Android\Sdk"
$env:ANDROID_SDK_ROOT = "D:\Android\Sdk"
$env:ANDROID_AVD_HOME = "D:\Android\avd"
$adb = "D:\Android\Sdk\platform-tools\adb.exe"
$emu = "D:\Android\Sdk\emulator\emulator.exe"
$root = $PSScriptRoot

function Get-Serial($kind) {
  foreach ($line in (& $adb devices) -match "emulator-\d+\s+device") {
    $s = ($line -split "\s+")[0]
    $isWatch = (& $adb -s $s shell getprop ro.build.characteristics) -match "watch"
    if (($kind -eq "watch") -eq [bool]$isWatch) { return $s }
  }
}

switch ($cmd) {
  "emu" {
    Start-Process $emu -ArgumentList "-avd", "Aether_Phone", "-no-boot-anim"
    Start-Process $emu -ArgumentList "-avd", "Aether_Watch", "-no-boot-anim"
    "Booting Aether_Phone and Aether_Watch..."
  }
  "watch" {
    Push-Location "$root\watch"
    .\gradlew.bat :app:assembleDebug
    Pop-Location
    $s = Get-Serial "watch"
    & $adb -s $s install -r "$root\watch\app\build\outputs\apk\debug\app-debug.apk"
    & $adb -s $s shell am start -n com.aetherspark.app/.MainActivity
  }
  "pair" {
    # Studio's Pair Wearable fails with the Pixel Watch app on this setup; this does the same link by hand.
    $p = Get-Serial "phone"; $w = Get-Serial "watch"
    & $adb -s $p forward tcp:5601 tcp:5601
    & $adb -s $p shell am start -n com.google.android.apps.wear.companion/.EmulatorActivity --es emulator-name Aether_Watch
    & $adb -s $w shell am broadcast -a com.google.android.gms.wearable.EMULATOR --es operation refresh-emulator-connection
    Start-Sleep 15
    & $adb -s $p shell am broadcast -a com.google.android.gms.wearable.EMULATOR --es operation get-pairing-status
    "Peer:[<id>,true,true] above means linked. Then: .\dev.ps1 phone (needs Metro) / open both apps."
  }
  { $_ -in "server", "ai" } {
    # Local server (key and data stay on this PC; the emulator calls http://10.0.2.2:8787).
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "node --disable-warning=ExperimentalWarning '$root\server\index.mjs'"
  }
  "metro" {
    $p = Get-Serial "phone"
    if ($p) { & $adb -s $p reverse tcp:8081 tcp:8081 }
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\phone'; npx expo start --dev-client --port 8081"
  }
  "demo" {
    # One-click demo: both emulators, server, Metro, watch link, then both apps in front. Safe to run again at any time.
    function Wait-Boot($kind) {
      for ($i = 0; $i -lt 90; $i++) {
        $s = Get-Serial $kind
        if ($s -and ((& $adb -s $s shell getprop sys.boot_completed) -match "1")) { return $s }
        Start-Sleep 2
      }
      throw "The $kind emulator did not finish booting."
    }
    function Test-Port($port) { [bool](Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) }
    if (-not (Get-Serial "phone")) { "Starting the phone emulator..."; & "$root\tools\start_phone.ps1" }
    if (-not (Get-Serial "watch")) { "Starting the watch emulator..."; Start-Process $emu -ArgumentList "-avd", "Aether_Watch", "-no-boot-anim" }
    $p = Wait-Boot "phone"; $w = Wait-Boot "watch"
    if (-not (Test-Port 8787)) { & $PSCommandPath server }
    if (-not (Test-Port 8081)) { & $PSCommandPath metro; "Waiting for Metro..."; for ($i = 0; $i -lt 40 -and -not (Test-Port 8081); $i++) { Start-Sleep 2 } }
    & $adb -s $p reverse tcp:8081 tcp:8081 | Out-Null
    & $adb -s $p reverse tcp:8787 tcp:8787 | Out-Null
    & $adb -s $p forward tcp:5601 tcp:5601 | Out-Null
    & $adb -s $w shell am broadcast -a com.google.android.gms.wearable.EMULATOR --es operation refresh-emulator-connection | Out-Null
    & $adb -s $w shell am start -n com.aetherspark.app/.MainActivity | Out-Null
    & $adb -s $p shell am start -n com.aetherspark.app/.MainActivity | Out-Null
    "Ready. Phone: $p, watch: $w. The first screen takes about 20 seconds while Metro bundles."
    "If the companion page does not say the watch is linked after a minute, run: .\dev.ps1 pair"
  }
  "phone" {
    $s = Get-Serial "phone"
    Push-Location "$root\phone"
    npx expo run:android --device $s
    Pop-Location
  }
}
