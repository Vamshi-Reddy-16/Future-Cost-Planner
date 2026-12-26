#!/usr/bin/env bash
set -euo pipefail
: "${MONGODB_URI:?MONGODB_URI is required}"
BACKUP_DIR="${1:?usage: restore-mongodb.sh /absolute/backup-directory}"
case "$BACKUP_DIR" in /*) ;; *) echo "backup path must be absolute" >&2; exit 2;; esac
if [[ ! -d "$BACKUP_DIR" ]]; then echo "backup directory does not exist: $BACKUP_DIR" >&2; exit 2; fi
if [[ "${CONFIRM_RESTORE:-}" != "YES" ]]; then echo "set CONFIRM_RESTORE=YES to perform a restore" >&2; exit 2; fi
mongorestore --uri "$MONGODB_URI" "$BACKUP_DIR"
echo "MongoDB restore completed from $BACKUP_DIR"
