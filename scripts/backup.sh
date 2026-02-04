#!/bin/bash
# Configuration
BACKUP_DIR="/backups"
TIMESTAMP=$(date +"%Y%m%d%H%M%S")
BACKUP_FILE="$BACKUP_DIR/db_backup_$TIMESTAMP.sql.gz"

echo "Starting backup at $(date)"

# Run pg_dump
# Note: POSTGRES_PASSWORD should be in the environment
pg_dump -h db -U $POSTGRES_USER $POSTGRES_DB | gzip > $BACKUP_FILE

if [ $? -eq 0 ]; then
  echo "Backup successful: $BACKUP_FILE"
  # Keep only the last 7 days of backups to save space
  find $BACKUP_DIR -type f -mtime +7 -name "*.sql.gz" -delete
else
  echo "Backup failed!"
  exit 1
fi