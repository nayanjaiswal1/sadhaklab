package aimodels

import (
	"context"
	"errors"
	"net/http"
	"testing"
	"time"

	"github.com/mindforge/backend/internal/aiuser"
	"github.com/nayanjaiswal1/kit/llm"
)

type noUsage struct{}

func (noUsage) CheckBudget(context.Context, string) error { return nil }

func (noUsage) Record(context.Context, llm.UsageEvent) {}

type fakeLLM struct {
	content string
	err     error
	wait    bool
	calls   int
}

func (f *fakeLLM) Available() bool { return true }

func (f *fakeLLM) CountTokens(context.Context, llm.CompletionRequest) (int, error) { return 0, nil }

func (f *fakeLLM) Complete(ctx context.Context, _ llm.CompletionRequest) (llm.CompletionResponse, error) {
	f.calls++
	if f.wait {
		<-ctx.Done()
		return llm.CompletionResponse{}, ctx.Err()
	}
	return llm.CompletionResponse{Content: f.content}, f.err
}

type fakePerms map[string]bool

func (p fakePerms) HasPermission(_ context.Context, userID, _, code string) (bool, error) {
	return p[userID] && code == OwnKeyPermission, nil
}

func routerWith(routes map[string]route, fallback *fakeLLM) *Router {
	return routerFor(map[Owner]map[string]route{{}: routes}, fallback)
}

func routerFor(routes map[Owner]map[string]route, fallback *fakeLLM) *Router {
	s := &Store{perms: fakePerms{"allowed": true}, fallback: Target{Kind: KindGemini, Model: "server", LLM: fallback}}
	s.snap.Store(&snapshot{routes: routes, at: time.Now()})
	return NewRouter(s, noUsage{}, nil, 0, 0)
}

func TestTaskForMapsFeatures(t *testing.T) {
	for feature, want := range map[string]string{
		"systemdesign.Draw":              "design_board",
		"practice_ai":                    "practice",
		"handlers.handleInterviewReview": "interview",
		"handlers.handleRoadmapGenerate": "study",
		"entries.FixEnglish":             "notes",
		"aidraft.review":                 "authoring",
		"something.New":                  TaskDefault,
		"":                               TaskDefault,
	} {
		if got := taskFor(feature).key; got != want {
			t.Errorf("taskFor(%q) = %q, want %q", feature, got, want)
		}
	}
}

func TestCompletePicksTheTaskThenDefaultThenServerModel(t *testing.T) {
	board, def, server := &fakeLLM{content: "board"}, &fakeLLM{content: "default"}, &fakeLLM{content: "server"}
	routes := map[string]route{
		"design_board": {primary: &Target{LLM: board}},
		TaskDefault:    {primary: &Target{LLM: def}},
	}
	for _, c := range []struct {
		routes        map[string]route
		feature, want string
	}{
		{routes, "systemdesign.Draw", "board"},
		{routes, "labs.generateHint", "default"},
		{nil, "labs.generateHint", "server"},
	} {
		resp, err := routerWith(c.routes, server).Complete(context.Background(), llm.CompletionRequest{Feature: c.feature})
		if err != nil || resp.Content != c.want {
			t.Errorf("%s: got %q, %v; want %q", c.feature, resp.Content, err, c.want)
		}
	}
}

func TestCompletePicksWhoPays(t *testing.T) {
	answer := func(o Owner, name string) map[string]route {
		return map[string]route{TaskDefault: {primary: &Target{LLM: &fakeLLM{content: name}, owner: o}}}
	}
	user, other, org := Owner{UserID: "allowed"}, Owner{UserID: "blocked"}, Owner{OrgID: "org"}
	r := routerFor(map[Owner]map[string]route{
		user: answer(user, "personal"), other: answer(other, "personal"), org: answer(org, "org"), {}: answer(Owner{}, "site"),
	}, &fakeLLM{})
	for name, c := range map[string]struct{ user, org, feature, want string }{
		"own key":                          {"allowed", "org", "labs.generateHint", "personal"},
		"own key without the permission":   {"blocked", "org", "labs.generateHint", "org"},
		"own key never grades assessments": {"allowed", "org", "assessment.evalOverall", "org"},
		"no key of their own":              {"someone", "org", "labs.generateHint", "org"},
		"another org":                      {"someone", "other", "labs.generateHint", "site"},
		"no user or org":                   {"", "", "labs.generateHint", "site"},
	} {
		ctx := aiuser.With(llm.WithOrg(context.Background(), c.org), c.user)
		resp, err := r.Complete(ctx, llm.CompletionRequest{Feature: c.feature})
		if err != nil || resp.Content != c.want {
			t.Errorf("%s: got %q, %v; want %q", name, resp.Content, err, c.want)
		}
	}
}

