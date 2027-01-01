package systemdesign

import (
	"context"
	"testing"

	"github.com/mindforge/backend/internal/testdb"
	"github.com/mindforge/backend/internal/testdomain"
	"github.com/nayanjaiswal1/kit/pagination"
)

func TestListBoardsIsOwnOrgAndPagedByQuestion(t *testing.T) {
	pool := testdb.New(t)
	ctx := context.Background()
	repo := NewRepo(pool)
	id := func(q string, args ...any) string {
		t.Helper()
		var v string
		if err := pool.QueryRow(ctx, q, args...).Scan(&v); err != nil {
			t.Fatalf("seed %q: %v", q, err)
		}
		return v
	}
	user := func(name string) string {
		return id(`INSERT INTO users (email, name) VALUES ($1, $2) RETURNING id`, name+"@"+testdomain.Domain, name)
	}
	me, other := user("boards-me"), user("boards-other")
	org := func(slug string) string {
		return id(`INSERT INTO organizations (slug, name) VALUES ($1, $1) RETURNING id`, slug)
	}
	orgA, orgB := org("boards-a"), org("boards-b")
	question := func(orgID, slug string) string {
		course := id(`INSERT INTO courses (org_id, creator_id, title, slug) VALUES ($1, $2, $3, $3) RETURNING id`, orgID, me, slug)
		section := id(`INSERT INTO course_sections (course_id, title, position) VALUES ($1, 'S', 0) RETURNING id`, course)
		return id(`INSERT INTO course_modules (course_id, section_id, title, type) VALUES ($1, $2, $3, 'system_design') RETURNING id`, course, section, slug)
	}
	draw := func(module, owner string, n, minutesAgo int) {
		t.Helper()
		if _, err := pool.Exec(ctx, `INSERT INTO system_design_attempts (module_id, user_id, attempt_number, scene, updated_at)
			VALUES ($1, $2, $3, '{"elements":[{"id":"a"},{"id":"b","isDeleted":true},{"id":"c","customData":{"icon":true}}],"appState":{}}', now() - make_interval(mins => $4))`, module, owner, n, minutesAgo); err != nil {
			t.Fatal(err)
		}
	}
	first, second, foreign := question(orgA, "q-first"), question(orgA, "q-second"), question(orgB, "q-foreign")
	draw(first, me, 1, 30)
	draw(first, me, 2, 5)
	draw(second, me, 1, 10)
	draw(second, other, 1, 1)
	blank := question(orgA, "q-blank")
	for module, n := range map[string]int{second: 2, blank: 1} {
		if _, err := repo.CreateAttempt(ctx, module, me, n); err != nil {
			t.Fatal(err)
		}
	}
	draw(foreign, me, 1, 1)

	page, err := repo.ListBoards(ctx, orgA, me, pagination.Params{Limit: 1})
	if err != nil {
		t.Fatal(err)
	}
	if len(page.Items) != 1 || page.Items[0].ModuleID != first || page.NextCursor == "" {
		t.Fatalf("the most recently edited question comes first: %+v", page)
	}
	boards := page.Items[0].Boards
	if len(boards) != 2 || boards[0].AttemptNum != 2 || boards[0].ShapeCount != 1 {
		t.Fatalf("boards of one question, newest first, deleted shapes not counted: %+v", boards)
	}
	at, cursorID, err := pagination.DecodeCursor(page.NextCursor, "test")
	if err != nil {
		t.Fatal(err)
	}
	page, err = repo.ListBoards(ctx, orgA, me, pagination.Params{Limit: 5, After: &at, AfterID: cursorID})
	if err != nil {
		t.Fatal(err)
	}
	if len(page.Items) != 1 || page.Items[0].ModuleID != second || len(page.Items[0].Boards) != 1 || page.NextCursor != "" {
		t.Fatalf("second page must hold only my other question in this org, without blank boards: %+v", page)
	}
}
