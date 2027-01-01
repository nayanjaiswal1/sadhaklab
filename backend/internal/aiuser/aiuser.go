package aiuser

import "context"

type key struct{}

func With(ctx context.Context, userID string) context.Context {
	return context.WithValue(ctx, key{}, userID)
}

func From(ctx context.Context) string {
	id, _ := ctx.Value(key{}).(string)
	return id
}
