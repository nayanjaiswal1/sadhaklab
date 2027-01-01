package systemdesign

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/nayanjaiswal1/kit/pagination"
)

var (
	ErrNotFound = errors.New("systemdesign: not found")
	ErrNotOwner = errors.New("systemdesign: not owner")
)

type Repo struct {
	pool *pgxpool.Pool
}

func NewRepo(pool *pgxpool.Pool) *Repo {
	return &Repo{pool: pool}
}

func (r *Repo) ListAttemptSummaries(ctx context.Context, moduleID, userID string) ([]AttemptSummary, error) {
	rows, err := r.pool.Query(ctx,
		`SELECT id, attempt_number, feedback IS NOT NULL, created_at, updated_at
		 FROM system_design_attempts
		 WHERE module_id = $1 AND user_id = $2
		 ORDER BY attempt_number ASC`, moduleID, userID)
	if err != nil {
		return nil, fmt.Errorf("systemdesign: list attempt summaries: %w", err)
	}
	defer rows.Close()

	out := []AttemptSummary{}
	for rows.Next() {
		var a AttemptSummary
		if err := rows.Scan(&a.ID, &a.AttemptNum, &a.HasFeedback, &a.CreatedAt, &a.UpdatedAt); err != nil {
			return nil, fmt.Errorf("systemdesign: scan attempt summary: %w", err)
		}
		out = append(out, a)
	}
	return out, rows.Err()
}

func (r *Repo) ListBoards(ctx context.Context, orgID, userID string, p pagination.Params) (pagination.Page[QuestionBoards], error) {
	page, err := pagination.Query(ctx, r.pool, p, pagination.Keyset[QuestionBoards]{
		Select: `SELECT q.module_id, q.question, q.course_slug, q.course_title, q.updated_at, q.boards FROM (
			SELECT cm.id AS module_id, cm.title AS question, c.slug AS course_slug, c.title AS course_title, max(a.updated_at) AS updated_at,
			       jsonb_agg(jsonb_build_object(
			           'id', a.id, 'attempt_number', a.attempt_number, 'has_feedback', a.feedback IS NOT NULL, 'updated_at', a.updated_at,
			           'shape_count', (SELECT count(*) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(a.scene->'elements') = 'array' THEN a.scene->'elements' ELSE '[]' END) e
			                           WHERE e->>'isDeleted' IS DISTINCT FROM 'true' AND e->>'containerId' IS NULL AND e->'customData'->>'icon' IS NULL)
			       ) ORDER BY a.attempt_number DESC) AS boards
			FROM system_design_attempts a
			JOIN course_modules cm ON cm.id = a.module_id AND cm.deleted_at IS NULL
			JOIN courses c ON c.id = cm.course_id
			WHERE a.user_id = $1 AND c.org_id = $2
			  AND CASE WHEN jsonb_typeof(a.scene->'elements') = 'array' THEN jsonb_array_length(a.scene->'elements') > 0 ELSE false END
			GROUP BY cm.id, c.id
		) q WHERE true`,
		Args:    []any{userID, orgID},
		TimeCol: "q.updated_at",
		IDCol:   "q.module_id",
		Scan: func(rows pgx.Rows) (QuestionBoards, error) {
			var q QuestionBoards
			err := rows.Scan(&q.ModuleID, &q.Question, &q.CourseSlug, &q.CourseTitle, &q.UpdatedAt, &q.Boards)
			return q, err
		},
		Key: func(q QuestionBoards) (time.Time, string) { return q.UpdatedAt, q.ModuleID },
	})
	if err != nil {
		return page, fmt.Errorf("systemdesign: list boards: %w", err)
	}
	return page, nil
}

func (r *Repo) NextAttemptNumber(ctx context.Context, moduleID, userID string) (int, error) {
	var max int
	err := r.pool.QueryRow(ctx,
		`SELECT COALESCE(MAX(attempt_number), 0) FROM system_design_attempts WHERE module_id = $1 AND user_id = $2`,
		moduleID, userID).Scan(&max)
	if err != nil {
		return 0, fmt.Errorf("systemdesign: next attempt number: %w", err)
	}
	return max + 1, nil
}

