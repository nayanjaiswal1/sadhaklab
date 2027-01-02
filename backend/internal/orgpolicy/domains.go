package orgpolicy

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"slices"
	"strings"

	"github.com/jackc/pgx/v5"
)

const MaxAllowedDomains = 100

var (
	ErrEmailDomain    = errors.New("email_domain_not_allowed")
	ErrInvalidDomains = errors.New("invalid_allowed_domains")
)

var domainPattern = regexp.MustCompile(`^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$`)

type Domains []string

func tidyDomain(s string) string {
	return strings.TrimPrefix(strings.ToLower(strings.TrimSpace(s)), "@")
}

func NormalizeDomains(in []string) ([]string, error) {
	out := []string{}
	for _, raw := range in {
		d := tidyDomain(raw)
		if d == "" || slices.Contains(out, d) {
			continue
		}
		if len(d) > 253 || !domainPattern.MatchString(d) {
			return nil, ErrInvalidDomains
		}
		out = append(out, d)
	}
	if len(out) > MaxAllowedDomains {
		return nil, ErrInvalidDomains
	}
	return out, nil
}

func (d Domains) Allows(email string) bool {
	if len(d) == 0 {
		return true
	}
	at := strings.LastIndex(email, "@")
	return at > 0 && slices.Contains(d, tidyDomain(email[at+1:]))
}

func LoadDomains(ctx context.Context, db DB, orgID string) (Domains, error) {
	var stored []string
	err := db.QueryRow(ctx, `SELECT allowed_domains FROM org_auth_config WHERE org_id = $1`, orgID).Scan(&stored)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("orgpolicy: load allowed domains: %w", err)
	}
	for i := range stored {
		stored[i] = tidyDomain(stored[i])
	}
	return stored, nil
}
