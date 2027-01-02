package courses

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/mindforge/backend/internal/testdb"
	"github.com/mindforge/backend/internal/testdomain"
)

type deleteFixture struct {
	pool                              *pgxpool.Pool
	repo                              *Repo
	org, author, learner, course, mod string
}

func seedArchivedCourse(t *testing.T) deleteFixture {
	t.Helper()
	pool := testdb.New(t)
	ctx := context.Background()
	f := deleteFixture{pool: pool, repo: NewRepo(pool)}
	f.org, f.author, f.course = seedCourseFixture(t, ctx, pool)
	f.learner = f.one(t, `INSERT INTO users (email, name) VALUES ('learner@`+testdomain.Domain+`', 'L') RETURNING id`)
	section := f.one(t, `INSERT INTO course_sections (course_id, title, position) VALUES ($1, 'S', 0) RETURNING id`, f.course)
	f.mod = f.one(t, `INSERT INTO course_modules (course_id, section_id, title, type, position, storage_key, estimated_minutes)
		VALUES ($1, $2, 'M', 'notes', 0, 'asset-1', 90) RETURNING id`, f.course, section)
	f.exec(t, `UPDATE courses SET status = 'archived' WHERE id = $1`, f.course)
	return f
}

func (f deleteFixture) one(t *testing.T, q string, args ...any) (id string) {
	t.Helper()
	if err := f.pool.QueryRow(context.Background(), q, args...).Scan(&id); err != nil {
		t.Fatalf("%s: %v", q, err)
	}
	return id
}

func (f deleteFixture) exec(t *testing.T, q string, args ...any) {
	t.Helper()
	if _, err := f.pool.Exec(context.Background(), q, args...); err != nil {
		t.Fatalf("%s: %v", q, err)
	}
}

func TestDeleteArchivedCourse_RefusesWhatPeopleWouldLose(t *testing.T) {
	f := seedArchivedCourse(t)
	ctx := context.Background()
	for _, c := range []struct {
		name, want, setup, undo string
		args                    []any
	}{
		{"purchase", "purchases", `INSERT INTO purchases (org_id, user_id, course_id, amount_cents, currency, provider_ref, status) VALUES ($1, $2, $3, 100, 'INR', 'r', 'refunded')`,
			`DELETE FROM purchases`, []any{f.org, f.learner, f.course}},
		{"certificate", "certificates", `INSERT INTO certificates (user_id, course_id) VALUES ($1, $2)`, `DELETE FROM certificates`, []any{f.author, f.course}},
		{"progress", "progress", `INSERT INTO module_progress (user_id, module_id, course_id, status) VALUES ($1, $2, $3, 'in_progress')`,
			`DELETE FROM module_progress`, []any{f.learner, f.mod, f.course}},
		{"review", "reviews", `INSERT INTO feedback (org_id, subject_type, subject_id, user_id, rating) VALUES ($1, 'course', $2, $3, 4)`,
			`DELETE FROM feedback`, []any{f.org, f.course, f.learner}},
		{"path", "learning path", `WITH p AS (INSERT INTO paths (org_id, name, slug) VALUES ($1, 'P', 'p') RETURNING id)
			INSERT INTO path_items (path_id, title, topic_key, resource_type, resource_id) SELECT id, 'T', 't', 'course', $2 FROM p`,
			`DELETE FROM path_items`, []any{f.org, f.course}},
		{"bundle", "course bundle", `WITH b AS (INSERT INTO course_bundles (org_id, creator_id, title, slug) VALUES ($1, $2, 'Bundle', 'bundle') RETURNING id)
			INSERT INTO course_bundle_items (bundle_id, course_id, position) SELECT id, $3, 0 FROM b`,
			`DELETE FROM course_bundle_items`, []any{f.org, f.author, f.course}},
	} {
		f.exec(t, c.setup, c.args...)
		_, err := f.repo.DeleteArchivedCourse(ctx, f.org, f.author, f.course)
		var blocked DeleteBlockedError
		if !errors.As(err, &blocked) || len(blocked.Reasons) != 1 || !strings.Contains(blocked.Reasons[0], c.want) {
			t.Errorf("%s: err = %v, want one reason about %q", c.name, err, c.want)
		}
		f.exec(t, c.undo)
	}

	other := f.one(t, `INSERT INTO organizations (slug, name) VALUES ('other', 'Other') RETURNING id`)
	if _, err := f.repo.DeleteArchivedCourse(ctx, other, f.author, f.course); !errors.Is(err, ErrNotFound) {
		t.Errorf("another organization: err = %v, want ErrNotFound", err)
	}
	f.exec(t, `UPDATE courses SET status = 'published' WHERE id = $1`, f.course)
	if _, err := f.repo.DeleteArchivedCourse(ctx, f.org, f.author, f.course); !errors.Is(err, ErrNotArchived) {
		t.Errorf("published course: err = %v, want ErrNotArchived", err)
	}
	if n := f.one(t, `SELECT count(*)::text FROM course_modules WHERE course_id = $1 AND deleted_at IS NULL`, f.course); n != "1" {
		t.Errorf("a refused delete changed the lessons: %s live", n)
	}
}

