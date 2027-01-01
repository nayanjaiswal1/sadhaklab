package aimodels

import (
	"context"
	"errors"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"github.com/mindforge/backend/internal/auth"
	"github.com/mindforge/backend/internal/authz"
	apimiddleware "github.com/mindforge/backend/internal/middleware"
	"github.com/nayanjaiswal1/kit/httputil"
)

var writeDomainError = httputil.DomainErrorWriter(map[error]httputil.ErrSpec{
	ErrNotFound: {Status: http.StatusNotFound, Message: "Not found."},
	ErrInUse:    {Status: http.StatusConflict, Message: "A task uses this model. Choose another model for that task first."},
}, "Something went wrong.")

type api struct {
	*Service
	owner func(*auth.Claims) Owner
}

func (s *Service) RegisterRoutes(r chi.Router, perms *authz.Service) {
	site := api{s, func(*auth.Claims) Owner { return Owner{} }}
	org := api{s, func(c *auth.Claims) Owner { return Owner{OrgID: c.OrgID} }}
	user := api{s, func(c *auth.Claims) Owner { return Owner{UserID: c.UserID} }}
	r.Route("/api/admin/platform/ai-models", site.mount(apimiddleware.RequirePlatformRole(s.store.pool, apimiddleware.PlatformRoleSuperAdmin)))
	r.Route("/api/org/ai-models", org.mount(authz.RequirePermission(perms, OrgPermission)))
	r.Route("/api/user/ai-models", user.mount(authz.RequirePermission(perms, OwnKeyPermission)))
}

func (a api) mount(guard func(http.Handler) http.Handler) func(chi.Router) {
	return func(r chi.Router) {
		r.Use(guard)
		r.Get("/", a.handleSettings)
		r.Post("/providers", a.handleCreateProvider)
		r.Put("/providers/{id}/key", a.handleReplaceKey)
		r.Delete("/providers/{id}", a.remove(a.DeleteProvider))
		r.Post("/providers/{id}/models", a.handleAddModel)
		r.Put("/models/{id}", a.handleSetPrices)
		r.Delete("/models/{id}", a.remove(a.DeleteModel))
		r.Post("/models/{id}/test", a.handleTest)
		r.Put("/tasks", a.handleSetTasks)
	}
}

func fail(w http.ResponseWriter, err error) {
	var fields FieldError
	if errors.As(err, &fields) {
		httputil.WriteFieldErrors(w, http.StatusUnprocessableEntity, fields)
		return
	}
	writeDomainError(w, err)
}

func respond(w http.ResponseWriter, status int, body any, err error) {
	if err != nil {
		fail(w, err)
		return
	}
	httputil.WriteJSON(w, status, body)
}

func (a api) actor(w http.ResponseWriter, r *http.Request) (string, Owner, bool) {
	claims, ok := auth.RequireClaims(w, r)
	if !ok {
		return "", Owner{}, false
	}
	return claims.UserID, a.owner(claims), true
}

func (a api) target(w http.ResponseWriter, r *http.Request) (actorID string, o Owner, id string, ok bool) {
	if actorID, o, ok = a.actor(w, r); !ok {
		return "", o, "", false
	}
	id = chi.URLParam(r, "id")
	if uuid.Validate(id) != nil {
		fail(w, ErrNotFound)
		return "", o, "", false
	}
	return actorID, o, id, true
}

func (a api) handleSettings(w http.ResponseWriter, r *http.Request) {
	_, o, ok := a.actor(w, r)
	if !ok {
		return
	}
	out, err := a.Settings(r.Context(), o)
	respond(w, http.StatusOK, out, err)
}

func (a api) handleCreateProvider(w http.ResponseWriter, r *http.Request) {
	actorID, o, ok := a.actor(w, r)
	var in ProviderInput
	if !ok || !httputil.DecodeJSON(w, r, &in) {
		return
	}
	p, err := a.CreateProvider(r.Context(), actorID, o, in)
	respond(w, http.StatusCreated, p, err)
}

func (a api) handleReplaceKey(w http.ResponseWriter, r *http.Request) {
	actorID, o, id, ok := a.target(w, r)
	var in struct {
		APIKey string `json:"api_key"`
	}
	if !ok || !httputil.DecodeJSON(w, r, &in) {
		return
	}
	p, err := a.ReplaceKey(r.Context(), actorID, o, id, in.APIKey)
	respond(w, http.StatusOK, p, err)
}

func (a api) handleAddModel(w http.ResponseWriter, r *http.Request) {
	actorID, o, id, ok := a.target(w, r)
	var in ModelInput
	if !ok || !httputil.DecodeJSON(w, r, &in) {
		return
	}
	p, err := a.AddModel(r.Context(), actorID, o, id, in)
	respond(w, http.StatusCreated, p, err)
}

func (a api) handleSetPrices(w http.ResponseWriter, r *http.Request) {
	actorID, o, id, ok := a.target(w, r)
	var in ModelInput
	if !ok || !httputil.DecodeJSON(w, r, &in) {
		return
	}
	if err := a.SetPrices(r.Context(), actorID, o, id, in); err != nil {
		fail(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (a api) handleTest(w http.ResponseWriter, r *http.Request) {
	_, o, id, ok := a.target(w, r)
	if !ok {
		return
	}
	p, err := a.TestModel(r.Context(), o, id)
	respond(w, http.StatusOK, p, err)
}

func (a api) handleSetTasks(w http.ResponseWriter, r *http.Request) {
	actorID, o, ok := a.actor(w, r)
	var in struct {
		Tasks []Assignment `json:"tasks"`
	}
	if !ok || !httputil.DecodeJSON(w, r, &in) {
		return
	}
	if err := a.SetTasks(r.Context(), actorID, o, in.Tasks); err != nil {
		fail(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (a api) remove(del func(ctx context.Context, actorID string, o Owner, id string) error) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		actorID, o, id, ok := a.target(w, r)
		if !ok {
			return
		}
		if err := del(r.Context(), actorID, o, id); err != nil {
			fail(w, err)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}
