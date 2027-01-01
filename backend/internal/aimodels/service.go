package aimodels

import (
	"context"
	"errors"
	"fmt"
	"math"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/mindforge/backend/internal/aiusage"
	"github.com/mindforge/backend/internal/platformaudit"
	"github.com/nayanjaiswal1/kit/llm"
)

const (
	usageDays      = 30
	maxPrice       = 10_000
	maxNameLen     = 60
	maxModelLen    = 120
	minKeyLen      = 16
	maxKeyLen      = 400
	probeTimeout   = 30 * time.Second
	probeMaxTokens = 1024
	probeFeature   = "platform.modelTest"

	maxProviders      = 10
	maxModels         = 20
	pgUniqueViolation = "23505"
)

var (
	ErrNotFound = errors.New("aimodels: not found")
	ErrInUse    = errors.New("aimodels: in use by a task")
)

type FieldError map[string]string

func (FieldError) Error() string { return "aimodels: invalid input" }

type Model struct {
	ID         string  `json:"id"`
	ProviderID string  `json:"-"`
	Model      string  `json:"model"`
	InputUSD   float64 `json:"input_usd_per_mtok"`
	OutputUSD  float64 `json:"output_usd_per_mtok"`
}

type Provider struct {
	ID       string  `json:"id"`
	Kind     string  `json:"kind"`
	Name     string  `json:"name"`
	KeyLast4 string  `json:"key_last4"`
	Models   []Model `json:"models"`
}

type Task struct {
	Key           string  `json:"key"`
	Label         string  `json:"label"`
	Hint          string  `json:"hint"`
	ModelID       *string `json:"model_id"`
	BackupModelID *string `json:"backup_model_id"`
	Calls         int64   `json:"calls"`
	Failures      int64   `json:"failures"`
	CostMicros    int64   `json:"cost_micros"`
}

type Assignment struct {
	Task          string  `json:"task"`
	ModelID       string  `json:"model_id"`
	BackupModelID *string `json:"backup_model_id"`
}

type Fallback struct {
	Model     string `json:"model"`
	Available bool   `json:"available"`
}

type Settings struct {
	Providers []Provider `json:"providers"`
	Tasks     []Task     `json:"tasks"`
	Fallback  *Fallback  `json:"fallback"`
	UsageDays int        `json:"usage_days"`
}

type ModelInput struct {
	Model     string  `json:"model"`
	InputUSD  float64 `json:"input_usd_per_mtok"`
	OutputUSD float64 `json:"output_usd_per_mtok"`
}

type ProviderInput struct {
	Kind   string `json:"kind"`
	Name   string `json:"name"`
	APIKey string `json:"api_key"`
	ModelInput
}

type Probe struct {
	OK        bool   `json:"ok"`
	Message   string `json:"message"`
	LatencyMS int64  `json:"latency_ms"`
	rejected  bool
}

type Service struct {
	store *Store
	sink  llm.UsageSink
}

func NewService(store *Store, sink llm.UsageSink) *Service { return &Service{store: store, sink: sink} }

func checkPrices(f FieldError, in ModelInput) {
	for field, v := range map[string]float64{"input_usd_per_mtok": in.InputUSD, "output_usd_per_mtok": in.OutputUSD} {
		if math.IsNaN(v) || v < 0 || v > maxPrice {
			f[field] = "Enter a price from 0 to 10,000."
		}
	}
}

func checkModel(f FieldError, in *ModelInput) {
	in.Model = strings.TrimSpace(in.Model)
	if in.Model == "" || len(in.Model) > maxModelLen || strings.ContainsAny(in.Model, " \t\r\n") {
		f["model"] = "Enter the model's id, for example gemini-3.5-flash-lite."
	}
	checkPrices(f, *in)
}

func checkName(f FieldError, name *string) {
	*name = strings.TrimSpace(*name)
	if n := len([]rune(*name)); n == 0 || n > maxNameLen {
		f["name"] = "Enter a name of up to 60 characters."
	}
}

func checkKey(f FieldError, key *string) {
	*key = strings.TrimSpace(*key)
	if len(*key) < minKeyLen || len(*key) > maxKeyLen || strings.ContainsAny(*key, " \t\r\n") {
		f["api_key"] = "Paste the whole API key."
	}
}

