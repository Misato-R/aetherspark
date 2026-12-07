#!/bin/sh
# Daily SQLite backup (cron, 04:00): consistent copy via .backup, keep 7 days.
set -e
mkdir -p /opt/aether/backups
sqlite3 /opt/aether/data/aetherspark.db ".backup '/opt/aether/backups/aetherspark-$(date +%F).db'"
find /opt/aether/backups -name 'aetherspark-*.db' -mtime +6 -delete
