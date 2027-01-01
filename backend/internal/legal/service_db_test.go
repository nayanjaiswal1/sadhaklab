package legal

import (
	"context"
	"testing"

	"github.com/mindforge/backend/internal/testdb"
)

func TestStatus_IsAnEmptyListOnceEverythingIsAccepted(t *testing.T) {
	pool := testdb.New(t)
	ctx := context.Background()
	var user string
	if err := pool.QueryRow(ctx, `INSERT INTO users (email, name) VALUES ('legal@example.test', 'Legal') RETURNING id`).Scan(&user); err != nil {
		t.Fatalf("seed user: %v", err)
	}
	s := NewService(NewRepo(pool))
	if needed, err := s.Status(ctx, user); err != nil || len(needed) != len(AllDocTypes) {
		t.Fatalf("before accepting: %v, %v; want every document", needed, err)
	}
	for _, doc := range AllDocTypes {
		if _, err := s.Accept(ctx, user, doc, nil); err != nil {
			t.Fatalf("accept %s: %v", doc, err)
		}
	}
	if needed, err := s.Status(ctx, user); err != nil || needed == nil || len(needed) != 0 {
		t.Fatalf("after accepting: %#v, %v; want an empty, non-nil list", needed, err)
	}
}
