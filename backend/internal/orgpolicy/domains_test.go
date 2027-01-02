package orgpolicy

import (
	"errors"
	"slices"
	"testing"
)

func TestNormalizeDomains(t *testing.T) {
	got, err := NormalizeDomains([]string{" School.EDU ", "@school.edu", "", "mail.company.org"})
	if err != nil || !slices.Equal(got, []string{"school.edu", "mail.company.org"}) {
		t.Fatalf("got %v, %v", got, err)
	}
	for _, bad := range []string{"school", "a b.com", "me@school.edu", "-x.com", "*.school.edu"} {
		if _, err := NormalizeDomains([]string{bad}); !errors.Is(err, ErrInvalidDomains) {
			t.Errorf("%q: want ErrInvalidDomains, got %v", bad, err)
		}
	}
}

func TestDomainsAllows(t *testing.T) {
	d := Domains{"school.edu"}
	for email, want := range map[string]bool{
		"a@school.edu": true, "A@School.Edu": true, "a@evilschool.edu": false,
		"a@school.edu.evil.com": false, "a@mail.school.edu": false, "school.edu": false,
	} {
		if got := d.Allows(email); got != want {
			t.Errorf("Allows(%q) = %v, want %v", email, got, want)
		}
	}
	if !(Domains{}).Allows("a@anything.com") {
		t.Error("an empty list must allow every email")
	}
}