func (f FieldError) orNil() error {
	if len(f) == 0 {
		return nil
	}
	return f
}

func (s *Service) probe(ctx context.Context, o Owner, kind, key string, in ModelInput) Probe {
	ctx, cancel := context.WithTimeout(ctx, probeTimeout)
	defer cancel()
	t := newTarget(o, kind, key, in.Model, aiusage.Price{Input: in.InputUSD, Output: in.OutputUSD})
	start := time.Now()
	resp, err := llm.NewUsageProvider(asConfigured{t.LLM, t.Model}, s.sink, t.Kind, t.Model).Complete(t.billing(ctx), llm.CompletionRequest{
		SystemPrompt: "You are a connection test.", UserPrompt: "Reply with the word OK.", MaxTokens: probeMaxTokens, Feature: probeFeature,
	})
	p := Probe{LatencyMS: time.Since(start).Milliseconds()}
	var apiErr *llm.APIError
	switch {
	case errors.As(err, &apiErr):
		p.rejected = apiErr.StatusCode < http.StatusInternalServerError && !apiErr.Throttled()
		p.Message = strings.ReplaceAll(apiErr.Message, key, "[key]")
	case errors.Is(err, context.DeadlineExceeded):
		p.Message = "The model did not answer within 30 seconds."
	case err != nil:
		p.Message = "Could not reach the provider."
	case strings.TrimSpace(resp.Content) == "":
		p.rejected = true
		p.Message = "The model answered without any text, so it can't be used here."
	default:
		p.OK, p.Message = true, "The model answered."
	}
	return p
}

func uniqueOr(err error, field, message string) error {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == pgUniqueViolation {
		return FieldError{field: message}
	}
	return err
}

type change struct {
	action, targetID string
	before, after    any
}

func (s *Service) change(ctx context.Context, actorID string, o Owner, c change, fn func(pgx.Tx, *change) error) error {
	if err := pgx.BeginFunc(ctx, s.store.pool, func(tx pgx.Tx) error {
		if err := fn(tx, &c); err != nil {
			return err
		}
		switch o.payer() {
		case aiusage.PayerSite:
			return platformaudit.Record(ctx, tx, platformaudit.Entry{ActorID: actorID, Action: c.action, TargetType: platformaudit.TargetAIModel,
				TargetID: c.targetID, Before: c.before, After: c.after})
		case aiusage.PayerOrg:
			if _, err := tx.Exec(ctx, `INSERT INTO audit_logs (org_id, actor_user_id, action, target_type, target_id, before_state, after_state)
				VALUES ($1, $2, $3, 'ai_model', NULLIF($4, '')::uuid, $5, $6)`, o.OrgID, actorID, c.action, c.targetID, c.before, c.after); err != nil {
				return fmt.Errorf("aimodels: write audit: %w", err)
			}
		}
		return nil
	}); err != nil {
		return err
	}
	return s.store.reload(ctx)
}

const ownedBy = `p.org_id IS NOT DISTINCT FROM $2::uuid AND p.user_id IS NOT DISTINCT FROM $3::uuid`

func underLimit(ctx context.Context, tx pgx.Tx, query string, limit int, field, message string, args ...any) error {
	var n int
	if err := tx.QueryRow(ctx, query, args...).Scan(&n); err != nil {
		return fmt.Errorf("aimodels: count: %w", err)
	}
	if n >= limit {
		return FieldError{field: message}
	}
	return nil
}

