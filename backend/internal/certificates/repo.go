package certificates

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"reflect"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var (
	ErrNotFound         = errors.New("certificates: not found")
	ErrAlreadyCertified = errors.New("certificates: certificate already issued for this course")
	ErrAlreadyRevoked   = errors.New("certificates: certificate already revoked")
)

type Repo struct {
	pool *pgxpool.Pool
}

func NewRepo(pool *pgxpool.Pool) *Repo {
	return &Repo{pool: pool}
}

type rowQuerier interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

func (r *Repo) GetFinalTestByCourse(ctx context.Context, courseID string) (FinalTest, error) {
	return getFinalTest(ctx, r.pool, courseID)
}

func getFinalTest(ctx context.Context, db rowQuerier, courseID string) (FinalTest, error) {
	var ft FinalTest
	var raw []byte
	err := db.QueryRow(ctx,
		`SELECT a.id, a.parent_id, a.duration_minutes, a.pass_percentage::int, a.max_attempts, a.created_at, a.updated_at,
		        (SELECT COALESCE(jsonb_agg(jsonb_build_object('id', q.id, 'type', q.type, 'points', aq.points, q.type, v.content)
		                                   ORDER BY aq.position, aq.id), '[]'::jsonb)
		           FROM assessment_questions aq
		           JOIN questions q ON q.id = aq.question_id
		           JOIN question_versions v ON v.id = aq.version_id
		          WHERE aq.assessment_id = a.id)
		   FROM assessments a
		  WHERE a.parent_type = 'course' AND a.parent_id = $1 AND a.type = 'final_test'
		  ORDER BY a.created_at LIMIT 1`, courseID,
	).Scan(&ft.ID, &ft.CourseID, &ft.TimeLimitMinutes, &ft.PassingScorePercent, &ft.MaxAttempts, &ft.CreatedAt, &ft.UpdatedAt, &raw)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return FinalTest{}, ErrNotFound
		}
		return FinalTest{}, fmt.Errorf("certificates: get final test: %w", err)
	}
	if err := json.Unmarshal(raw, &ft.Questions); err != nil {
		return FinalTest{}, fmt.Errorf("certificates: unmarshal questions: %w", err)
	}
	return ft, nil
}

func (r *Repo) UpsertFinalTest(ctx context.Context, courseID, orgID string, req UpsertFinalTestRequest) (FinalTest, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return FinalTest{}, fmt.Errorf("certificates: begin final test tx: %w", err)
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	var title, authorID string
	if err := tx.QueryRow(ctx, `SELECT title, creator_id FROM courses WHERE id = $1 AND org_id = $2 FOR UPDATE`, courseID, orgID).Scan(&title, &authorID); err != nil {
		return FinalTest{}, fmt.Errorf("certificates: lock course: %w", err)
	}
	total := 0.0
	for _, q := range req.Questions {
		total += q.Points
	}
	current, err := getFinalTest(ctx, tx, courseID)
	if errors.Is(err, ErrNotFound) {
		err = tx.QueryRow(ctx,
			`INSERT INTO assessments (org_id, title, slug, type, status, parent_type, parent_id, created_by, published_at)
			 VALUES ($1, left($2 || ' · final test', 200), 'final-test-' || $3::text, 'final_test', 'published', 'course', $3::text::uuid, $4, now())
			 RETURNING id`, orgID, title, courseID, authorID).Scan(&current.ID)
	}
	if err != nil {
		return FinalTest{}, fmt.Errorf("certificates: ensure final test: %w", err)
	}

	batch := &pgx.Batch{}
	batch.Queue(
		`UPDATE assessments SET duration_minutes = $2, pass_percentage = $3, max_attempts = $4, total_points = $5, updated_at = now() WHERE id = $1`,
		current.ID, req.TimeLimitMinutes, req.PassingScorePercent, req.MaxAttempts, total)
	kept := make([]string, len(req.Questions))
	for i, q := range req.Questions {
		kept[i] = q.ID
	}
	batch.Queue(`DELETE FROM assessment_questions WHERE assessment_id = $1 AND question_id <> ALL($2::uuid[])`, current.ID, kept)

	stored := make(map[string]Question, len(current.Questions))
	for _, q := range current.Questions {
		stored[q.ID] = q
	}
	for i, q := range req.Questions {
		var body any = q.MCQ
		if q.Type == QuestionCoding {
			body = q.Coding
		}
		content, err := json.Marshal(body)
		if err != nil {
			return FinalTest{}, fmt.Errorf("certificates: marshal question: %w", err)
		}
		old, exists := stored[q.ID]
		if !exists {
			batch.Queue(
				`WITH q AS (
				   INSERT INTO questions (id, org_id, type, title, status, default_points, created_by)
				   VALUES ($1, $2, $3, left($4 || ' · final test', 500), 'archived', $5, $6) RETURNING id
				 ), v AS (
				   INSERT INTO question_versions (question_id, version, content, created_by)
				   SELECT id, 1, $7::jsonb, $6 FROM q RETURNING id, question_id
				 )
				 INSERT INTO assessment_questions (assessment_id, question_id, version_id, position, points)
				 SELECT $8, question_id, id, $9, $5 FROM v`,
				q.ID, orgID, q.Type, title, q.Points, authorID, content, current.ID, i)
			continue
		}
		batch.Queue(`UPDATE assessment_questions SET position = $3, points = $4 WHERE assessment_id = $1 AND question_id = $2`, current.ID, q.ID, i, q.Points)
		if old.Type != q.Type || !reflect.DeepEqual(old.MCQ, q.MCQ) || !reflect.DeepEqual(old.Coding, q.Coding) {
			batch.Queue(
				`WITH q AS (
				   UPDATE questions SET current_version = current_version + 1, type = $3, updated_at = now() WHERE id = $2 RETURNING id, current_version
				 ), v AS (
				   INSERT INTO question_versions (question_id, version, content, created_by)
				   SELECT id, current_version, $4::jsonb, $5 FROM q RETURNING id
				 )
				 UPDATE assessment_questions SET version_id = (SELECT id FROM v) WHERE assessment_id = $1 AND question_id = $2`,
				current.ID, q.ID, q.Type, content, authorID)
		}
	}
	if err := tx.SendBatch(ctx, batch).Close(); err != nil {
		return FinalTest{}, fmt.Errorf("certificates: save final test: %w", err)
	}
	ft, err := getFinalTest(ctx, tx, courseID)
	if err != nil {
		return FinalTest{}, err
	}
	if err := tx.Commit(ctx); err != nil {
		return FinalTest{}, fmt.Errorf("certificates: commit final test: %w", err)
	}
	return ft, nil
}

