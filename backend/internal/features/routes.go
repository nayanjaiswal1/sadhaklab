package features

import (
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/mindforge/backend/internal/authz"
	ent "github.com/mindforge/backend/internal/entitlements"
	apimiddleware "github.com/mindforge/backend/internal/middleware"
	"github.com/redis/go-redis/v9"
)

type Router struct {
	handler *Handler
	pool    *pgxpool.Pool
	service *Service
}

func New(pool *pgxpool.Pool, entitlementsSvc *ent.Service, rdb *redis.Client) *Router {
	repo := NewRepo(pool)
	service := NewService(repo, entitlementsSvc, rdb)
	return &Router{handler: newHandler(service), pool: pool, service: service}
}

func (rt *Router) Service() *Service { return rt.service }

func (rt *Router) RequireFeature(key string) func(http.Handler) http.Handler {
	return rt.service.RequireFeature(key)
}

func (rt *Router) RegisterRoutes(r chi.Router) {
	r.Get("/api/me/features", rt.handler.GetMyFeatures)
	r.Get("/api/me/recap-prompt", rt.handler.GetRecapPrompt)
	r.Put("/api/me/recap", rt.handler.SetRecap)
}

func (rt *Router) RegisterOrgAdminRoutes(r chi.Router, perms *authz.Service) {
	r.Route("/api/orgs/{id}/user-features/{memberID}", func(r chi.Router) {
		r.Use(apimiddleware.RequireOrgMember(rt.pool))
		r.Use(authz.RequireOrgCtxPermission(perms, "admin.manage_org"))

		r.Get("/", rt.handler.ListMemberFeatureFlags)
		r.Patch("/{key}", rt.handler.SetMemberFeatureFlag)
		r.Delete("/{key}", rt.handler.ClearMemberFeatureFlag)
	})
}

func (rt *Router) RegisterPlatformRoutes(r chi.Router) {
	r.Route("/api/admin/features", func(r chi.Router) {
		r.Use(apimiddleware.RequirePlatformStaff(rt.pool))

		r.Get("/groups", rt.handler.ListGroups)
		r.Post("/groups", rt.handler.CreateGroup)
		r.Put("/groups/{slug}/features/{key}", rt.handler.AddGroupFeature)
		r.Delete("/groups/{slug}/features/{key}", rt.handler.RemoveGroupFeature)
		r.Put("/groups/{slug}/features/{key}/rollout", rt.handler.SetGroupRollout)
		r.Get("/groups/{slug}/members", rt.handler.ListGroupMembers)
		r.Post("/groups/{slug}/members", rt.handler.AddGroupMember)
		r.Delete("/groups/{slug}/members/{userID}", rt.handler.RemoveGroupMember)

		r.Get("/orgs/{id}", rt.handler.AdminListOrgFeatureFlags)
		r.Patch("/orgs/{id}/{key}", rt.handler.AdminSetOrgFeatureFlag)
		r.Delete("/orgs/{id}/{key}", rt.handler.AdminClearOrgFeatureFlag)
	})
}
