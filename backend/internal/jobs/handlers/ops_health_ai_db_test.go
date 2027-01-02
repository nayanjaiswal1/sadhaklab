package handlers

import (
	"context"
	"testing"

	"github.com/mindforge/backend/internal/testdb"
)

func TestAIFailingFeaturesFlagsOnlyMostlyFailingFeatures(t *testing.T) {
	pool := testdb.New(t)
	ctx := context.Background()
	if _, err := pool.Exec(ctx, `
		INSERT INTO ai_usage_events (provider, model, feature, outcome, error)
		SELECT 'gemini', 'bad-model', 'cards', 'error', 'API key not valid.' FROM generate_series(1, 6)
		UNION ALL SELECT 'gemini', 'good-model', 'chat', 'ok', NULL FROM generate_series(1, 6)
		UNION ALL SELECT 'gemini', 'good-model', 'chat', 'error', NULL FROM generate_series(1, 1)
		UNION ALL SELECT 'gemini', 'bad-model', 'rare', 'error', NULL FROM generate_series(1, 2)`); err != nil {
		t.Fatalf("seed: %v", err)
	}
	got, err := aiFailingFeatures(ctx, pool)
	if err != nil {
		t.Fatalf("aiFailingFeatures: %v", err)
	}
	if len(got) != 1 || got[0] != "cards on bad-model: 6 of 6 failed (API key not valid.)" {
		t.Fatalf("got %q, want only the cards feature", got)
	}
}
