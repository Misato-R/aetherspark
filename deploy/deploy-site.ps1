# Upload the website (app\site, including download\*.apk) to /opt/aether/www/site.
#   .\deploy\deploy-site.ps1 -Server ubuntu@<server> -Key C:\path\to\key.pem
# The site is served by Caddy straight from disk, so no restart is needed after the first deploy.
param(
  [Parameter(Mandatory = $true)][string]$Server,
  [Parameter(Mandatory = $true)][string]$Key
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot   # the app folder
$tar = Join-Path $env:TEMP 'aether-site.tgz'
tar -czf $tar -C "$root\site" .
if ($LASTEXITCODE) { throw 'tar failed' }
scp -i $Key $tar "${Server}:/tmp/aether-site.tgz"
if ($LASTEXITCODE) { throw 'scp failed' }
# unpack into a fresh folder, then swap it in so visitors never see a half-copied site
ssh -i $Key $Server 'set -e; mkdir -p /opt/aether/www; rm -rf /opt/aether/www/site.new; mkdir -p /opt/aether/www/site.new; tar -xzf /tmp/aether-site.tgz -C /opt/aether/www/site.new; chmod -R a+rX /opt/aether/www/site.new; rm -rf /opt/aether/www/site.old; [ -d /opt/aether/www/site ] && mv /opt/aether/www/site /opt/aether/www/site.old; mv /opt/aether/www/site.new /opt/aether/www/site; rm -rf /opt/aether/www/site.old /tmp/aether-site.tgz; du -sh /opt/aether/www/site'
Remove-Item $tar