func TestDeleteArchivedCourse_RemovesCourseAndDetachesTheRest(t *testing.T) {
	f := seedArchivedCourse(t)
	ctx := context.Background()
	f.exec(t, `INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2), ($3, $2)`, f.learner, f.course, f.author)
	f.exec(t, `INSERT INTO module_progress (user_id, module_id, course_id, status) VALUES ($1, $2, $3, 'completed')`, f.author, f.mod, f.course)
	f.exec(t, `INSERT INTO content_assignments (org_id, content_type, content_id, assignee_type, assignee_id) VALUES ($1, 'course', $2, 'user', $3)`, f.org, f.course, f.learner)
	f.exec(t, `INSERT INTO course_assets (org_id, storage_key, size_bytes) VALUES ($1, 'asset-1', 10)`, f.org)
	lab := f.one(t, `INSERT INTO lab_definitions (org_id, course_id, module_id, scope, title, lab_type, environment, is_published, is_required, created_by)
		VALUES ($1, $2, $3, 'module', 'Lab', 'terminal', 'ubuntu', true, true, $4) RETURNING id`, f.org, f.course, f.mod, f.author)
	coupon := f.one(t, `INSERT INTO coupons (org_id, code, discount_type, discount_value) VALUES ($1, 'ONLY', 'percent', 50) RETURNING id`, f.org)
	f.exec(t, `INSERT INTO coupon_courses (coupon_id, course_id) VALUES ($1, $2)`, coupon, f.course)
	quiz := f.one(t, `INSERT INTO assessments (org_id, title, slug, type, parent_type, parent_id, created_by) VALUES ($1, 'Quiz', 'quiz', 'mcq', 'course', $2, $3) RETURNING id`, f.org, f.course, f.author)
	check := f.one(t, `INSERT INTO assessments (org_id, title, slug, type, parent_type, parent_id, created_by) VALUES ($1, 'KC', 'kc', 'knowledge_check', 'module', $2, $3) RETURNING id`, f.org, f.mod, f.author)

	released, err := f.repo.DeleteArchivedCourse(ctx, f.org, f.author, f.course)
	if err != nil {
		t.Fatalf("delete: %v", err)
	}
	if len(released) != 1 || released[0] != "asset-1" {
		t.Errorf("released = %v, want the lesson file", released)
	}
	for name, c := range map[string]struct {
		q    string
		arg  string
		want string
	}{
		"course":          {`SELECT count(*)::text FROM courses WHERE id = $1`, f.course, "0"},
		"assignment":      {`SELECT count(*)::text FROM content_assignments WHERE content_id = $1`, f.course, "0"},
		"knowledge check": {`SELECT count(*)::text FROM assessments WHERE id = $1`, check, "0"},
		"quiz":            {`SELECT parent_type FROM assessments WHERE id = $1`, quiz, "standalone"},
		"lab":             {`SELECT scope || ' ' || is_published FROM lab_definitions WHERE id = $1`, lab, "standalone false"},
		"coupon":          {`SELECT is_active::text FROM coupons WHERE id = $1`, coupon, "false"},
		"audit":           {`SELECT before_state->>'title' FROM audit_logs WHERE action = 'course.deleted' AND target_id = $1`, f.course, "Target Course"},
	} {
		if got := f.one(t, c.q, c.arg); got != c.want {
			t.Errorf("%s = %q, want %q", name, got, c.want)
		}
	}
}

func TestListCourses_ArchivedOnlyOnRequestAndHoursFromLessons(t *testing.T) {
	f := seedArchivedCourse(t)
	ctx := context.Background()
	f.exec(t, `UPDATE courses SET estimated_hours = 1 WHERE id = $1`, f.course)
	for name, c := range map[string]struct {
		filter CourseFilter
		want   int
	}{
		"catalog":       {CourseFilter{}, 0},
		"own courses":   {CourseFilter{CreatorID: &f.author}, 0},
		"own archived":  {CourseFilter{CreatorID: &f.author, Status: StatusArchived}, 1},
		"all archived":  {CourseFilter{Status: StatusArchived}, 1},
		"draft ignored": {CourseFilter{Status: StatusDraft}, 0},
	} {
		list, total, err := f.repo.ListCourses(ctx, f.org, c.filter)
		if err != nil || len(list) != c.want || total != c.want {
			t.Fatalf("%s: len = %d, total = %d, err = %v, want %d", name, len(list), total, err, c.want)
		}
		if c.want == 1 && (list[0].EstimatedHours == nil || *list[0].EstimatedHours != 1.5) {
			t.Errorf("%s: hours = %v, want 1.5 from the lessons", name, list[0].EstimatedHours)
		}
	}
}