func (r *Repo) CountAttempts(ctx context.Context, userID, assessmentID string) (int, error) {
	var n int
	err := r.pool.QueryRow(ctx,
		`SELECT COUNT(*) FROM assessment_attempts WHERE user_id = $1 AND assessment_id = $2`,
		userID, assessmentID,
	).Scan(&n)
	if err != nil {
		return 0, fmt.Errorf("certificates: count attempts: %w", err)
	}
	return n, nil
}

func (r *Repo) HasPassedAttempt(ctx context.Context, userID, assessmentID string) (bool, error) {
	var ok bool
	err := r.pool.QueryRow(ctx,
		`SELECT EXISTS(SELECT 1 FROM assessment_attempts WHERE user_id = $1 AND assessment_id = $2 AND passed = true)`,
		userID, assessmentID,
	).Scan(&ok)
	if err != nil {
		return false, fmt.Errorf("certificates: has passed attempt: %w", err)
	}
	return ok, nil
}

func (r *Repo) CreateAttemptCapped(ctx context.Context, userID, assessmentID string, maxAttempts int, answers json.RawMessage, score, total int, passed bool) (Attempt, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return Attempt{}, fmt.Errorf("certificates: begin attempt tx: %w", err)
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	var orgID string
	if err := tx.QueryRow(ctx, `SELECT org_id FROM assessments WHERE id = $1 AND type = 'final_test' FOR UPDATE`, assessmentID).Scan(&orgID); err != nil {
		return Attempt{}, fmt.Errorf("certificates: lock final test: %w", err)
	}
	var used int
	if err := tx.QueryRow(ctx,
		`SELECT COUNT(*) FROM assessment_attempts WHERE user_id = $1 AND assessment_id = $2`,
		userID, assessmentID,
	).Scan(&used); err != nil {
		return Attempt{}, fmt.Errorf("certificates: count attempts: %w", err)
	}
	if used >= maxAttempts {
		return Attempt{}, ErrAttemptsExhausted
	}

	var a Attempt
	err = tx.QueryRow(ctx,
		`INSERT INTO assessment_attempts (user_id, assessment_id, org_id, attempt_number, status, started_at, submitted_at, evaluated_at,
		                                  answers, score, max_score, percentage, passed)
		 SELECT $1, $2, $3, COALESCE(max(attempt_number), 0) + 1, 'evaluated', now(), now(), now(), $4::jsonb, $5::int, $6::int, $5::int * 100.0 / $6::int, $7
		   FROM assessment_attempts WHERE user_id = $1 AND assessment_id = $2
		 RETURNING id, user_id, assessment_id, answers, score::int, max_score::int, passed, submitted_at`,
		userID, assessmentID, orgID, answers, score, total, passed,
	).Scan(&a.ID, &a.UserID, &a.AssessmentID, &a.Answers, &a.Score, &a.Total, &a.Passed, &a.CompletedAt)
	if err != nil {
		return Attempt{}, fmt.Errorf("certificates: create attempt: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return Attempt{}, fmt.Errorf("certificates: commit attempt: %w", err)
	}
	return a, nil
}

func (r *Repo) GetCertificateForCourse(ctx context.Context, userID, courseID string) (Certificate, error) {
	var c Certificate
	err := r.pool.QueryRow(ctx,
		`SELECT id, user_id, course_id, assessment_attempt_id, issued_at, cert_uuid, issue_type, issued_by
		 FROM certificates WHERE user_id = $1 AND course_id = $2`,
		userID, courseID,
	).Scan(&c.ID, &c.UserID, &c.CourseID, &c.AssessmentAttemptID, &c.IssuedAt, &c.CertUUID, &c.IssueType, &c.IssuedBy)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Certificate{}, ErrNotFound
		}
		return Certificate{}, fmt.Errorf("certificates: get certificate: %w", err)
	}
	return c, nil
}

