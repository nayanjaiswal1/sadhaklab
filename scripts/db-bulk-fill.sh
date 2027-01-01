#!/usr/bin/env bash
# Creates a new database full of dummy rows, for testing queries and indexes at size.
#
#   scripts/db-bulk-fill.sh <new-db> <migrated-db> [big] [small]
#
# <migrated-db> is copied for its schema and needs no open connections. big (200000) is the row
# count of the busy tables, small (25000) of the rest: the defaults give about 6 GB, 11 million rows.
# PSQL is the command that reaches the server, for example:
#   PSQL="docker exec -i my-postgres psql -U postgres" scripts/db-bulk-fill.sh bulk mindforge_test
# It only ever writes to <new-db>, and stops if that already exists. Remove it with DROP DATABASE.
set -euo pipefail
db=${1:?new database name}; template=${2:?migrated database to copy}; big=${3:-200000}; small=${4:-25000}
[[ $db =~ ^[a-z_][a-z0-9_]*$ && $template =~ ^[a-z_][a-z0-9_]*$ && $big =~ ^[0-9]+$ && $small =~ ^[0-9]+$ ]] || { echo "bad argument" >&2; exit 2; }
read -ra psql <<<"${PSQL:?set PSQL to the psql command for the server}"
here=$(cd "$(dirname "$0")" && pwd)/db-bulk
q() { "${psql[@]}" -d "$db" -v ON_ERROR_STOP=1 -v big="$big" -v small="$small" -qAt "$@"; }
fast="SET session_replication_role=replica; SET synchronous_commit=off; SET max_parallel_maintenance_workers=0;"

"${psql[@]}" -d postgres -v ON_ERROR_STOP=1 -qc "CREATE DATABASE $db TEMPLATE $template"
q <"$here/generate.sql"
pids=(); for part in 0 1; do q -c "$fast" -c "CALL _fill($big,$small,$part)" & pids+=($!); done
for pid in "${pids[@]}"; do wait "$pid"; done
q <"$here/special.sql"
# Production's shape: almost every jobs row is a finished cron run.
q -c "$fast" -c "UPDATE jobs SET deleted_at=NULL, org_id=NULL, handler='cron.h'||(abs(hashtext(id::text))%30), job_type='one_time', schedule=NULL,
  status=CASE abs(hashtext(id::text))%6000 WHEN 0 THEN 'pending' WHEN 1 THEN 'dead' ELSE 'success' END"
q -c "SELECT 'skipped '||tbl||': '||err FROM _skip"
{ echo "$fast"; q -c "SELECT def||';' FROM _idx"; } | q
q -c "DROP PROCEDURE _fill" -c "DROP TABLE _lits,_idx,_skip,_g" -c "VACUUM ANALYZE"
q -c "SELECT pg_size_pretty(pg_database_size('$db'))||', '||sum(reltuples)::bigint||' rows, '||count(*) FILTER (WHERE reltuples<1)||' empty tables' FROM pg_class WHERE relkind='r' AND relnamespace='public'::regnamespace"
