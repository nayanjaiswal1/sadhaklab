package aimodels

import (
	"context"
	"errors"
	"log/slog"
	"strings"
	"time"

	"github.com/nayanjaiswal1/kit/llm"
)

const (
	primaryMax   = 40 * time.Second
	primaryShare = 0.6
)

var errNoText = errors.New("aimodels: the model answered without any text")

type Router struct {
	store           *Store
	sink            llm.UsageSink
	limiter         llm.Allower
	perHour, perDay int
}

var _ llm.LLMProvider = (*Router)(nil)

func NewRouter(store *Store, sink llm.UsageSink, limiter llm.Allower, perHour, perDay int) *Router {
	return &Router{store: store, sink: sink, limiter: limiter, perHour: perHour, perDay: perDay}
}

func (r *Router) Available() bool {
	snap := r.store.current(context.Background())
	return len(snap.routes) > 0 || r.store.fallback.LLM.Available()
}

func (r *Router) CountTokens(ctx context.Context, req llm.CompletionRequest) (int, error) {
	return r.store.route(ctx, req.Feature).primary.LLM.CountTokens(ctx, req)
}

func (r *Router) Complete(ctx context.Context, req llm.CompletionRequest) (llm.CompletionResponse, error) {
	rt := r.store.route(ctx, req.Feature)
	main := rt.primary.LLM
	if rt.primary.owner.UserID == "" {
		main = llm.NewQuotaProvider(main, r.limiter, r.perHour, r.perDay)
	}
	if rt.backup == nil {
		return r.call(ctx, main, *rt.primary, req)
	}

	first, cancel := context.WithTimeout(ctx, primaryTimeout(ctx))
	resp, err := r.call(first, main, *rt.primary, req)
	cancel()
	if err == nil || ctx.Err() != nil || errors.Is(err, llm.ErrQuotaExceeded) || errors.Is(err, llm.ErrBudgetExceeded) {
		return resp, err
	}
	slog.WarnContext(ctx, "aimodels: using the backup model", "feature", req.Feature, "model", rt.primary.Model, "backup", rt.backup.Model, "error", err)
	resp, backupErr := r.call(ctx, rt.backup.LLM, *rt.backup, req)
	if backupErr != nil {
		return resp, errors.Join(err, backupErr)
	}
	return resp, nil
}

func (r *Router) call(ctx context.Context, inner llm.LLMProvider, t Target, req llm.CompletionRequest) (llm.CompletionResponse, error) {
	resp, err := llm.NewUsageProvider(asConfigured{inner, t.Model}, r.sink, t.Kind, t.Model).Complete(t.billing(ctx), req)
	if err == nil && strings.TrimSpace(resp.Content) == "" {
		return resp, errNoText
	}
	return resp, err
}

type asConfigured struct {
	llm.LLMProvider
	model string
}

func (c asConfigured) Complete(ctx context.Context, req llm.CompletionRequest) (llm.CompletionResponse, error) {
	resp, err := c.LLMProvider.Complete(ctx, req)
	resp.Model = c.model
	return resp, err
}

func primaryTimeout(ctx context.Context) time.Duration {
	deadline, ok := ctx.Deadline()
	if !ok {
		return primaryMax
	}
	return min(primaryMax, time.Duration(float64(time.Until(deadline))*primaryShare))
}