func (r *Repo) IssueCertificate(ctx context.Context, userID, courseID string, attemptID, issuedBy *string, issueType string) (Certificate, error) {
	var c Certificate
	err := r.pool.QueryRow(ctx,
		`WITH ins AS (
		   INSERT INTO certificates (user_id, course_id, assessment_attempt_id, issue_type, issued_by)
		   VALUES ($1, $2, $3, $4, $5)
		   ON CONFLICT (user_id, course_id) WHERE course_id IS NOT NULL DO NOTHING
		   RETURNING id, user_id, course_id, assessment_attempt_id, issued_at, cert_uuid, issue_type, issued_by),
		 logged AS (
		   INSERT INTO audit_logs (org_id, actor_user_id, action, target_type, target_id, after_state, created_at)
		   SELECT c.org_id, ins.issued_by, 'certificate.issued', 'user', ins.user_id,
		          jsonb_build_object('certificate_id', ins.id, 'course_id', ins.course_id, 'issue_type', ins.issue_type), now()
		     FROM ins JOIN courses c ON c.id = ins.course_id)
		 SELECT id, user_id, course_id, assessment_attempt_id, issued_at, cert_uuid, issue_type, issued_by FROM ins`,
		userID, courseID, attemptID, issueType, issuedBy,
	).Scan(&c.ID, &c.UserID, &c.CourseID, &c.AssessmentAttemptID, &c.IssuedAt, &c.CertUUID, &c.IssueType, &c.IssuedBy)
	if errors.Is(err, pgx.ErrNoRows) {
		return r.GetCertificateForCourse(ctx, userID, courseID)
	}
	if err != nil {
		return Certificate{}, fmt.Errorf("certificates: issue certificate: %w", err)
	}
	return c, nil
}

func (r *Repo) GetCertificateForProject(ctx context.Context, userID, projectID string) (Certificate, error) {
	var c Certificate
	err := r.pool.QueryRow(ctx,
		`SELECT id, user_id, project_id, issued_at, cert_uuid, issue_type, issued_by, note
		 FROM certificates WHERE user_id = $1 AND project_id = $2`,
		userID, projectID,
	).Scan(&c.ID, &c.UserID, &c.ProjectID, &c.IssuedAt, &c.CertUUID, &c.IssueType, &c.IssuedBy, &c.Note)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Certificate{}, ErrNotFound
		}
		return Certificate{}, fmt.Errorf("certificates: get project certificate: %w", err)
	}
	return c, nil
}

func (r *Repo) IssueProjectCertificate(ctx context.Context, userID, projectID string, issuedBy, note *string) (Certificate, error) {
	var c Certificate
	err := r.pool.QueryRow(ctx,
		`INSERT INTO certificates (user_id, project_id, issue_type, issued_by, note)
		 VALUES ($1, $2, $3, $4, $5)
		 RETURNING id, user_id, project_id, issued_at, cert_uuid, issue_type, issued_by, note`,
		userID, projectID, IssueTypeProjectCompletion, issuedBy, note,
	).Scan(&c.ID, &c.UserID, &c.ProjectID, &c.IssuedAt, &c.CertUUID, &c.IssueType, &c.IssuedBy, &c.Note)
	if err != nil {
		return Certificate{}, fmt.Errorf("certificates: issue project certificate: %w", err)
	}
	return c, nil
}

