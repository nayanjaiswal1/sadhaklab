package aiusage

import "context"

const (
	PayerSite = "site"
	PayerOrg  = "org"
	PayerUser = "user"
)

const maxFailureLen = 300

type Billing struct {
	Payer  string
	UserID string
	Price  *Price

	failure *string
}

type billingKey struct{}

func WithBilling(ctx context.Context, b Billing) context.Context {
	b.failure = new(string)
	return context.WithValue(ctx, billingKey{}, b)
}

func billingFrom(ctx context.Context) Billing {
	b, ok := ctx.Value(billingKey{}).(Billing)
	if !ok || b.Payer == "" {
		b.Payer = PayerSite
	}
	return b
}

func NoteFailure(ctx context.Context, reason string) {
	if b, ok := ctx.Value(billingKey{}).(Billing); ok && b.failure != nil {
		*b.failure = reason
	}
}

func (b Billing) failureText() *string {
	if b.failure == nil || *b.failure == "" {
		return nil
	}
	text := []rune(*b.failure)
	out := string(text[:min(len(text), maxFailureLen)])
	return &out
}

func (b Billing) costMicros(site Prices, model string, inputTokens, outputTokens int) int64 {
	if b.Price == nil {
		return site.CostMicros(model, inputTokens, outputTokens)
	}
	return Prices{fallback: *b.Price}.CostMicros(model, inputTokens, outputTokens)
}