func (s *Service) CreateProvider(ctx context.Context, actorID string, o Owner, in ProviderInput) (Probe, error) {
	f := FieldError{}
	if in.Kind != KindGemini && in.Kind != KindAnthropic && in.Kind != KindOpenRouter {
		f["kind"] = "Choose a provider."
	}
	checkName(f, &in.Name)
	checkKey(f, &in.APIKey)
	checkModel(f, &in.ModelInput)
	if err := f.orNil(); err != nil {
		return Probe{}, err
	}
	p := s.probe(ctx, o, in.Kind, in.APIKey, in.ModelInput)
	if p.rejected {
		return p, FieldError{"api_key": "The test call was refused: " + p.Message}
	}
	enc, err := s.store.vault.Encrypt([]byte(in.APIKey))
	if err != nil {
		return p, fmt.Errorf("aimodels: encrypt key: %w", err)
	}
	last4 := in.APIKey[len(in.APIKey)-4:]
	org, user := o.args()
	return p, s.change(ctx, actorID, o, change{action: "ai_provider.added"}, func(tx pgx.Tx, c *change) error {
		if err := underLimit(ctx, tx, `SELECT count(*) FROM ai_providers p WHERE p.org_id IS NOT DISTINCT FROM $1::uuid AND p.user_id IS NOT DISTINCT FROM $2::uuid`,
			maxProviders, "name", "You can add up to 10 providers. Remove one first.", org, user); err != nil {
			return err
		}
		if err := tx.QueryRow(ctx, `INSERT INTO ai_providers (org_id, user_id, kind, name, api_key_enc, key_last4) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id::text`,
			org, user, in.Kind, in.Name, enc, last4).Scan(&c.targetID); err != nil {
			return uniqueOr(fmt.Errorf("aimodels: add provider: %w", err), "name", "That name is already used.")
		}
		var modelID string
		if err := tx.QueryRow(ctx, `INSERT INTO ai_models (provider_id, model, input_usd_per_mtok, output_usd_per_mtok) VALUES ($1, $2, $3, $4) RETURNING id::text`,
			c.targetID, in.Model, in.InputUSD, in.OutputUSD).Scan(&modelID); err != nil {
			return fmt.Errorf("aimodels: add first model: %w", err)
		}
		if o != (Owner{}) {
			if _, err := tx.Exec(ctx, `INSERT INTO ai_task_models (org_id, user_id, task, model_id)
				SELECT $1::uuid, $2::uuid, $3::text, $4::uuid WHERE NOT EXISTS (SELECT 1 FROM ai_task_models p WHERE p.org_id IS NOT DISTINCT FROM $1::uuid AND p.user_id IS NOT DISTINCT FROM $2::uuid)`,
				org, user, TaskDefault, modelID); err != nil {
				return fmt.Errorf("aimodels: use the first key: %w", err)
			}
		}
		c.after = map[string]string{"kind": in.Kind, "name": in.Name, "key_last4": last4, "model": in.Model}
		return nil
	})
}

func (s *Service) ReplaceKey(ctx context.Context, actorID string, o Owner, providerID, key string) (Probe, error) {
	f := FieldError{}
	checkKey(f, &key)
	if err := f.orNil(); err != nil {
		return Probe{}, err
	}
	org, user := o.args()
	var kind, before string
	var in ModelInput
	err := s.store.pool.QueryRow(ctx, `SELECT p.kind, p.key_last4, COALESCE(m.model, ''), COALESCE(m.input_usd_per_mtok, 0), COALESCE(m.output_usd_per_mtok, 0)
		FROM ai_providers p LEFT JOIN ai_models m ON m.provider_id = p.id WHERE p.id = $1 AND `+ownedBy+` ORDER BY m.created_at LIMIT 1`, providerID, org, user).
		Scan(&kind, &before, &in.Model, &in.InputUSD, &in.OutputUSD)
	if errors.Is(err, pgx.ErrNoRows) {
		return Probe{}, ErrNotFound
	}
	if err != nil {
		return Probe{}, fmt.Errorf("aimodels: load provider: %w", err)
	}
	p := Probe{Message: "This provider has no model to test with yet."}
	if in.Model != "" {
		if p = s.probe(ctx, o, kind, key, in); p.rejected {
			return p, FieldError{"api_key": "The test call was refused: " + p.Message}
		}
	}
	enc, err := s.store.vault.Encrypt([]byte(key))
	if err != nil {
		return p, fmt.Errorf("aimodels: encrypt key: %w", err)
	}
	last4 := key[len(key)-4:]
	return p, s.change(ctx, actorID, o, change{action: "ai_provider.key_replaced", targetID: providerID,
		before: map[string]string{"key_last4": before}, after: map[string]string{"key_last4": last4}}, func(tx pgx.Tx, _ *change) error {
		return mustChange(tx.Exec(ctx, `UPDATE ai_providers SET api_key_enc = $2, key_last4 = $3, updated_at = now() WHERE id = $1`, providerID, enc, last4))
	})
}

