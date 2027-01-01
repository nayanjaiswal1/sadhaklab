package knowledge

import (
	"context"
	"testing"

	"github.com/jackc/pgx/v5"

	"github.com/mindforge/backend/internal/testdb"
)

func TestRecordBatch_NewConceptNeedsSubjectAndKeepsOne(t *testing.T) {
	pool := testdb.New(t)
	ctx := context.Background()
	svc := NewService(pool)
	u := seedUser(t, pool, "batch-subject")
	item := func(concept, subject, label string) []BatchItem {
		return []BatchItem{{Concept: concept, Subject: subject, Label: label, Outcome: OutcomeTaught}}
	}

	for _, bad := range [][2]string{{"Promises", ""}, {"Promises", "promises"}, {"javascript.promise", "JavaScript"}, {"Promises", "javascript.promise"}} {
		if _, err := svc.RecordBatch(ctx, u, "", "", "bad", item(bad[0], bad[1], "States")); err == nil {
			t.Fatalf("concept %q with subject %q must be rejected", bad[0], bad[1])
		}
	}
	if _, err := svc.RecordBatch(ctx, u, "", "", "k1", item("Promises", "JavaScript", "States")); err != nil {
		t.Fatalf("new concept: %v", err)
	}
	if _, err := svc.RecordBatch(ctx, u, "", "", "k2", item("promises", "", "Chaining")); err != nil {
		t.Fatalf("known concept needs no subject: %v", err)
	}
	if _, err := svc.AddSections(ctx, SectionsRequest{UserID: u, Subject: "Frontend", Concept: "Promises",
		Sections: []Section{{Kind: "explanation", Title: "How it works", Body: "A promise settles once."}}}); err != nil {
		t.Fatalf("section: %v", err)
	}
	if got := homes(t, svc, u); len(got) != 1 || got[0] != "JavaScript/Promises" {
		t.Fatalf("a concept lives in one subject: %v", got)
	}
}

func TestLinkPoint_HealsConceptFiledUnderItsOwnName(t *testing.T) {
	pool := testdb.New(t)
	ctx := context.Background()
	svc := NewService(pool)
	u := seedUser(t, pool, "heal-subject")
	if _, err := pool.Exec(ctx,
		`INSERT INTO user_concept_state (user_id, concept_key, point_key, label, cluster_key, ref)
		 VALUES ($1, 'javascript.promise', 'states', 'States', 'javascript.promise', 1)`, u); err != nil {
		t.Fatalf("seed: %v", err)
	}
	err := pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		_, _, err := svc.LinkPoint(ctx, tx, u, "javascript.promise", "JavaScript", "Why does a promise settle once?")
		return err
	})
	if err != nil {
		t.Fatalf("link: %v", err)
	}
	if got := homes(t, svc, u); len(got) != 1 || got[0] != "JavaScript/javascript.promise" {
		t.Fatalf("earlier points must follow to the real subject: %v", got)
	}
}

func homes(t *testing.T, svc *Service, userID string) []string {
	t.Helper()
	rows, err := svc.pool.Query(context.Background(),
		`SELECT cluster_key || '/' || concept_key FROM user_concept_state WHERE user_id = $1
		 UNION SELECT subject || '/' || concept_key FROM concept_sections WHERE user_id = $1`, userID)
	if err != nil {
		t.Fatalf("homes: %v", err)
	}
	out, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		t.Fatalf("homes: %v", err)
	}
	return out
}
