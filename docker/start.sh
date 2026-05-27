#!/bin/bash

# WE-ERP Start Script
# This is a backward-compatible wrapper around deploy.sh
# For new deployments, use: ./docker/deploy.sh

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

# Delegate to deploy.sh
exec "$SCRIPT_DIR/deploy.sh" "$@"
