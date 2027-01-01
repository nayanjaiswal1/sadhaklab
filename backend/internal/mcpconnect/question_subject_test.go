package mcpconnect

import (
	"testing"

	"github.com/mindforge/backend/internal/knowledge"
)

func TestCheckSubjectRejectsMissingOrSelfNamedSubject(t *testing.T) {
	cases := []struct {
		concept, subject string
		ok               bool
	}{
		{"HTTP 5xx status codes", "DevOps", true},
		{"HTTP 5xx status codes", "", false},
		{"http-5xx-status-codes", "Http-5xx-Status-Codes", false},
		{"HTTP 5xx status codes", "http_5xx_status_codes", false},
		{"Promises", "JavaScript", true},
		{"Promises", "javascript.promise", false},
	}
	for _, c := range cases {
		if err := knowledge.CheckSubject(c.concept, c.subject); (err == nil) != c.ok {
			t.Errorf("checkSubject(%q, %q) = %v, want ok=%v", c.concept, c.subject, err, c.ok)
		}
	}
}
