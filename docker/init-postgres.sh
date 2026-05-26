#!/bin/bash
set -e

# PostgreSQL initialization script
# Runs automatically on first container startup via docker-entrypoint-initdb.d

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    -- Enable UUID generation (used for primary keys)
    CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

    -- Enable trigram matching (used for fuzzy text search)
    CREATE EXTENSION IF NOT EXISTS "pg_trgm";

    -- Verify extensions
    SELECT extname, extversion FROM pg_extension WHERE extname IN ('uuid-ossp', 'pg_trgm');
EOSQL

echo "PostgreSQL extensions initialized: uuid-ossp, pg_trgm"