func TestCompleteUsesTheBackup(t *testing.T) {
	for name, c := range map[string]struct {
		primary *fakeLLM
		backups int
	}{
		"primary answers":        {&fakeLLM{content: "main"}, 0},
		"provider error":         {&fakeLLM{err: errors.New("overloaded")}, 1},
		"no text":                {&fakeLLM{content: " "}, 1},
		"primary too slow":       {&fakeLLM{wait: true}, 1},
		"user is over the limit": {&fakeLLM{err: llm.ErrQuotaExceeded}, 0},
		"org is over its budget": {&fakeLLM{err: llm.ErrBudgetExceeded}, 0},
	} {
		t.Run(name, func(t *testing.T) {
			ctx, cancel := context.WithTimeout(context.Background(), 200*time.Millisecond)
			defer cancel()
			backup := &fakeLLM{content: "backup"}
			r := routerWith(map[string]route{TaskDefault: {primary: &Target{LLM: c.primary}, backup: &Target{LLM: backup}}}, &fakeLLM{})
			resp, err := r.Complete(ctx, llm.CompletionRequest{})
			if backup.calls != c.backups {
				t.Fatalf("backup called %d times, want %d", backup.calls, c.backups)
			}
			if c.backups == 1 && (err != nil || resp.Content != "backup") {
				t.Fatalf("got %q, %v; want the backup's answer", resp.Content, err)
			}
		})
	}
}

func TestCompleteLeavesARefusedModel(t *testing.T) {
	badKey := &llm.APIError{StatusCode: http.StatusBadRequest, Message: "API key not valid. Please pass a valid API key."}
	busy := &llm.APIError{StatusCode: http.StatusTooManyRequests, Message: "slow down"}
	org := Owner{OrgID: "org"}
	saved := func(o Owner, provider, answer string, err error) *Target {
		return &Target{LLM: &fakeLLM{content: answer, err: err}, owner: o, provider: provider}
	}
	for name, c := range map[string]struct {
		routes    map[Owner]map[string]route
		models    map[Owner][]*Target
		server    *fakeLLM
		want      string
		throttled bool
	}{
		"server key refused, a saved site model answers": {
			models: map[Owner][]*Target{{}: {saved(Owner{}, "p", "site", nil)}},
			server: &fakeLLM{err: badKey}, want: "site",
		},
		"server AI switched off, a saved site model answers": {
			models: map[Owner][]*Target{{}: {saved(Owner{}, "p", "site", nil)}},
			server: &fakeLLM{err: llm.ErrAIDisabled}, want: "site",
		},
		"another key is tried before another model of the refused key": {
			routes: map[Owner]map[string]route{{}: {TaskDefault: {primary: saved(Owner{}, "bad", "", badKey)}}},
			models: map[Owner][]*Target{{}: {saved(Owner{}, "bad", "same key", nil), saved(Owner{}, "good", "other key", nil)}},
			server: &fakeLLM{}, want: "other key",
		},
		"main and backup refused": {
			routes: map[Owner]map[string]route{{}: {TaskDefault: {primary: saved(Owner{}, "bad", "", badKey), backup: saved(Owner{}, "bad", "", badKey)}}},
			server: &fakeLLM{content: "server"}, want: "server",
		},
		"an organization's refused key never spends the site's": {
			routes: map[Owner]map[string]route{org: {TaskDefault: {primary: saved(org, "o", "", badKey)}}},
			models: map[Owner][]*Target{{}: {saved(Owner{}, "p", "site", nil)}},
			server: &fakeLLM{content: "server"},
		},
		"a busy model is not a refused one": {
			models: map[Owner][]*Target{{}: {saved(Owner{}, "p", "site", nil)}},
			server: &fakeLLM{err: busy}, throttled: true,
		},
		"a busy spare keeps the job waiting": {
			models: map[Owner][]*Target{{}: {saved(Owner{}, "p", "", busy)}},
			server: &fakeLLM{err: badKey}, throttled: true,
		},
	} {
		t.Run(name, func(t *testing.T) {
			r := routerFor(c.routes, c.server)
			r.store.snap.Load().models = c.models
			resp, err := r.Complete(llm.WithOrg(context.Background(), org.OrgID), llm.CompletionRequest{})
			if c.want != "" {
				if err != nil || resp.Content != c.want {
					t.Fatalf("got %q, %v; want %q", resp.Content, err, c.want)
				}
				return
			}
			var apiErr *llm.APIError
			if !errors.As(err, &apiErr) || apiErr.Throttled() != c.throttled {
				t.Fatalf("got %q, %v; want an API error with throttled = %v", resp.Content, err, c.throttled)
			}
		})
	}
}
