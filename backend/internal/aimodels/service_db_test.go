package aimodels

import (
	"context"
	"errors"
	"testing"

	"github.com/mindforge/backend/internal/testdb"
	"github.com/mindforge/backend/internal/testdomain"
	"github.com/nayanjaiswal1/kit/secrets"
)

func TestSettingsLifecycle(t *testing.T) {
	pool := testdb.New(t)
	ctx := context.Background()
	vault, err := secrets.New("0123456789abcdef0123456789abcdef", "")
	if err != nil {
		t.Fatal(err)
	}
	store := NewStore(pool, vault, fakePerms{}, Target{Kind: KindGemini, Model: "server", LLM: &fakeLLM{}})
	svc := NewService(store, noUsage{})

	var actorID, providerID, modelID, backupID string
	if err := pool.QueryRow(ctx, `INSERT INTO users (email, name, platform_role, email_verified) VALUES ($1, 'Owner', 'super_admin', true) RETURNING id::text`,
		"owner@"+testdomain.Domain).Scan(&actorID); err != nil {
		t.Fatal(err)
	}
	enc, err := vault.Encrypt([]byte("test-key-1234"))
	if err != nil {
		t.Fatal(err)
	}
	if err := pool.QueryRow(ctx, `INSERT INTO ai_providers (kind, name, api_key_enc, key_last4) VALUES ('gemini', 'Main', $1, '1234') RETURNING id::text`, enc).Scan(&providerID); err != nil {
		t.Fatal(err)
	}
	const addModel = `INSERT INTO ai_models (provider_id, model, input_usd_per_mtok, output_usd_per_mtok) VALUES ($1, $2, 1, 1) RETURNING id::text`
	if err := pool.QueryRow(ctx, addModel, providerID, "model-a").Scan(&modelID); err != nil {
		t.Fatal(err)
	}
	if err := pool.QueryRow(ctx, addModel, providerID, "model-b").Scan(&backupID); err != nil {
		t.Fatal(err)
	}

	if err := svc.SetTasks(ctx, actorID, Owner{}, []Assignment{{Task: "labs", ModelID: modelID, BackupModelID: &backupID}}); err != nil {
		t.Fatal(err)
	}
	rt := store.route(ctx, "labs.generateHint")
	if rt.primary.Model != "model-a" || rt.backup == nil || rt.backup.Model != "model-b" {
		t.Fatalf("route after assigning = %+v", rt)
	}
	if got := store.route(ctx, "entries.FixEnglish").primary.Model; got != "server" {
		t.Errorf("unassigned task uses %q, want the server model", got)
	}

	if got := store.spares(store.route(ctx, "entries.FixEnglish")); len(got) != 2 || got[0].Model != "model-a" || got[1].Model != "model-b" {
		t.Errorf("spares for the server model = %d, want both saved site models", len(got))
	}

	if err := svc.SetPrices(ctx, actorID, Owner{}, modelID, ModelInput{InputUSD: 2, OutputUSD: 10}); err != nil {
		t.Fatal(err)
	}
	if got := store.route(ctx, "labs.generateHint").primary.price; got.Input != 2 || got.Output != 10 {
		t.Errorf("price after the change = %+v, want 2 and 10", got)
	}

	if _, err := pool.Exec(ctx, `INSERT INTO ai_usage_daily (day, model, feature, calls, cost_micros, payer) VALUES
		((now() AT TIME ZONE 'UTC')::date, 'model-a', 'labs.generateHint', 2, 30, 'site'),
		((now() AT TIME ZONE 'UTC')::date, 'model-a', 'labauthor.TicketDraft', 1, 12, 'site'),
		((now() AT TIME ZONE 'UTC')::date, 'model-a', 'labauthor.TicketDraft', 9, 99, 'org')`); err != nil {
		t.Fatal(err)
	}
	settings, err := svc.Settings(ctx, Owner{})
	if err != nil {
		t.Fatal(err)
	}
	for _, task := range settings.Tasks {
		if task.Key == "labs" && (task.Calls != 3 || task.CostMicros != 42 || task.ModelID == nil || *task.ModelID != modelID) {
			t.Errorf("labs task = %+v", task)
		}
	}

	var orgID string
	if err := pool.QueryRow(ctx, `INSERT INTO organizations (slug, name) VALUES ('own-key', 'Own Key') RETURNING id::text`).Scan(&orgID); err != nil {
		t.Fatal(err)
	}
	for _, other := range []Owner{{OrgID: orgID}, {UserID: actorID}} {
		seen, err := svc.Settings(ctx, other)
		if err != nil || len(seen.Providers) != 0 || seen.Fallback != nil {
			t.Errorf("%+v sees the site's settings: %+v, %v", other, seen, err)
		}
		if _, err := svc.TestModel(ctx, other, modelID); !errors.Is(err, ErrNotFound) {
			t.Errorf("%+v tested the site's model: %v", other, err)
		}
		if err := svc.SetPrices(ctx, actorID, other, modelID, ModelInput{}); !errors.Is(err, ErrNotFound) {
			t.Errorf("%+v priced the site's model: %v", other, err)
		}
		var fields FieldError
		if err := svc.SetTasks(ctx, actorID, other, []Assignment{{Task: "labs", ModelID: modelID}}); !errors.As(err, &fields) {
			t.Errorf("%+v used the site's model for a task: %v", other, err)
		}
	}

	for name, err := range map[string]error{
		"main model":   svc.DeleteModel(ctx, actorID, Owner{}, modelID),
		"backup model": svc.DeleteModel(ctx, actorID, Owner{}, backupID),
		"provider":     svc.DeleteProvider(ctx, actorID, Owner{}, providerID),
	} {
		if !errors.Is(err, ErrInUse) {
			t.Errorf("deleting the %s in use: %v, want ErrInUse", name, err)
		}
	}
	if err := svc.SetTasks(ctx, actorID, Owner{}, nil); err != nil {
		t.Fatal(err)
	}
	if err := svc.DeleteProvider(ctx, actorID, Owner{}, providerID); err != nil {
		t.Fatal(err)
	}
	if got := store.route(ctx, "labs.generateHint").primary.Model; got != "server" {
		t.Errorf("after removing the provider: %q, want the server model", got)
	}

	var audited int
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM platform_audit_logs WHERE target_type = 'ai_model'`).Scan(&audited); err != nil || audited != 4 {
		t.Errorf("audit rows = %d, %v; want 4", audited, err)
	}
}
