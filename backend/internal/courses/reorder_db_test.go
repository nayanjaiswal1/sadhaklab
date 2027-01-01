package courses

import (
	"context"
	"testing"

	"github.com/mindforge/backend/internal/testdb"
)

func TestReorderSectionsAndModules(t *testing.T) {
	pool := testdb.New(t)
	ctx := context.Background()
	repo := NewRepo(pool)
	orgID, _, courseID := seedCourseFixture(t, ctx, pool)

	var sections, modules []string
	for _, title := range []string{"A", "B"} {
		s, err := repo.CreateSection(ctx, CourseSection{CourseID: courseID, Title: title})
		if err != nil {
			t.Fatalf("CreateSection: %v", err)
		}
		sections = append(sections, s.ID)
	}
	for pos := range 2 {
		var id string
		if err := pool.QueryRow(ctx,
			`INSERT INTO course_modules (course_id, section_id, title, type, position) VALUES ($1, $2, 'M', 'notes', $3) RETURNING id`,
			courseID, sections[0], pos).Scan(&id); err != nil {
			t.Fatalf("seed module: %v", err)
		}
		modules = append(modules, id)
	}
	first := func(table, column, parent string) (id string) {
		t.Helper()
		if err := pool.QueryRow(ctx, `SELECT id FROM `+table+` WHERE `+column+` = $1 ORDER BY position LIMIT 1`, parent).Scan(&id); err != nil {
			t.Fatalf("first %s: %v", table, err)
		}
		return id
	}

	if err := repo.ReorderSections(ctx, orgID, courseID, []string{sections[1], sections[0]}); err != nil {
		t.Fatalf("ReorderSections: %v", err)
	}
	if got := first("course_sections", "course_id", courseID); got != sections[1] {
		t.Errorf("first section = %s, want %s", got, sections[1])
	}
	if err := repo.ReorderModules(ctx, orgID, sections[0], []string{modules[1], modules[0]}); err != nil {
		t.Fatalf("ReorderModules: %v", err)
	}
	if got := first("course_modules", "section_id", sections[0]); got != modules[1] {
		t.Errorf("first module = %s, want %s", got, modules[1])
	}
}
