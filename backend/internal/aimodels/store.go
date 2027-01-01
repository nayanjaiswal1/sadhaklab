package aimodels

import (
	"context"
	"fmt"
	"log/slog"
	"sync"
	"sync/atomic"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/mindforge/backend/internal/aiusage"
	"github.com/mindforge/backend/internal/aiuser"
	"github.com/mindforge/backend/internal/tenant"
	"github.com/nayanjaiswal1/kit/llm"
	"github.com/nayanjaiswal1/kit/secrets"
)

const (
	OrgPermission    = "admin.manage_security"
	OwnKeyPermission = "content.own_ai_key"

	KindGemini     = "gemini"
	KindAnthropic  = "anthropic"
	KindOpenRouter = "openrouter"

	openRouterURL = "https://openrouter.ai/api/v1"
	refreshEvery  = 30 * time.Second
	loadTimeout   = 5 * time.Second
)

type Owner struct{ OrgID, UserID string }

func (o Owner) payer() string {
	switch {
	case o.UserID != "":
		return aiusage.PayerUser
	case o.OrgID != "":
		return aiusage.PayerOrg
	}
	return aiusage.PayerSite
}

func (o Owner) args() (org, user *string) {
	if o.UserID != "" {
		return nil, &o.UserID
	}
	if o.OrgID != "" {
		return &o.OrgID, nil
	}
	return nil, nil
}

type Target struct {
	Kind, Model string
	LLM         llm.LLMProvider

	owner Owner
	price *aiusage.Price
}

func (t Target) billing(ctx context.Context) context.Context {
	return aiusage.WithBilling(ctx, aiusage.Billing{Payer: t.owner.payer(), UserID: t.owner.UserID, Price: t.price})
}

type permissions interface {
	HasPermission(ctx context.Context, userID, orgID, code string) (bool, error)
}

func newTarget(o Owner, kind, key, model string, price aiusage.Price) Target {
	t := Target{Kind: kind, Model: model, owner: o, price: &price}
	if kind == KindOpenRouter {
		t.LLM = llm.NewProvider(KindGemini, key, model, openRouterURL)
	} else {
		t.LLM = llm.NewProvider(kind, key, model, "")
	}
	return t
}

type route struct{ primary, backup *Target }

type snapshot struct {
	routes map[Owner]map[string]route
	at     time.Time
}

type Store struct {
	pool     *pgxpool.Pool
	vault    *secrets.Vault
	perms    permissions
	fallback Target

	mu   sync.Mutex
	snap atomic.Pointer[snapshot]
}

func NewStore(pool *pgxpool.Pool, vault *secrets.Vault, perms permissions, fallback Target) *Store {
	s := &Store{pool: pool, vault: vault, perms: perms, fallback: fallback}
	s.snap.Store(&snapshot{})
	return s
}

func (s *Store) current(ctx context.Context) *snapshot {
	snap := s.snap.Load()
	if time.Since(snap.at) < refreshEvery {
		return snap
	}
	if snap.at.IsZero() {
		s.mu.Lock()
	} else if !s.mu.TryLock() {
		return snap
	}
	defer s.mu.Unlock()
	if snap = s.snap.Load(); time.Since(snap.at) < refreshEvery {
		return snap
	}
	next, err := s.load(ctx)
	if err != nil {
		slog.ErrorContext(ctx, "aimodels: refresh failed, keeping the last settings", "error", err)
		return snap
	}
	s.snap.Store(next)
	return next
}

func (s *Store) reload(ctx context.Context) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	next, err := s.load(ctx)
	if err != nil {
		return err
	}
	s.snap.Store(next)
	return nil
}

func (s *Store) load(ctx context.Context) (*snapshot, error) {
	ctx, cancel := context.WithTimeout(tenant.AllOrgs(context.WithoutCancel(ctx)), loadTimeout)
	defer cancel()
	rows, err := s.pool.Query(ctx, `SELECT m.id::text, COALESCE(p.org_id::text, ''), COALESCE(p.user_id::text, ''), p.kind, p.api_key_enc, m.model, m.input_usd_per_mtok, m.output_usd_per_mtok
		FROM ai_models m JOIN ai_providers p ON p.id = m.provider_id`)
	if err != nil {
		return nil, fmt.Errorf("aimodels: load models: %w", err)
	}
	targets := map[string]*Target{}
	var id, kind, model string
	var owner Owner
	var enc []byte
	var price aiusage.Price
	if _, err := pgx.ForEachRow(rows, []any{&id, &owner.OrgID, &owner.UserID, &kind, &enc, &model, &price.Input, &price.Output}, func() error {
		key, err := s.vault.Decrypt(enc)
		if err != nil {
			slog.ErrorContext(ctx, "aimodels: a saved key cannot be read, skipping it", "model_id", id, "error", err)
			return nil
		}
		t := newTarget(owner, kind, string(key), model, price)
		targets[id] = &t
		return nil
	}); err != nil {
		return nil, fmt.Errorf("aimodels: load models: %w", err)
	}

	next := &snapshot{routes: map[Owner]map[string]route{}, at: time.Now()}
	rows, err = s.pool.Query(ctx, `SELECT COALESCE(org_id::text, ''), COALESCE(user_id::text, ''), task, model_id::text, COALESCE(backup_model_id::text, '') FROM ai_task_models`)
	if err != nil {
		return nil, fmt.Errorf("aimodels: load tasks: %w", err)
	}
	var task, primary, backup string
	if _, err := pgx.ForEachRow(rows, []any{&owner.OrgID, &owner.UserID, &task, &primary, &backup}, func() error {
		if targets[primary] != nil {
			if next.routes[owner] == nil {
				next.routes[owner] = map[string]route{}
			}
			next.routes[owner][task] = route{primary: targets[primary], backup: targets[backup]}
		}
		return nil
	}); err != nil {
		return nil, fmt.Errorf("aimodels: load tasks: %w", err)
	}
	return next, nil
}

func (s *Store) route(ctx context.Context, feature string) route {
	snap, t := s.current(ctx), taskFor(feature)
	orgID, userID := llm.OrgFrom(ctx), aiuser.From(ctx)
	if own := snap.routes[Owner{UserID: userID}]; userID != "" && own != nil && !t.siteOrOrgOnly && s.mayUseOwnKey(ctx, userID, orgID) {
		if r, ok := pick(own, t); ok {
			return r
		}
	}
	if orgID != "" {
		if r, ok := pick(snap.routes[Owner{OrgID: orgID}], t); ok {
			return r
		}
	}
	if r, ok := pick(snap.routes[Owner{}], t); ok {
		return r
	}
	return route{primary: &s.fallback}
}

func pick(routes map[string]route, t task) (route, bool) {
	r, ok := routes[t.key]
	if !ok {
		r, ok = routes[TaskDefault]
	}
	return r, ok
}

func (s *Store) mayUseOwnKey(ctx context.Context, userID, orgID string) bool {
	if orgID == "" {
		return false
	}
	ok, err := s.perms.HasPermission(ctx, userID, orgID, OwnKeyPermission)
	if err != nil {
		slog.ErrorContext(ctx, "aimodels: permission check failed, not using the personal key", "error", err)
		return false
	}
	return ok
}