func (r *Repo) CreateAttempt(ctx context.Context, moduleID, userID string, attemptNum int) (Attempt, error) {
	return r.scanAttemptRow(r.pool.QueryRow(ctx,
		`INSERT INTO system_design_attempts (module_id, user_id, attempt_number)
		 VALUES ($1, $2, $3)
		 RETURNING id, module_id, user_id, attempt_number, scene, feedback, feedback_at, created_at, updated_at`,
		moduleID, userID, attemptNum))
}

func (r *Repo) GetAttempt(ctx context.Context, moduleID, userID, attemptID string) (Attempt, error) {
	return r.scanAttemptRow(r.pool.QueryRow(ctx,
		`SELECT id, module_id, user_id, attempt_number, scene, feedback, feedback_at, created_at, updated_at
		 FROM system_design_attempts WHERE id = $1 AND module_id = $2 AND user_id = $3`,
		attemptID, moduleID, userID))
}

func (r *Repo) SaveScene(ctx context.Context, moduleID, userID, attemptID string, scene Scene) (Attempt, error) {
	raw, err := json.Marshal(scene)
	if err != nil {
		return Attempt{}, fmt.Errorf("systemdesign: marshal scene: %w", err)
	}
	return r.scanAttemptRow(r.pool.QueryRow(ctx,
		`UPDATE system_design_attempts SET scene = $1, updated_at = now()
		 WHERE id = $2 AND module_id = $3 AND user_id = $4
		 RETURNING id, module_id, user_id, attempt_number, scene, feedback, feedback_at, created_at, updated_at`,
		raw, attemptID, moduleID, userID))
}

func (r *Repo) SaveFeedback(ctx context.Context, moduleID, userID, attemptID, feedback string) (Attempt, error) {
	return r.scanAttemptRow(r.pool.QueryRow(ctx,
		`UPDATE system_design_attempts SET feedback = $1, feedback_at = now(), updated_at = now()
		 WHERE id = $2 AND module_id = $3 AND user_id = $4
		 RETURNING id, module_id, user_id, attempt_number, scene, feedback, feedback_at, created_at, updated_at`,
		feedback, attemptID, moduleID, userID))
}

func (r *Repo) scanAttemptRow(row pgx.Row) (Attempt, error) {
	var a Attempt
	var raw []byte
	err := row.Scan(&a.ID, &a.ModuleID, &a.UserID, &a.AttemptNum, &raw, &a.Feedback, &a.FeedbackAt, &a.CreatedAt, &a.UpdatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Attempt{}, ErrNotFound
		}
		return Attempt{}, fmt.Errorf("systemdesign: scan attempt: %w", err)
	}
	if err := json.Unmarshal(raw, &a.Scene); err != nil {
		return Attempt{}, fmt.Errorf("systemdesign: unmarshal scene: %w", err)
	}
	return a, nil
}

func (r *Repo) ListChatMessages(ctx context.Context, moduleID, userID string) ([]ChatMessage, error) {
	rows, err := r.pool.Query(ctx,
		`SELECT id, role, content, created_at FROM system_design_chat_messages
		 WHERE module_id = $1 AND user_id = $2 ORDER BY created_at ASC`, moduleID, userID)
	if err != nil {
		return nil, fmt.Errorf("systemdesign: list chat messages: %w", err)
	}
	defer rows.Close()

	out := []ChatMessage{}
	for rows.Next() {
		var m ChatMessage
		if err := rows.Scan(&m.ID, &m.Role, &m.Content, &m.CreatedAt); err != nil {
			return nil, fmt.Errorf("systemdesign: scan chat message: %w", err)
		}
		out = append(out, m)
	}
	return out, rows.Err()
}

func (r *Repo) InsertChatMessage(ctx context.Context, moduleID, userID, role, content string) (ChatMessage, error) {
	var m ChatMessage
	err := r.pool.QueryRow(ctx,
		`INSERT INTO system_design_chat_messages (module_id, user_id, role, content)
		 VALUES ($1, $2, $3, $4) RETURNING id, role, content, created_at`,
		moduleID, userID, role, content).Scan(&m.ID, &m.Role, &m.Content, &m.CreatedAt)
	if err != nil {
		return ChatMessage{}, fmt.Errorf("systemdesign: insert chat message: %w", err)
	}
	return m, nil
}
