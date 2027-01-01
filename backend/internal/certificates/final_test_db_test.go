package certificates

import (
	"context"
	"encoding/json"
	"errors"
	"testing"

	"github.com/google/uuid"

	"github.com/mindforge/backend/internal/assessment"
	"github.com/mindforge/backend/internal/testdb"
	"github.com/mindforge/backend/internal/testdomain"
)

func TestFinalTestSaveAndAttempts(t *testing.T) {
	ctx := context.Background()
	pool := testdb.New(t)
	repo := NewRepo(pool)
	var orgID, userID, courseID string
	if err := pool.QueryRow(ctx,
		`WITH o AS (INSERT INTO organizations (name, slug) VALUES ('Final', 'final-test') RETURNING id),
		      u AS (INSERT INTO users (email, name) VALUES ('final@`+testdomain.Domain+`', 'F') RETURNING id)
		 INSERT INTO courses (org_id, creator_id, title, slug, is_free, status)
		 SELECT o.id, u.id, 'Final', 'final', true, 'published' FROM o, u RETURNING org_id, creator_id, id`).Scan(&orgID, &userID, &courseID); err != nil {
		t.Fatalf("seed: %v", err)
	}
	if _, err := repo.GetFinalTestByCourse(ctx, courseID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("no test yet: %v, want ErrNotFound", err)
	}

	mcq := Question{ID: uuid.NewString(), Type: QuestionMCQ, Points: 2, MCQ: &assessment.MCQContent{Prompt: "a?", Options: []assessment.MCQOption{{ID: "x", Text: "x", IsCorrect: true}}}}
	code := Question{ID: uuid.NewString(), Type: QuestionCoding, Points: 3, Coding: &assessment.CodingContent{Prompt: "b?", Languages: []string{"go"}}}
	save := func(qs ...Question) FinalTest {
		t.Helper()
		ft, err := repo.UpsertFinalTest(ctx, courseID, orgID, UpsertFinalTestRequest{Questions: qs, TimeLimitMinutes: 20, PassingScorePercent: 70, MaxAttempts: 2})
		if err != nil {
			t.Fatalf("save: %v", err)
		}
		return ft
	}
	first := save(mcq, code)
	mcq.MCQ.Prompt = "changed?"
	second := save(code, mcq)
	if second.ID != first.ID || len(second.Questions) != 2 || second.Questions[0].ID != code.ID || second.Questions[1].MCQ.Prompt != "changed?" || second.PassingScorePercent != 70 {
		t.Fatalf("second save = %+v", second)
	}
	var versions int
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM question_versions WHERE question_id = ANY($1::uuid[])`, []string{mcq.ID, code.ID}).Scan(&versions); err != nil || versions != 3 {
		t.Fatalf("versions = %d, %v; want 3 (only the changed question gets a new one)", versions, err)
	}
	if third := save(mcq); len(third.Questions) != 1 {
		t.Fatalf("removed question is still there: %+v", third.Questions)
	}

	for i, passed := range []bool{false, true} {
		a, err := repo.CreateAttemptCapped(ctx, userID, first.ID, 2, json.RawMessage(`{}`), 50+i*30, 100, passed)
		if err != nil || a.Score != 50+i*30 || a.Total != 100 || a.Passed != passed {
			t.Fatalf("attempt %d = %+v, %v", i, a, err)
		}
		if passed {
			if _, err := repo.IssueCertificate(ctx, userID, courseID, &a.ID, nil, IssueTypeFinalTest); err != nil {
				t.Fatalf("certificate: %v", err)
			}
		}
	}
	if _, err := repo.CreateAttemptCapped(ctx, userID, first.ID, 2, json.RawMessage(`{}`), 1, 100, false); !errors.Is(err, ErrAttemptsExhausted) {
		t.Errorf("third attempt: %v, want ErrAttemptsExhausted", err)
	}
	if ok, err := repo.HasPassedAttempt(ctx, userID, first.ID); err != nil || !ok {
		t.Errorf("passed = %v, %v", ok, err)
	}
}
