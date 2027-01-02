package library

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/nayanjaiswal1/kit/pagination"
)

type Repo struct{ pool *pgxpool.Pool }

func NewRepo(pool *pgxpool.Pool) *Repo { return &Repo{pool: pool} }

const defaultListLimit = 30
const maxListLimit = 100

func (r *Repo) List(ctx context.Context, orgID string, f ListFilter) (ItemPage, error) {
	limit := f.Limit
	if limit <= 0 || limit > maxListLimit {
		limit = defaultListLimit
	}

	var cursorCreatedAt *time.Time
	var cursorID *string
	if f.Cursor != "" {
		t, id, err := pagination.DecodeCursor(f.Cursor, "library")
		if err != nil {
			return ItemPage{}, fmt.Errorf("library.Repo.List: decode cursor: %w", err)
		}
		cursorCreatedAt, cursorID = &t, &id
	}

	var kinds []string
	if len(f.Kinds) > 0 {
		kinds = f.Kinds
	}

	rows, err := r.pool.Query(ctx, `
		SELECT kind, id, title, description, mode, platform, created_at FROM (
			SELECT 'lab' AS kind, l.id, l.title, l.description, 'reference' AS mode,
			       (l.library_visibility = 'platform' AND l.org_id <> $1) AS platform, l.created_at,
			       l.lab_type = 'debug' AS is_debug, m.stack, m.category, m.difficulty
			FROM lab_definitions l LEFT JOIN lab_catalog_meta m ON m.lab_id = l.id
			WHERE l.is_published = true AND (l.org_id = $1 OR l.library_visibility = 'platform')
			UNION ALL
			SELECT 'quiz' AS kind, id, title, description, 'reference' AS mode, false AS platform, created_at,
			       false, NULL, NULL, NULL
			FROM assessments
			WHERE status = 'published' AND org_id = $1
			UNION ALL
			SELECT 'notes' AS kind, cm.id, cm.title, NULL::text AS description, 'copy' AS mode, false AS platform, cm.created_at,
			       false, NULL, NULL, NULL
			FROM course_modules cm JOIN courses c ON c.id = cm.course_id
			WHERE cm.type = 'notes' AND cm.deleted_at IS NULL AND c.org_id = $1
		) items
		WHERE ($2::text[] IS NULL OR kind = ANY($2) OR (is_debug AND 'debug' = ANY($2)))
		  AND ($3 = '' OR title ILIKE '%' || $3 || '%')
		  AND ($4::timestamptz IS NULL OR (created_at, id) < ($4, $5::uuid))
		  AND ($7 = '' OR stack = $7)
		  AND ($8 = '' OR category = $8)
		  AND ($9 = '' OR difficulty = $9)
		ORDER BY created_at DESC, id DESC
		LIMIT $6`,
		orgID, kinds, f.Search, cursorCreatedAt, cursorID, limit+1, f.Stack, f.Category, f.Difficulty,
	)
	if err != nil {
		return ItemPage{}, fmt.Errorf("library.Repo.List: %w", err)
	}
	defer rows.Close()

	items := []Item{}
	for rows.Next() {
		var it Item
		if err := rows.Scan(&it.Kind, &it.ID, &it.Title, &it.Description, &it.Mode, &it.Platform, &it.CreatedAt); err != nil {
			return ItemPage{}, fmt.Errorf("library.Repo.List: scan: %w", err)
		}
		items = append(items, it)
	}
	if err := rows.Err(); err != nil {
		return ItemPage{}, fmt.Errorf("library.Repo.List: rows: %w", err)
	}

	page := ItemPage{Items: items}
	if len(items) > limit {
		last := items[limit-1]
		page.Items = items[:limit]
		page.NextCursor = pagination.EncodeCursor(last.CreatedAt, last.ID)
	}
	return page, nil
}