func mustChange(tag pgconn.CommandTag, err error) error {
	if err != nil {
		return fmt.Errorf("aimodels: write: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *Service) DeleteProvider(ctx context.Context, actorID string, o Owner, providerID string) error {
	org, user := o.args()
	return s.change(ctx, actorID, o, change{action: "ai_provider.removed", targetID: providerID}, func(tx pgx.Tx, _ *change) error {
		if err := notInUse(ctx, tx, `m.provider_id = $1`, providerID); err != nil {
			return err
		}
		return mustChange(tx.Exec(ctx, `DELETE FROM ai_providers p WHERE p.id = $1 AND `+ownedBy, providerID, org, user))
	})
}

func notInUse(ctx context.Context, tx pgx.Tx, where, id string) error {
	var used bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM ai_task_models t JOIN ai_models m ON m.id IN (t.model_id, t.backup_model_id) WHERE `+where+`)`, id).Scan(&used); err != nil {
		return fmt.Errorf("aimodels: check use: %w", err)
	}
	if used {
		return ErrInUse
	}
	return nil
}

func (s *Service) providerKey(ctx context.Context, o Owner, where, id string) (kind, key string, in ModelInput, err error) {
	var enc []byte
	org, user := o.args()
	err = s.store.pool.QueryRow(ctx, `SELECT p.kind, p.api_key_enc, COALESCE(m.model, ''), COALESCE(m.input_usd_per_mtok, 0), COALESCE(m.output_usd_per_mtok, 0)
		FROM ai_providers p LEFT JOIN ai_models m ON m.provider_id = p.id WHERE `+where+` AND `+ownedBy+` LIMIT 1`, id, org, user).
		Scan(&kind, &enc, &in.Model, &in.InputUSD, &in.OutputUSD)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", "", in, ErrNotFound
	}
	if err != nil {
		return "", "", in, fmt.Errorf("aimodels: load key: %w", err)
	}
	plain, err := s.store.vault.Decrypt(enc)
	if err != nil {
		return "", "", in, fmt.Errorf("aimodels: decrypt key: %w", err)
	}
	return kind, string(plain), in, nil
}

func (s *Service) AddModel(ctx context.Context, actorID string, o Owner, providerID string, in ModelInput) (Probe, error) {
	f := FieldError{}
	checkModel(f, &in)
	if err := f.orNil(); err != nil {
		return Probe{}, err
	}
	kind, key, _, err := s.providerKey(ctx, o, `p.id = $1`, providerID)
	if err != nil {
		return Probe{}, err
	}
	p := s.probe(ctx, o, kind, key, in)
	if p.rejected {
		return p, FieldError{"model": "The test call was refused: " + p.Message}
	}
	return p, s.change(ctx, actorID, o, change{action: "ai_model.added", after: in}, func(tx pgx.Tx, c *change) error {
		if err := underLimit(ctx, tx, `SELECT count(*) FROM ai_models WHERE provider_id = $1`, maxModels, "model", "A provider can have up to 20 models. Remove one first.", providerID); err != nil {
			return err
		}
		if err := tx.QueryRow(ctx, `INSERT INTO ai_models (provider_id, model, input_usd_per_mtok, output_usd_per_mtok) VALUES ($1, $2, $3, $4) RETURNING id::text`,
			providerID, in.Model, in.InputUSD, in.OutputUSD).Scan(&c.targetID); err != nil {
			return uniqueOr(fmt.Errorf("aimodels: add model: %w", err), "model", "That model is already added.")
		}
		return nil
	})
}

func (s *Service) SetPrices(ctx context.Context, actorID string, o Owner, modelID string, in ModelInput) error {
	f := FieldError{}
	checkPrices(f, in)
	if err := f.orNil(); err != nil {
		return err
	}
	org, user := o.args()
	return s.change(ctx, actorID, o, change{action: "ai_model.priced", targetID: modelID}, func(tx pgx.Tx, c *change) error {
		var before ModelInput
		err := tx.QueryRow(ctx, `SELECT m.model, m.input_usd_per_mtok, m.output_usd_per_mtok
			FROM ai_models m JOIN ai_providers p ON p.id = m.provider_id WHERE m.id = $1 AND `+ownedBy+` FOR UPDATE OF m`, modelID, org, user).
			Scan(&before.Model, &before.InputUSD, &before.OutputUSD)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		if err != nil {
			return fmt.Errorf("aimodels: load model: %w", err)
		}
		in.Model = before.Model
		c.before, c.after = before, in
		return mustChange(tx.Exec(ctx, `UPDATE ai_models SET input_usd_per_mtok = $2, output_usd_per_mtok = $3 WHERE id = $1`, modelID, in.InputUSD, in.OutputUSD))
	})
}

func (s *Service) DeleteModel(ctx context.Context, actorID string, o Owner, modelID string) error {
	org, user := o.args()
	return s.change(ctx, actorID, o, change{action: "ai_model.removed", targetID: modelID}, func(tx pgx.Tx, _ *change) error {
		if err := notInUse(ctx, tx, `m.id = $1`, modelID); err != nil {
			return err
		}
		return mustChange(tx.Exec(ctx, `DELETE FROM ai_models m USING ai_providers p WHERE p.id = m.provider_id AND m.id = $1 AND `+ownedBy, modelID, org, user))
	})
}

func (s *Service) TestModel(ctx context.Context, o Owner, modelID string) (Probe, error) {
	kind, key, in, err := s.providerKey(ctx, o, `m.id = $1`, modelID)
	if err != nil {
		return Probe{}, err
	}
	return s.probe(ctx, o, kind, key, in), nil
}

func (s *Service) SetTasks(ctx context.Context, actorID string, o Owner, in []Assignment) error {
	f, seen := FieldError{}, map[string]bool{}
	for _, a := range in {
		switch {
		case !knownTask(o, a.Task) || seen[a.Task]:
			f[a.Task] = "Unknown or repeated task."
		case uuid.Validate(a.ModelID) != nil || (a.BackupModelID != nil && uuid.Validate(*a.BackupModelID) != nil):
			f[a.Task] = "Choose a model from the list."
		case a.BackupModelID != nil && *a.BackupModelID == a.ModelID:
			f[a.Task] = "Choose a backup that differs from the main model."
		}
		seen[a.Task] = true
	}
	if err := f.orNil(); err != nil {
		return err
	}
	org, user := o.args()
	return s.change(ctx, actorID, o, change{action: "ai_tasks.assigned", after: in}, func(tx pgx.Tx, _ *change) error {
		if _, err := tx.Exec(ctx, `DELETE FROM ai_task_models WHERE org_id IS NOT DISTINCT FROM $1::uuid AND user_id IS NOT DISTINCT FROM $2::uuid`, org, user); err != nil {
			return fmt.Errorf("aimodels: clear tasks: %w", err)
		}
		batch := &pgx.Batch{}
		for _, a := range in {
			batch.Queue(`INSERT INTO ai_task_models (task, org_id, user_id, model_id, backup_model_id)
				SELECT $1::text, $2::uuid, $3::uuid, m.id, $5::uuid FROM ai_models m JOIN ai_providers p ON p.id = m.provider_id
				 WHERE m.id = $4 AND `+ownedBy+`
				   AND ($5::uuid IS NULL OR EXISTS (SELECT 1 FROM ai_models m JOIN ai_providers p ON p.id = m.provider_id WHERE m.id = $5::uuid AND `+ownedBy+`))`,
				a.Task, org, user, a.ModelID, a.BackupModelID).Exec(func(tag pgconn.CommandTag) error {
				if tag.RowsAffected() == 0 {
					return FieldError{a.Task: "That model was removed. Choose another one."}
				}
				return nil
			})
		}
		if err := tx.SendBatch(ctx, batch).Close(); err != nil {
			return fmt.Errorf("aimodels: assign tasks: %w", err)
		}
		return nil
	})
}

func (s *Service) Settings(ctx context.Context, o Owner) (Settings, error) {
	out := Settings{Providers: []Provider{}, Tasks: []Task{}, UsageDays: usageDays}
	if fb := s.store.fallback; o == (Owner{}) {
		out.Fallback = &Fallback{Model: fb.Model, Available: fb.LLM.Available()}
	}
	org, user := o.args()
	pool := s.store.pool

	rows, err := pool.Query(ctx, `SELECT id::text, kind, name, key_last4 FROM ai_providers p
		WHERE p.org_id IS NOT DISTINCT FROM $1::uuid AND p.user_id IS NOT DISTINCT FROM $2::uuid ORDER BY created_at, id`, org, user)
	if err != nil {
		return out, fmt.Errorf("aimodels: providers: %w", err)
	}
	var p Provider
	if _, err := pgx.ForEachRow(rows, []any{&p.ID, &p.Kind, &p.Name, &p.KeyLast4}, func() error {
		p.Models = []Model{}
		out.Providers = append(out.Providers, p)
		return nil
	}); err != nil {
		return out, fmt.Errorf("aimodels: providers: %w", err)
	}
	rows, err = pool.Query(ctx, `SELECT m.id::text, m.provider_id::text, m.model, m.input_usd_per_mtok, m.output_usd_per_mtok
		FROM ai_models m JOIN ai_providers p ON p.id = m.provider_id
		WHERE p.org_id IS NOT DISTINCT FROM $1::uuid AND p.user_id IS NOT DISTINCT FROM $2::uuid ORDER BY m.created_at, m.id`, org, user)
	if err != nil {
		return out, fmt.Errorf("aimodels: models: %w", err)
	}
	var m Model
	if _, err := pgx.ForEachRow(rows, []any{&m.ID, &m.ProviderID, &m.Model, &m.InputUSD, &m.OutputUSD}, func() error {
		for i := range out.Providers {
			if out.Providers[i].ID == m.ProviderID {
				out.Providers[i].Models = append(out.Providers[i].Models, m)
			}
		}
		return nil
	}); err != nil {
		return out, fmt.Errorf("aimodels: models: %w", err)
	}

	index := map[string]int{}
	for _, t := range tasks {
		if knownTask(o, t.key) {
			index[t.key] = len(out.Tasks)
			out.Tasks = append(out.Tasks, Task{Key: t.key, Label: t.label, Hint: t.hint})
		}
	}
	rows, err = pool.Query(ctx, `SELECT task, model_id::text, backup_model_id::text FROM ai_task_models
		WHERE org_id IS NOT DISTINCT FROM $1::uuid AND user_id IS NOT DISTINCT FROM $2::uuid`, org, user)
	if err != nil {
		return out, fmt.Errorf("aimodels: tasks: %w", err)
	}
	var key, modelID string
	var backupID *string
	if _, err := pgx.ForEachRow(rows, []any{&key, &modelID, &backupID}, func() error {
		if i, ok := index[key]; ok {
			id := modelID
			out.Tasks[i].ModelID, out.Tasks[i].BackupModelID = &id, backupID
		}
		return nil
	}); err != nil {
		return out, fmt.Errorf("aimodels: tasks: %w", err)
	}

	switch o.payer() {
	case aiusage.PayerUser:
		rows, err = pool.Query(ctx, `SELECT feature, count(*) FILTER (WHERE outcome IN ('ok', 'error')), count(*) FILTER (WHERE outcome = 'error'), COALESCE(sum(cost_micros), 0)::bigint
			FROM ai_usage_events WHERE payer = 'user' AND user_id = $1 AND created_at >= now() - make_interval(days => $2) GROUP BY feature`, o.UserID, usageDays)
	default:
		rows, err = pool.Query(ctx, `SELECT feature, sum(calls)::bigint, sum(failures)::bigint, sum(cost_micros)::bigint FROM ai_usage_daily
			WHERE payer = $1 AND ($2::uuid IS NULL OR org_id = $2::uuid) AND day >= (now() AT TIME ZONE 'UTC')::date - ($3::int - 1) GROUP BY feature`, o.payer(), org, usageDays)
	}
	if err != nil {
		return out, fmt.Errorf("aimodels: usage: %w", err)
	}
	var feature string
	var calls, failures, cost int64
	if _, err := pgx.ForEachRow(rows, []any{&feature, &calls, &failures, &cost}, func() error {
		t := &out.Tasks[index[taskFor(feature).key]]
		t.Calls, t.Failures, t.CostMicros = t.Calls+calls, t.Failures+failures, t.CostMicros+cost
		return nil
	}); err != nil {
		return out, fmt.Errorf("aimodels: usage: %w", err)
	}
	return out, nil
}
