package wiki

import (
	"context"
	"encoding/json"
	"errors"
	"testing"

	"github.com/mindforge/backend/internal/testdb"
	"github.com/mindforge/backend/internal/testdomain"
)

func TestCheckNewParent(t *testing.T) {
	pool := testdb.New(t)
	repo := NewRepo(pool)
	svc := NewService(repo, nil)
	ctx := context.Background()

	var orgID, userID string
	if err := pool.QueryRow(ctx, `INSERT INTO organizations (slug, name) VALUES ('wiki-parent', 'P') RETURNING id`).Scan(&orgID); err != nil {
		t.Fatalf("seed org: %v", err)
	}
	if err := pool.QueryRow(ctx, `INSERT INTO users (email, name) VALUES ('parent@`+testdomain.Domain+`', 'P') RETURNING id`).Scan(&userID); err != nil {
		t.Fatalf("seed user: %v", err)
	}
	space := func(slug string) Space {
		s, err := repo.CreateSpace(ctx, orgID, slug, slug, nil, nil, nil, "members", userID)
		if err != nil {
			t.Fatalf("create space: %v", err)
		}
		return s
	}
	page := func(spaceID, slug string, parent *string) Page {
		p, err := repo.CreatePage(ctx, spaceID, slug, slug, parent, nil, json.RawMessage(`{}`), slug, userID)
		if err != nil {
			t.Fatalf("create page: %v", err)
		}
		return p
	}

	main, other := space("main"), space("other")
	root := page(main.ID, "root", nil)
	child := page(main.ID, "child", &root.ID)
	grandchild := page(main.ID, "grandchild", &child.ID)
	sibling := page(main.ID, "sibling", nil)
	foreign := page(other.ID, "foreign", nil)

	for name, parentID := range map[string]string{
		"self":          root.ID,
		"child":         child.ID,
		"grandchild":    grandchild.ID,
		"another space": foreign.ID,
	} {
		if err := svc.checkNewParent(ctx, orgID, root, parentID); !errors.Is(err, ErrValidation) {
			t.Errorf("%s: err=%v, want ErrValidation", name, err)
		}
	}
	if err := svc.checkNewParent(ctx, orgID, root, sibling.ID); err != nil {
		t.Errorf("sibling: err=%v, want nil", err)
	}
}

func TestListSpacesAndBundle(t *testing.T) {
	pool := testdb.New(t)
	repo := NewRepo(pool)
	svc := NewService(repo, nil)
	ctx := context.Background()
	var orgID, author, student, courseID string
	if err := pool.QueryRow(ctx,
		`WITH o AS (INSERT INTO organizations (slug, name) VALUES ('wiki-spaces', 'S') RETURNING id),
		      a AS (INSERT INTO users (email, name) VALUES ('author@`+testdomain.Domain+`', 'A') RETURNING id),
		      s AS (INSERT INTO users (email, name) VALUES ('student@`+testdomain.Domain+`', 'S') RETURNING id),
		      c AS (INSERT INTO courses (org_id, slug, title, creator_id) SELECT o.id, 'course', 'Course', a.id FROM o, a RETURNING id)
		 SELECT o.id, a.id, s.id, c.id FROM o, a, s, c`).Scan(&orgID, &author, &student, &courseID); err != nil {
		t.Fatalf("seed: %v", err)
	}
	for slug, course := range map[string]*string{"open": nil, "course": &courseID} {
		if _, err := repo.CreateSpace(ctx, orgID, slug, slug, nil, nil, course, "members", author); err != nil {
			t.Fatalf("create space: %v", err)
		}
	}
	visible := func(acc Access) int {
		t.Helper()
		spaces, err := svc.ListSpaces(ctx, orgID, student, acc)
		if err != nil {
			t.Fatalf("list spaces: %v", err)
		}
		return len(spaces)
	}
	if got := visible(Access{}); got != 1 {
		t.Errorf("not enrolled: %d spaces, want only the open one", got)
	}
	if got := visible(Access{Manage: true}); got != 2 {
		t.Errorf("manager: %d spaces, want 2", got)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2)`, student, courseID); err != nil {
		t.Fatalf("enroll: %v", err)
	}
	if got := visible(Access{}); got != 2 {
		t.Errorf("enrolled: %d spaces, want 2", got)
	}

	open, err := repo.GetSpaceBySlug(ctx, orgID, "open")
	if err != nil {
		t.Fatalf("get space: %v", err)
	}
	root, err := repo.CreatePage(ctx, open.ID, "Root", "root", nil, nil, json.RawMessage(`{}`), "", author)
	if err != nil {
		t.Fatalf("create page: %v", err)
	}
	if _, err := repo.CreatePage(ctx, open.ID, "Child", "child", &root.ID, nil, json.RawMessage(`{}`), "", author); err != nil {
		t.Fatalf("create page: %v", err)
	}
	files, err := svc.GetSpaceOKFBundle(ctx, orgID, student, Access{Manage: true}, "open")
	if err != nil {
		t.Fatalf("bundle: %v", err)
	}
	if len(files) != 4 || files[okfFilename("child")] == "" || files[okfFilename("root")] == "" {
		t.Errorf("bundle has %d files, want both pages, the index and the log", len(files))
	}
}
