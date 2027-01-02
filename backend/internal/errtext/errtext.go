package errtext

import (
	"context"
	"errors"
	"log/slog"
	"net"
	"net/http"
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/nayanjaiswal1/kit/httputil"
)

const Internal = "Internal error"

func isInternal(err error) bool {
	var pgErr *pgconn.PgError
	var netErr net.Error
	return errors.As(err, &pgErr) || errors.As(err, &netErr) ||
		errors.Is(err, pgx.ErrNoRows) || errors.Is(err, context.DeadlineExceeded) || errors.Is(err, context.Canceled)
}

func Client(err error) string {
	if isInternal(err) {
		return Internal
	}
	msg := stripPackages(err.Error())
	if msg == "not found" {
		return "not_found: nothing matches the id or slug you sent."
	}
	return msg
}

func stripPackages(msg string) string {
	for {
		next := pkgPrefix.ReplaceAllStringFunc(msg, func(m string) string {
			sub := pkgPrefix.FindStringSubmatch(m)
			if !internalPrefixes[sub[2]] {
				return m
			}
			return sub[1]
		})
		if next == msg {
			return msg
		}
		msg = next
	}
}

var categories = map[string]string{
	"forbidden":                     "You don't have access to do this.",
	"conflict":                      "This conflicts with a recent change. Reload and try again.",
	"precondition failed":           "This can't be done yet.",
	"invalid state for this action": "This can't be done right now.",
}

func Message(err, sentinel error) string {
	label := sentinel.Error()
	text := err.Error()
	i := strings.LastIndex(text, label+": ")
	if i < 0 {
		i = strings.LastIndex(text, label)
	}
	rest := ""
	if i >= 0 {
		rest = text[i+len(label):]
	}
	label = stripPackages(label)
	plain, isCategory := categories[label]
	if !isCategory && strings.HasPrefix(label, "invalid") {
		plain, isCategory = "Check what you entered and try again.", true
	}
	if !isCategory {
		return sentence(label + rest)
	}
	detail := stripPackages(strings.TrimPrefix(rest, ": "))
	if detail == "" {
		return plain
	}
	return sentence(detail)
}

func Sentence(err error) string {
	if isInternal(err) {
		slog.Error("errtext: internal cause in a client error", "error", err)
		return Internal + "."
	}
	return sentence(stripPackages(err.Error()))
}

func sentence(s string) string {
	s = strings.TrimSpace(s)
	if first, _, _ := strings.Cut(s, " "); !strings.Contains(first, "_") {
		r, n := utf8.DecodeRuneInString(s)
		s = string(unicode.ToUpper(r)) + s[n:]
	}
	if !strings.HasSuffix(s, ".") && !strings.HasSuffix(s, "!") && !strings.HasSuffix(s, "?") {
		s += "."
	}
	return s
}

func DomainErrorWriter(specs map[error]httputil.ErrSpec, fallback string, hooks ...httputil.ErrHook) func(http.ResponseWriter, error) {
	return func(w http.ResponseWriter, err error) {
		WriteDomainError(w, err, specs, fallback, hooks...)
	}
}

func WriteDomainError(w http.ResponseWriter, err error, specs map[error]httputil.ErrSpec, fallback string, hooks ...httputil.ErrHook) {
	for _, hook := range hooks {
		if hook(w, err) {
			return
		}
	}
	for sentinel, spec := range specs {
		if !errors.Is(err, sentinel) {
			continue
		}
		if spec.Message == "" && spec.Fields == nil {
			if isInternal(err) {
				slog.Error("errtext: internal cause in a client error", "error", err)
				spec.Message = fallback
			} else {
				spec.Message = Message(err, sentinel)
			}
		}
		httputil.WriteDomainError(w, err, map[error]httputil.ErrSpec{sentinel: spec}, fallback)
		return
	}
	httputil.WriteDomainError(w, err, nil, fallback)
}

var pkgPrefix = regexp.MustCompile(`(^|: )([a-z][a-zA-Z0-9]*)(?:\.[a-zA-Z0-9]+)?: `)

var internalPrefixes = map[string]bool{
	"accounttier":      true,
	"admin":            true,
	"ai":               true,
	"aiuser":           true,
	"assessment":       true,
	"assignments":      true,
	"auth":             true,
	"authevents":       true,
	"authz":            true,
	"backuprun":        true,
	"billing":          true,
	"calendar":         true,
	"canonical":        true,
	"captures":         true,
	"codefile":         true,
	"codesim":          true,
	"config":           true,
	"contentrelease":   true,
	"coupons":          true,
	"courses":          true,
	"embedcache":       true,
	"ending":           true,
	"entitlements":     true,
	"entries":          true,
	"errtext":          true,
	"features":         true,
	"feedback":         true,
	"generator":        true,
	"geo":              true,
	"gitlab":           true,
	"groups":           true,
	"habit":            true,
	"impersonation":    true,
	"interviewprep":    true,
	"invalid":          true,
	"jobs":             true,
	"knowledge":        true,
	"labauthor":        true,
	"labblock":         true,
	"labbuild":         true,
	"labkinds":         true,
	"legal":            true,
	"mcpconnect":       true,
	"mentoring":        true,
	"metrics":          true,
	"middleware":       true,
	"mistakes":         true,
	"moderation":       true,
	"notifications":    true,
	"objective":        true,
	"orgpolicy":        true,
	"orgstorage":       true,
	"paths":            true,
	"payments":         true,
	"platformaudit":    true,
	"platformsettings": true,
	"ppp":              true,
	"practice":         true,
	"presence":         true,
	"pricing":          true,
	"privacy":          true,
	"profile":          true,
	"qbank":            true,
	"rewards":          true,
	"servable":         true,
	"session":          true,
	"sessions":         true,
	"srs":              true,
	"subscriptions":    true,
	"sysrole":          true,
	"tasks":            true,
	"tenant":           true,
	"tickets":          true,
	"timeline":         true,
	"topics":           true,
	"usertz":           true,
	"validate":         true,
	"whatsnew":         true,
	"wiki":             true,
	"workspace":        true,
}
