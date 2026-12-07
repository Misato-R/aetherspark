# Upload the server code and deploy files, then (re)start the stack.
#   .\deploy\deploy.ps1 -Server ubuntu@<server-ip> -Key C:\path\to\key.pem
param(
  [Parameter(Mandatory = $true)][string]$Server,
  [Parameter(Mandatory = $true)][string]$Key
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot   # the app folder

ssh -i $Key $Server 'mkdir -p /opt/aether/server /opt/aether/deploy /opt/aether/data /opt/aether/backups'
if ($LASTEXITCODE) { throw 'ssh failed' }
scp -i $Key "$root\server\index.mjs" "${Server}:/opt/aether/server/index.mjs"
scp -i $Key "$root\deploy\compose.yml" "$root\deploy\Caddyfile" "$root\deploy\backup.sh" "${Server}:/opt/aether/deploy/"
if ($LASTEXITCODE) { throw 'scp failed' }
ssh -i $Key $Server 'chmod +x /opt/aether/deploy/backup.sh && cd /opt/aether/deploy && docker compose --env-file /opt/aether/.env up -d --force-recreate aether && docker compose --env-file /opt/aether/.env up -d && docker compose --env-file /opt/aether/.env ps'
