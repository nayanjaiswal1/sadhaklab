package courses

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/mindforge/backend/internal/auth"
	"github.com/mindforge/backend/internal/tenant"
	"github.com/nayanjaiswal1/kit/httputil"
)

var ErrNotArchived = errors.New("courses: not archived")

type DeleteBlockedError struct {
	Reasons []string
}

func (e DeleteBlockedError) Error() string {
	return "courses: delete blocked: " + strings.Join(e.Reasons, ", ")
}

func (e DeleteBlockedError) UserMessage() string {
	return "This course can't be deleted: " + strings.Join(e.Reasons, ", ") + ". It stays archived, so nothing is lost."
}

const reasonInUse = "other content still uses it"

const courseModulesSQL = `(SELECT id FROM course_modules WHERE course_id = $1)`

const courseAssessmentsSQL = `((a.parent_type = 'course' AND a.parent_id = $1) OR (a.parent_type = 'module' AND a.parent_id IN ` + courseModulesSQL + `))`

const deleteBlockersSQL = `SELECT array_remove(ARRAY[
	CASE WHEN EXISTS (SELECT 1 FROM courses WHERE id = $1 AND source = 'bundle')
	       OR EXISTS (SELECT 1 FROM content_releases WHERE course_id = $1)
	       OR EXISTS (SELECT 1 FROM org_course_pins WHERE course_id = $1)
	     THEN 'it is managed by the content pipeline' END,
	CASE WHEN EXISTS (SELECT 1 FROM purchases WHERE course_id = $1)
	       OR EXISTS (SELECT 1 FROM gifts WHERE course_id = $1)
	       OR EXISTS (SELECT 1 FROM earnings WHERE course_id = $1)
	     THEN 'it has purchases' END,
	CASE WHEN EXISTS (SELECT 1 FROM certificates WHERE course_id = $1)
	     THEN 'it has issued certificates' END,
	CASE WHEN EXISTS (SELECT 1 FROM enrollments WHERE course_id = $1 AND completed_at IS NOT NULL AND user_id <> $2)
	       OR EXISTS (SELECT 1 FROM module_progress WHERE (course_id = $1 OR module_id IN ` + courseModulesSQL + `) AND status <> 'not_started' AND user_id <> $2)
	       OR EXISTS (SELECT 1 FROM lesson_watch WHERE module_id IN ` + courseModulesSQL + ` AND user_id <> $2)
	       OR EXISTS (SELECT 1 FROM learning_annotations WHERE source_type = 'module' AND source_id IN ` + courseModulesSQL + ` AND user_id <> $2)
	       OR EXISTS (SELECT 1 FROM lab_sessions WHERE module_id IN ` + courseModulesSQL + ` AND user_id <> $2)
	       OR EXISTS (SELECT 1 FROM system_design_attempts WHERE module_id IN ` + courseModulesSQL + ` AND user_id <> $2)
	       OR EXISTS (SELECT 1 FROM system_design_chat_messages WHERE module_id IN ` + courseModulesSQL + ` AND user_id <> $2)
	       OR EXISTS (SELECT 1 FROM coding_problem_submissions s JOIN coding_problems p ON p.id = s.problem_id
	                  WHERE p.module_id IN ` + courseModulesSQL + ` AND s.user_id <> $2)
	       OR EXISTS (SELECT 1 FROM assessment_attempts t JOIN assessments a ON a.id = t.assessment_id
	                  WHERE ` + courseAssessmentsSQL + ` AND t.user_id IS DISTINCT FROM $2)
	       OR EXISTS (SELECT 1 FROM revision_plans WHERE course_id = $1 AND user_id <> $2)
	     THEN 'other people have progress in it' END,
	CASE WHEN EXISTS (SELECT 1 FROM feedback WHERE user_id <> $2 AND
	                    ((subject_type = 'course' AND subject_id = $1) OR (subject_type = 'module' AND subject_id IN ` + courseModulesSQL + `)))
	       OR EXISTS (SELECT 1 FROM discussion_threads WHERE course_id = $1 AND author_id IS DISTINCT FROM $2)
	       OR EXISTS (SELECT 1 FROM discussion_replies r JOIN discussion_threads d ON d.id = r.thread_id
	                  WHERE d.course_id = $1 AND r.author_id IS DISTINCT FROM $2)
	     THEN 'other people have written reviews or discussions in it' END,
	CASE WHEN EXISTS (SELECT 1 FROM path_items i JOIN paths p ON p.id = i.path_id
	                  WHERE i.resource_type = 'course' AND i.resource_id = $1 AND p.deleted_at IS NULL)
	     THEN 'a learning path includes it' END,
	CASE WHEN EXISTS (SELECT 1 FROM course_bundle_items WHERE course_id = $1)
	     THEN 'a course bundle includes it' END,
	CASE WHEN EXISTS (SELECT 1 FROM contest_problems k JOIN coding_problems p ON p.id = k.problem_id
	                  WHERE p.module_id IN ` + courseModulesSQL + `)
	     THEN 'a contest uses its problems' END,
	CASE WHEN EXISTS (SELECT 1 FROM wiki_pages g JOIN wiki_spaces w ON w.id = g.space_id
	                  WHERE w.course_id = $1 AND g.deleted_at IS NULL)
	     THEN 'it has course docs in the wiki' END
], NULL)`

