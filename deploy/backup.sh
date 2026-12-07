#!/bin/sh
# Daily SQLite backup (cron, 04:00): consistent copy via .backup, keep 7 days locally.
# Off-site copy: if /opt/aether/rclone.conf exists (mode 600, remote named "offsite"),
# upload today's file to offsite:aetherspark-backups/ and delete remote files older than 30 days.
set -e
DAY=$(date +%F)
FILE=/opt/aether/backups/aetherspark-$DAY.db
mkdir -p /opt/aether/backups
sqlite3 /opt/aether/data/aetherspark.db ".backup '$FILE'"
find /opt/aether/backups -name 'aetherspark-*.db' -mtime +6 -delete

CONF=/opt/aether/rclone.conf
if [ -f "$CONF" ]; then
  if [ "$(stat -c %a "$CONF")" != "600" ]; then
    echo "$(date '+%F %T') off-site skipped: $CONF must be mode 600"
    exit 1
  fi
  rclone --config "$CONF" copyto "$FILE" "offsite:aetherspark-backups/aetherspark-$DAY.db"
  rclone --config "$CONF" delete --min-age 30d "offsite:aetherspark-backups/"
  echo "$(date '+%F %T') off-site upload ok: aetherspark-$DAY.db"
else
  echo "$(date '+%F %T') off-site skipped: no $CONF"
fi
