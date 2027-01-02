package highlights

import (
	"context"
	"fmt"
	"testing"

	"github.com/mindforge/backend/internal/testdb"
)

func TestExplanationGroups_CountsEveryRow(t *testing.T) {
	pool := testdb.New(t)
	repo := NewRepo(pool)
	ctx := context.Background()

	if _, err := pool.Exec(ctx, `DELETE FROM highlight_explanations`); err != nil {
		t.Fatalf("clear: %v", err)
	}
	if _, err := pool.Exec(ctx, `
		INSERT INTO highlight_explanations (text_hash, selected_text, source_type, explanation, model_used, serve_count)
		SELECT 'grp-' || n, 'text ' || n, CASE WHEN n <= 120 THEN 'lesson' ELSE 'problem' END, 'x', 'm', n
		FROM generate_series(1, 130) n`); err != nil {
		t.Fatalf("seed: %v", err)
	}

	groups, err := repo.ExplanationGroups(ctx, "source_type")
	if err != nil {
		t.Fatalf("groups: %v", err)
	}
	want := []AnalyticsGroup{
		{Key: "lesson", EntryCount: 120, TotalServed: 7260, TopText: "text 120"},
		{Key: "problem", EntryCount: 10, TotalServed: 1255, TopText: "text 130"},
	}
	if fmt.Sprint(groups) != fmt.Sprint(want) {
		t.Fatalf("groups = %v, want %v", groups, want)
	}
}
