#!/usr/bin/env bash
set -euo pipefail
: "${MONGODB_URI:?MONGODB_URI is required}"
BACKUP_DIR="${1:?usage: backup-mongodb.sh /absolute/backup-directory}"
case "$BACKUP_DIR" in /*) ;; *) echo "backup path must be absolute" >&2; exit 2;; esac
mkdir -p "$BACKUP_DIR"
mongodump --uri "$MONGODB_URI" --out "$BACKUP_DIR"
echo "MongoDB backup written to $BACKUP_DIR"
