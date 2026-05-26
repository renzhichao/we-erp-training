#!/bin/sh
set -e

# MinIO bucket initialization script
# Waits for MinIO to be healthy, then creates the default bucket

echo "Waiting for MinIO to be ready..."

# Wait for MinIO health endpoint to respond
until curl -sf http://localhost:9000/minio/health/live > /dev/null 2>&1; do
    echo "MinIO not ready yet, retrying in 2s..."
    sleep 2
done

echo "MinIO is ready. Creating default bucket..."

# Install mc (MinIO Client) if not present and create bucket
# Note: This script is mounted but needs to be executed manually or via a sidecar
# For Docker Compose dev setup, use the following command after services are up:
#
#   docker exec we-erp-minio sh -c "\
#     wget -qO /usr/local/bin/mc https://dl.min.io/client/mc/release/linux-amd64/mc && \
#     chmod +x /usr/local/bin/mc && \
#     mc alias set local http://localhost:9000 minioadmin minioadmin && \
#     mc mb --ignore-existing local/we-erp-uploads && \
#     echo 'Bucket we-erp-uploads created successfully'"
#
# Or simply run:
#   ./docker/init-minio.sh

ALIAS="local"
ENDPOINT="http://localhost:9000"
ACCESS_KEY="minioadmin"
SECRET_KEY="minioadmin"
BUCKET="we-erp-uploads"

# Try to download mc and create bucket
if command -v mc > /dev/null 2>&1; then
    mc alias set "$ALIAS" "$ENDPOINT" "$ACCESS_KEY" "$SECRET_KEY"
    mc mb --ignore-existing "$ALIAS/$BUCKET"
    echo "Bucket '$BUCKET' created successfully."
else
    echo "mc client not found. Bucket creation skipped."
    echo "Run manually: docker exec we-erp-minio sh -c '...'"
fi