func (r *Repo) ListMyCertificates(ctx context.Context, userID string) ([]CertificateView, error) {
	rows, err := r.pool.Query(ctx,
		`SELECT cert.id, cert.user_id, cert.course_id, cert.assessment_attempt_id, cert.issued_at, cert.cert_uuid,
		        cert.issue_type, cert.issued_by, c.title, u.name
		 FROM certificates cert
		 JOIN courses c ON c.id = cert.course_id
		 JOIN users u ON u.id = cert.user_id
		 WHERE cert.user_id = $1 AND cert.revoked_at IS NULL
		 ORDER BY cert.issued_at DESC`, userID)
	if err != nil {
		return nil, fmt.Errorf("certificates: list my certificates: %w", err)
	}
	defer rows.Close()

	out := []CertificateView{}
	for rows.Next() {
		var v CertificateView
		if err := rows.Scan(&v.ID, &v.UserID, &v.CourseID, &v.AssessmentAttemptID, &v.IssuedAt, &v.CertUUID,
			&v.IssueType, &v.IssuedBy, &v.CourseTitle, &v.LearnerName); err != nil {
			return nil, fmt.Errorf("certificates: scan certificate view: %w", err)
		}
		out = append(out, v)
	}
	return out, rows.Err()
}

func (r *Repo) GetByUUID(ctx context.Context, certUUID string) (CertificateView, error) {
	var v CertificateView
	err := r.pool.QueryRow(ctx,
		`SELECT cert.id, cert.user_id, cert.course_id, cert.assessment_attempt_id, cert.issued_at, cert.cert_uuid,
		        cert.issue_type, cert.issued_by, c.title, u.name, cert.revoked_at
		 FROM certificates cert
		 JOIN courses c ON c.id = cert.course_id
		 JOIN users u ON u.id = cert.user_id
		 WHERE cert.cert_uuid = $1`, certUUID,
	).Scan(&v.ID, &v.UserID, &v.CourseID, &v.AssessmentAttemptID, &v.IssuedAt, &v.CertUUID,
		&v.IssueType, &v.IssuedBy, &v.CourseTitle, &v.LearnerName, &v.RevokedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return CertificateView{}, ErrNotFound
		}
		return CertificateView{}, fmt.Errorf("certificates: get by uuid: %w", err)
	}
	return v, nil
}

func (r *Repo) Revoke(ctx context.Context, orgID, certID, revokedBy, reason string) error {
	tag, err := r.pool.Exec(ctx,
		`UPDATE certificates cert SET revoked_at = now(), revoked_by = $3, revoked_reason = $4
		 FROM courses c
		 WHERE cert.id = $2 AND c.id = cert.course_id AND c.org_id = $1 AND cert.revoked_at IS NULL`,
		orgID, certID, revokedBy, reason)
	if err != nil {
		return fmt.Errorf("certificates: revoke: %w", err)
	}
	if tag.RowsAffected() == 1 {
		return nil
	}
	var revoked bool
	err = r.pool.QueryRow(ctx,
		`SELECT cert.revoked_at IS NOT NULL FROM certificates cert
		 JOIN courses c ON c.id = cert.course_id
		 WHERE cert.id = $2 AND c.org_id = $1`, orgID, certID).Scan(&revoked)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	if err != nil {
		return fmt.Errorf("certificates: revoke lookup: %w", err)
	}
	if revoked {
		return ErrAlreadyRevoked
	}
	return ErrNotFound
}

func (r *Repo) UpsertCertificateThreshold(ctx context.Context, courseID string, thresholdPercent *int) error {
	_, err := r.pool.Exec(ctx,
		`UPDATE courses SET certificate_threshold_percent = $2, updated_at = now() WHERE id = $1`,
		courseID, thresholdPercent,
	)
	if err != nil {
		return fmt.Errorf("certificates: upsert certificate threshold: %w", err)
	}
	return nil
}

func (r *Repo) GetCertificateThreshold(ctx context.Context, courseID string) (*int, error) {
	var threshold *int
	err := r.pool.QueryRow(ctx,
		`SELECT certificate_threshold_percent FROM courses WHERE id = $1`, courseID,
	).Scan(&threshold)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, fmt.Errorf("certificates: get certificate threshold: %w", err)
	}
	return threshold, nil
}
