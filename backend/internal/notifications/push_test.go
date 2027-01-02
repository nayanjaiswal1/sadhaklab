package notifications

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestClassifyPush(t *testing.T) {
	for status, want := range map[int]pushOutcome{
		201: pushDelivered, 404: pushGone, 410: pushGone,
		429: pushRetry, 500: pushRetry, 503: pushRetry,
		400: pushRejected, 413: pushRejected,
	} {
		if got := classifyPush(status); got != want {
			t.Errorf("classifyPush(%d) = %v, want %v", status, got, want)
		}
	}
}

func TestPushRefusesInternalEndpoints(t *testing.T) {
	hit := false
	srv := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { hit = true }))
	defer srv.Close()
	resp, err := newPushClient().Post(srv.URL, "application/octet-stream", nil)
	if err == nil {
		_ = resp.Body.Close()
	}
	if err == nil || hit {
		t.Fatalf("push client reached a loopback address: err=%v hit=%v", err, hit)
	}

	for endpoint, want := range map[string]bool{
		"https://fcm.googleapis.com/fcm/send/abc": true,
		"https://127.0.0.1/x":                     false,
		"https://[::1]/x":                         false,
		"https://10.0.0.5:6443/x":                 false,
		"https://169.254.169.254/latest":          false,
		"https://localhost/x":                     false,
		"https://backend:8080/x":                  false,
	} {
		in := PushSubscriptionInput{Endpoint: endpoint}
		in.Keys.P256dh, in.Keys.Auth = "k", "a"
		if got := in.Validate() == nil; got != want {
			t.Errorf("Validate(%s) ok = %v, want %v", endpoint, got, want)
		}
	}
}
