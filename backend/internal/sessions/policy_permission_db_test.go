package sessions

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/redis/go-redis/v9"

	"github.com/mindforge/backend/internal/auth"
	"github.com/mindforge/backend/internal/authz"
	"github.com/mindforge/backend/internal/config"
	"github.com/mindforge/backend/internal/groups"
)

func TestOrgWideBookingSettingsNeedPolicyPermission(t *testing.T) {
	f := newBookingFixture(t, false)
	ctx := context.Background()
	pool := f.repo.pool
	grantRole := func(userID, role string) {
		t.Helper()
		tag, err := pool.Exec(ctx, `INSERT INTO user_roles (user_id, role_id, org_id) SELECT $1, id, $2 FROM roles WHERE is_system AND name = $3`, userID, f.orgID, role)
		if err != nil || tag.RowsAffected() != 1 {
			t.Fatalf("grant %s: rows=%d err=%v", role, tag.RowsAffected(), err)
		}
	}
	admin := f.addMember(t, f.orgID, "admin", "admin")
	instructor := f.addMember(t, f.orgID, "instructor", "instructor")
	student := f.addMember(t, f.orgID, "student", "learner")
	grantRole(admin, "tenant_admin")
	grantRole(instructor, "instructor")
	grantRole(f.mentorID, "mentor")
	grantRole(student, "member")

	rdb := redis.NewClient(&redis.Options{Addr: "127.0.0.1:1", MaxRetries: -1})
	t.Cleanup(func() { _ = rdb.Close() })
	perms := authz.NewService(authz.NewRepo(pool), authz.NewCache(rdb))
	router := chi.NewRouter()
	New(pool, failingProjector{}, nil, &config.Config{PaymentsCurrency: "USD"}, groups.NewService(pool, perms)).
		RegisterRoutes(router, perms)
	call := func(userID, method, path, body string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(method, path, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req = req.WithContext(auth.SetClaims(ctx, &auth.Claims{UserID: userID, OrgID: f.orgID}))
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		return rec
	}

	rec := call(admin, http.MethodPost, "/api/session-booking/packs", `{"name":"Ten","sessions":10,"price_cents":1000}`)
	var created struct {
		Data CreditPack `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &created); err != nil || rec.Code != http.StatusOK {
		t.Fatalf("admin creates pack: %d %s", rec.Code, rec.Body)
	}
	if created.Data.Active {
		t.Error("a pack created without saying active is on sale")
	}
	policy, err := json.Marshal(DefaultConfig(f.orgID))
	if err != nil {
		t.Fatal(err)
	}
	packPath := "/api/session-booking/packs/" + created.Data.ID
	writes := []struct{ method, path, body string }{
		{http.MethodPatch, "/api/session-booking/config", string(policy)},
		{http.MethodPost, "/api/session-booking/packs", `{"name":"Five","sessions":5,"price_cents":500}`},
		{http.MethodPatch, packPath, `{"name":"Ten classes","sessions":10,"price_cents":900}`},
		{http.MethodGet, "/api/session-booking/packs?all=true", ""},
		{http.MethodPost, "/api/session-booking/credits/grant", `{"user_id":"` + student + `","delta":2}`},
		{http.MethodPost, "/api/session-booking/credits/payment", `{"user_id":"` + student + `","credits":1,"amount_cents":100}`},
		{http.MethodDelete, packPath, ""},
	}
	for name, userID := range map[string]string{"instructor": instructor, "mentor": f.mentorID, "student": student} {
		for _, w := range writes {
			if rec := call(userID, w.method, w.path, w.body); rec.Code != http.StatusForbidden {
				t.Errorf("%s %s %s = %d, want 403", name, w.method, w.path, rec.Code)
			}
		}
	}
	for _, w := range writes {
		if rec := call(admin, w.method, w.path, w.body); rec.Code >= 300 {
			t.Errorf("admin %s %s = %d %s", w.method, w.path, rec.Code, rec.Body)
		}
	}

	if rec := call(f.mentorID, http.MethodPut, "/api/session-booking/availability/me", `{"rules":[]}`); rec.Code != http.StatusOK {
		t.Errorf("mentor saves own availability = %d %s", rec.Code, rec.Body)
	}
	if rec := call(student, http.MethodGet, "/api/session-booking/packs", ""); rec.Code != http.StatusOK || strings.Contains(rec.Body.String(), "Five") {
		t.Errorf("student pack list = %d %s, want 200 without the inactive pack", rec.Code, rec.Body)
	}
	var groupID string
	if err := pool.QueryRow(ctx, `INSERT INTO groups (org_id, name, slug, created_by) VALUES ($1, 'Batch', 'batch', $2) RETURNING id`, f.orgID, admin).Scan(&groupID); err != nil {
		t.Fatalf("seed group: %v", err)
	}
	if rec := call(instructor, http.MethodPost, "/api/groups/"+groupID+"/sessions", `{"mentor_id":"`+f.mentorID+`"}`); rec.Code != http.StatusUnprocessableEntity {
		t.Errorf("instructor schedules a group session = %d %s, want to reach validation (422)", rec.Code, rec.Body)
	}

	rec = call(admin, http.MethodPost, "/api/session-booking/credits/grant", `{"user_id":"`+student+`","delta":-50}`)
	if rec.Code != http.StatusUnprocessableEntity || !strings.Contains(rec.Body.String(), `"Cannot revoke more credits than the balance of 3."`) {
		t.Errorf("over-revoke = %d %s", rec.Code, rec.Body)
	}
}

func TestPolicyPermissionMigrationKeepsCustomRoles(t *testing.T) {
	f := newBookingFixture(t, false)
	ctx := context.Background()
	pool := f.repo.pool
	custom := uuid.NewString()
	other := uuid.NewString()
	if _, err := pool.Exec(ctx, `INSERT INTO roles (id, org_id, name) VALUES ($1, $3, 'Booking desk'), ($2, $3, 'Greeter')`, custom, other, f.orgID); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO role_permissions (role_id, permission_id) SELECT $1, id FROM permissions WHERE code = $2`, custom, PermissionManageBooking); err != nil {
		t.Fatal(err)
	}
	for _, file := range []string{"040_booking_policy_permission.down.sql", "040_booking_policy_permission.sql"} {
		sql, err := os.ReadFile("../../db/migrations/" + file)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := pool.Exec(ctx, string(sql)); err != nil {
			t.Fatalf("%s: %v", file, err)
		}
	}
	rows, err := pool.Query(ctx, `SELECT r.name FROM roles r JOIN role_permissions rp ON rp.role_id = r.id JOIN permissions p ON p.id = rp.permission_id WHERE p.code = $1 ORDER BY r.name`, PermissionManagePolicy)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	var holders []string
	for rows.Next() {
		var name string
		if err := rows.Scan(&name); err != nil {
			t.Fatal(err)
		}
		holders = append(holders, name)
	}
	if got := strings.Join(holders, ","); got != "Booking desk,tenant_admin" {
		t.Errorf("holders after migration = %s", got)
	}
}
