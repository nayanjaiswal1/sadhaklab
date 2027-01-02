package main

import (
	"os"
	"path/filepath"
	"slices"
	"testing"

	"github.com/mindforge/backend/internal/contentrelease"
)

func TestPublishSlugs_IncludesCoursesAddedAfterTheBackfill(t *testing.T) {
	dir := t.TempDir()
	for _, name := range []string{"zz-new", "aa-new", contentrelease.BackfillOrder[0]} {
		if err := os.Mkdir(filepath.Join(dir, name), 0o755); err != nil {
			t.Fatal(err)
		}
	}
	got, err := publishSlugs(dir)
	if err != nil {
		t.Fatal(err)
	}
	want := append(slices.Clone(contentrelease.BackfillOrder), "aa-new", "zz-new")
	if !slices.Equal(got, want) {
		t.Fatalf("publishSlugs = %v; want %v", got, want)
	}
}
