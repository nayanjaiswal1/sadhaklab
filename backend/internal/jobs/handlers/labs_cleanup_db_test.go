package handlers

import (
	"testing"

	"github.com/google/uuid"

	"github.com/mindforge/backend/internal/labs"
	"github.com/mindforge/backend/internal/testdb"
)

func TestSandboxRowsKeepsUnknownNames(t *testing.T) {
	gone, odd := uuid.NewString(), "not-a-uuid-but-exactly-36-characters"
	got, err := sandboxRows(t.Context(), testdb.New(t), []labs.ContainerInfo{
		{Name: "mindforge-warm-" + gone}, {Name: "mindforge-warm-" + odd}, {Name: "mindforge-warm-x"},
	}, "mindforge-warm-", `SELECT id::text FROM lab_warm_containers WHERE id = ANY($1::uuid[])`)
	if err != nil {
		t.Fatal(err)
	}
	if got[gone] || !got[odd] {
		t.Errorf("got %v: a sandbox without a row must be removable, one with an unreadable id must not", got)
	}
}
