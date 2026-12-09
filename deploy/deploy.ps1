# Upload the server code and deploy files, then (re)start the stack.
#   .\deploy\deploy.ps1 -Server ubuntu@<server-ip> -Key C:\path\to\key.pem
param(
  [Parameter(Mandatory = $true)][string]$Server,
  [Parameter(Mandatory = $true)][string]$Key
)
# Native commands (ssh, scp, docker) write progress to stderr. In Windows PowerShell 5.1 that becomes an error
# record, and with 'Stop' the script would abort half way. So keep 'Continue' and check exit codes instead.
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot   # the app folder
function Invoke-Step([string]$name, [scriptblock]$cmd) {
  & $cmd
  if ($LASTEXITCODE) { Write-Host "$name failed (exit $LASTEXITCODE)" -ForegroundColor Red; exit $LASTEXITCODE }
}

Invoke-Step 'ssh' { ssh -i $Key $Server 'mkdir -p /opt/aether/server /opt/aether/deploy /opt/aether/data /opt/aether/backups' }
Invoke-Step 'scp server' { scp -i $Key "$root\server\index.mjs" "${Server}:/opt/aether/server/index.mjs" }
Invoke-Step 'scp deploy' { scp -i $Key "$root\deploy\compose.yml" "$root\deploy\Caddyfile" "$root\deploy\backup.sh" "${Server}:/opt/aether/deploy/" }
# Recreate the Node server (new index.mjs), bring up anything else that changed, reload Caddy (new Caddyfile).
# 2>&1 on the server side so docker's progress lines arrive as ordinary output.
# No double quotes inside the remote command: Windows PowerShell 5.1 strips them when it calls ssh.
Invoke-Step 'restart' { ssh -i $Key $Server 'set -e; chmod +x /opt/aether/deploy/backup.sh; cd /opt/aether/deploy; dc() { docker compose --env-file /opt/aether/.env $@ 2>&1; }; dc up -d --force-recreate aether; dc up -d; dc exec -T -w /etc/caddy caddy caddy reload --config /etc/caddy/Caddyfile | tail -1; dc ps' }
Write-Host 'deployed' -ForegroundColor Green
