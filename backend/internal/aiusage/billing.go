package aiusage

import "context"

const (
	PayerSite = "site"
	PayerOrg  = "org"
	PayerUser = "user"
)

type Billing struct {
	Payer  string
	UserID string
	Price  *Price
}

type billingKey struct{}

func WithBilling(ctx context.Context, b Billing) context.Context {
	return context.WithValue(ctx, billingKey{}, b)
}

func billingFrom(ctx context.Context) Billing {
	b, ok := ctx.Value(billingKey{}).(Billing)
	if !ok || b.Payer == "" {
		b.Payer = PayerSite
	}
	return b
}

func (b Billing) costMicros(site Prices, model string, inputTokens, outputTokens int) int64 {
	if b.Price == nil {
		return site.CostMicros(model, inputTokens, outputTokens)
	}
	return Prices{fallback: *b.Price}.CostMicros(model, inputTokens, outputTokens)
}
