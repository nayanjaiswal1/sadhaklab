package assessment

import (
	"testing"
	"time"
)

func TestMemberStatus(t *testing.T) {
	now := time.Date(2026, 3, 20, 12, 0, 0, 0, time.UTC)
	ago := func(days int) *time.Time { d := now.AddDate(0, 0, -days); return &d }
	for _, c := range []struct {
		last    *time.Time
		overdue int
		want    string
	}{
		{ago(0), 0, StatusOnTrack},
		{ago(0), 1, StatusNeedsSupport},
		{ago(10), 0, StatusNeedsSupport},
		{ago(15), 0, StatusNotEngaged},
		{nil, 0, StatusNotEngaged},
	} {
		if got := MemberStatus(c.last, c.overdue, now); got != c.want {
			t.Fatalf("MemberStatus(%v, %d) = %s, want %s", c.last, c.overdue, got, c.want)
		}
	}
}
