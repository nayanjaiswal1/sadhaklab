package handlers

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"
)

type fanoutJob struct {
	payload []byte
	key     string
}

func enqueueFanout(ctx context.Context, pool *pgxpool.Pool, handler string, priority int, batch []fanoutJob) (int, error) {
	if len(batch) == 0 {
		return 0, nil
	}
	payloads, keys := make([]string, len(batch)), make([]string, len(batch))
	for i, j := range batch {
		payloads[i], keys[i] = string(j.payload), j.key
	}
	tag, err := pool.Exec(ctx,
		`INSERT INTO jobs (handler, status, priority, payload, idempotency_key)
		 SELECT $1, 'queued', $2, j.payload::jsonb, j.key FROM unnest($3::text[], $4::text[]) AS j(payload, key)
		 ON CONFLICT (idempotency_key) DO NOTHING`,
		handler, priority, payloads, keys)
	if err != nil {
		return 0, fmt.Errorf("enqueue %d %s jobs: %w", len(batch), handler, err)
	}
	return int(tag.RowsAffected()), nil
}
