package aimodels

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/mindforge/backend/internal/aiusage"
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
	return len(snap.routes) > 0 || len(snap.models[Owner{}]) > 0 || r.store.fallback.LLM.Available()
}

func (r *Router) CountTokens(ctx context.Context, req llm.CompletionRequest) (int, error) {
	t := r.store.route(ctx, req.Feature).primary
	n, err := t.LLM.CountTokens(ctx, req)
	if err != nil && ctx.Err() == nil && !errors.Is(err, llm.ErrTokenCountUnsupported) {
		slog.WarnContext(ctx, "aimodels: count tokens failed, the caller estimates instead", "feature", req.Feature, "model", t.Model, "error", err)
		return 0, llm.ErrTokenCountUnsupported
	}
	return n, err
}

func (r *Router) Complete(ctx context.Context, req llm.CompletionRequest) (llm.CompletionResponse, error) {
	rt := r.store.route(ctx, req.Feature)
	main := rt.primary.LLM
	if rt.primary.owner.UserID == "" {
		main = llm.NewQuotaProvider(main, r.limiter, r.perHour, r.perDay)
	}
	first, cancel := ctx, func() {}
	if rt.backup != nil {
		first, cancel = context.WithTimeout(ctx, primaryTimeout(ctx))
	}
	resp, err := r.call(first, main, *rt.primary, req)
	cancel()
	if err == nil || ctx.Err() != nil || errors.Is(err, llm.ErrQuotaExceeded) || errors.Is(err, llm.ErrBudgetExceeded) {
		return resp, err
	}

	last := err
	if rt.backup != nil {
		slog.WarnContext(ctx, "aimodels: using the backup model", "feature", req.Feature, "model", rt.primary.Model, "backup", rt.backup.Model, "error", err)
		if resp, last = r.call(ctx, rt.backup.LLM, *rt.backup, req); last == nil {
			return resp, nil
		}
		err = joinFailures(err, last)
	}
	if !refused(last) {
		return resp, err
	}
	for _, spare := range r.store.spares(rt) {
		if ctx.Err() != nil {
			break
		}
		slog.WarnContext(ctx, "aimodels: the chosen model was refused, trying another one", "feature", req.Feature, "model", rt.primary.Model, "spare", spare.Model, "error", last)
		if resp, last = r.call(ctx, spare.LLM, *spare, req); last == nil {
			return resp, nil
		}
		err = joinFailures(err, last)
		if !refused(last) {
			break
		}
	}
	return resp, err
}

func refused(err error) bool {
	var apiErr *llm.APIError
	if errors.As(err, &apiErr) {
		return apiErr.StatusCode < http.StatusInternalServerError && !apiErr.Throttled()
	}
	return errors.Is(err, llm.ErrAIDisabled)
}

func joinFailures(earlier, later error) error {
	if refused(earlier) {
		return errors.Join(later, earlier)
	}
	return errors.Join(earlier, later)
}

func failureReason(err error, secret string) string {
	var apiErr *llm.APIError
	switch {
	case errors.As(err, &apiErr):
		if secret == "" {
			return apiErr.Message
		}
		return strings.ReplaceAll(apiErr.Message, secret, "[key]")
	case errors.Is(err, context.DeadlineExceeded):
		return "The model did not answer in time."
	case errors.Is(err, context.Canceled):
		return "The call was cancelled before the model answered."
	}
	return "Could not reach the provider or read its answer."
}

func (r *Router) call(ctx context.Context, inner llm.LLMProvider, t Target, req llm.CompletionRequest) (llm.CompletionResponse, error) {
	resp, err := llm.NewUsageProvider(asConfigured{inner, t}, r.sink, t.Kind, t.Model).Complete(t.billing(ctx), req)
	if err == nil && strings.TrimSpace(resp.Content) == "" {
		return resp, errNoText
	}
	return resp, err
}

type asConfigured struct {
	llm.LLMProvider
	target Target
}

func (c asConfigured) Complete(ctx context.Context, req llm.CompletionRequest) (llm.CompletionResponse, error) {
	resp, err := c.LLMProvider.Complete(ctx, req)
	resp.Model = c.target.Model
	if err != nil {
		aiusage.NoteFailure(ctx, failureReason(err, c.target.secret))
	}
	return resp, err
}

func primaryTimeout(ctx context.Context) time.Duration {
	deadline, ok := ctx.Deadline()
	if !ok {
		return primaryMax
	}
	return min(primaryMax, time.Duration(float64(time.Until(deadline))*primaryShare))
}
