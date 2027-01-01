package assessment

import (
	"context"
	"testing"
)

func TestSaveEvaluation_KeepsAResultWithoutLists(t *testing.T) {
	f := newMentorFixture(t)
	ctx := context.Background()
	student := mentorSeedUser(t, f.pool, f.orgID, "learner", "eval-student")
	var quiz, attempt string
	if err := f.pool.QueryRow(ctx, `INSERT INTO assessments (org_id, title, slug, created_by) VALUES ($1, 'Interview', 'interview', $2) RETURNING id`,
		f.orgID, f.instructor).Scan(&quiz); err != nil {
		t.Fatalf("seed assessment: %v", err)
	}
	if err := f.pool.QueryRow(ctx, `INSERT INTO assessment_attempts (assessment_id, user_id, org_id, attempt_number, status) VALUES ($1, $2, $3, 1, 'evaluating') RETURNING id`,
		quiz, student, f.orgID).Scan(&attempt); err != nil {
		t.Fatalf("seed attempt: %v", err)
	}

	repo := NewRepo(f.pool)
	if err := repo.SaveEvaluation(ctx, attempt, EvaluationResult{Scope: "overall", CompositeScore: 72, Strengths: []string{"Clear"}}); err != nil {
		t.Fatalf("save: %v", err)
	}
	got, err := repo.GetEvaluation(ctx, attempt)
	if err != nil {
		t.Fatalf("read back: %v", err)
	}
	if got.Overall == nil || len(got.Overall.Strengths) != 1 || len(got.Overall.MissingConcepts) != 0 {
		t.Fatalf("overall = %+v; want one strength and no missing concepts", got.Overall)
	}
}