var deleteDetachSQL = []string{
	`UPDATE lab_definitions l
	 SET scope = 'standalone', module_id = NULL, course_id = NULL, is_required = false, updated_at = now(),
	     is_published = is_published AND EXISTS (
	       SELECT 1 FROM course_modules o WHERE o.lab_id = l.id AND o.course_id <> $1 AND o.deleted_at IS NULL)
	 WHERE l.course_id = $1 OR l.module_id IN ` + courseModulesSQL,
	`UPDATE lab_sessions SET module_id = NULL WHERE module_id IN ` + courseModulesSQL,
	`DELETE FROM assessments a WHERE a.type IN ('final_test', 'knowledge_check') AND ` + courseAssessmentsSQL,
	`UPDATE assessments a SET parent_type = 'standalone', parent_id = NULL, updated_at = now() WHERE ` + courseAssessmentsSQL,
	`UPDATE coupons SET is_active = false, updated_at = now()
	 WHERE id IN (SELECT coupon_id FROM coupon_courses WHERE course_id = $1)
	   AND NOT EXISTS (SELECT 1 FROM coupon_courses o WHERE o.coupon_id = coupons.id AND o.course_id <> $1)`,
	`UPDATE calendar_events SET course_id = NULL, updated_at = now() WHERE course_id = $1`,
	`DELETE FROM content_assignments WHERE content_type = 'course' AND content_id = $1`,
	`UPDATE course_modules SET deleted_at = COALESCE(deleted_at, now()) WHERE course_id = $1`,
}

func (r *Repo) DeleteArchivedCourse(ctx context.Context, orgID, actorID, id string) ([]string, error) {
	if uuid.Validate(id) != nil {
		return nil, ErrNotFound
	}
	var released []string
	err := r.tx(tenant.AllOrgs(ctx), func(tx pgx.Tx) error {
		var title, slug, status string
		err := tx.QueryRow(ctx,
			`SELECT title, slug, status FROM courses WHERE id = $1 AND org_id = $2 FOR UPDATE`, id, orgID,
		).Scan(&title, &slug, &status)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		if err != nil {
			return fmt.Errorf("load: %w", err)
		}
		if status != StatusArchived {
			return ErrNotArchived
		}
		var reasons []string
		if err := tx.QueryRow(ctx, deleteBlockersSQL, id, actorID).Scan(&reasons); err != nil {
			return fmt.Errorf("check use: %w", err)
		}
		if len(reasons) > 0 {
			return DeleteBlockedError{Reasons: reasons}
		}
		for _, q := range deleteDetachSQL {
			if _, err := tx.Exec(ctx, q, id); err != nil {
				return fmt.Errorf("detach: %w", err)
			}
		}
		if released, err = releaseCourseAssets(ctx, tx, orgID, id); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `DELETE FROM courses WHERE id = $1 AND org_id = $2`, id, orgID); err != nil {
			return fmt.Errorf("delete: %w", err)
		}
		before, err := json.Marshal(map[string]string{"title": title, "slug": slug})
		if err != nil {
			return fmt.Errorf("audit state: %w", err)
		}
		if _, err := tx.Exec(ctx,
			`INSERT INTO audit_logs (org_id, actor_user_id, action, target_type, target_id, before_state)
			 VALUES ($1, $2, 'course.deleted', 'course', $3, $4)`, orgID, actorID, id, before); err != nil {
			return fmt.Errorf("audit: %w", err)
		}
		return nil
	})
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23503" {
		return nil, DeleteBlockedError{Reasons: []string{reasonInUse}}
	}
	if err != nil {
		return nil, fmt.Errorf("courses.DeleteArchivedCourse: %w", err)
	}
	return released, nil
}

func releaseCourseAssets(ctx context.Context, tx pgx.Tx, orgID, courseID string) ([]string, error) {
	rows, err := tx.Query(ctx,
		`SELECT DISTINCT ON (storage_key) id::text, storage_key FROM course_modules
		 WHERE course_id = $1 AND storage_key <> ''`, courseID)
	if err != nil {
		return nil, fmt.Errorf("list assets: %w", err)
	}
	type asset struct{ ModuleID, Key string }
	assets, err := pgx.CollectRows(rows, pgx.RowToStructByPos[asset])
	if err != nil {
		return nil, fmt.Errorf("list assets: %w", err)
	}
	released := []string{}
	for _, a := range assets {
		key, err := releaseModuleAsset(ctx, tx, orgID, a.ModuleID, a.Key, true)
		if err != nil {
			return nil, err
		}
		if key != "" {
			released = append(released, key)
		}
	}
	return released, nil
}

func (h *Handler) DeleteArchivedCourse(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.RequireClaims(w, r)
	if !ok {
		return
	}
	released, err := h.repo.DeleteArchivedCourse(r.Context(), claims.OrgID, claims.UserID, httputil.URLParam(r, "courseID"))
	if err != nil {
		writeDomainError(w, err)
		return
	}
	for _, key := range released {
		h.service.DeleteAssetObject(r.Context(), key)
	}
	w.WriteHeader(http.StatusNoContent)
}
