package tavern

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestValidateAcceptsAPlainQuestion(t *testing.T) {
	o, err := Validate(Request{Mind: 3, Service: 0, Prompt: "  What is a realm?  "})
	if err != nil {
		t.Fatal(err)
	}
	if o.Prompt != "What is a realm?" || o.Mind != 3 || o.Service != 0 {
		t.Fatalf("got %+v", o)
	}
}

func TestValidateRejectsBadInput(t *testing.T) {
	cases := map[string]Request{
		"no mind":      {Mind: 0, Prompt: "hi"},
		"bad service":  {Mind: 1, Service: 8, Prompt: "hi"},
		"neg service":  {Mind: 1, Service: -1, Prompt: "hi"},
		"empty":        {Mind: 1, Prompt: "   "},
		"too long":     {Mind: 1, Prompt: strings.Repeat("é", MaxPrompt+1)},
		"control char": {Mind: 1, Prompt: "hi\x00there"},
		"huge mind id": {Mind: 1 << 40, Prompt: "hi"},
	}
	for name, r := range cases {
		if _, err := Validate(r); err == nil {
			t.Errorf("%s: want an error", name)
		}
	}
}

func TestValidateKeepsNewlines(t *testing.T) {
	if _, err := Validate(Request{Mind: 1, Prompt: "line one\nline two"}); err != nil {
		t.Fatal(err)
	}
}

type clock struct{ t time.Time }

func (c *clock) now() time.Time { return c.t }

func TestLimiterAllowsOnePerAddressPerWindow(t *testing.T) {
	c := &clock{t: time.Date(2026, 12, 1, 10, 0, 0, 0, time.UTC)}
	l := NewLimiter(10*time.Minute, 30, c.now)
	if !l.Take("1.1.1.1").OK {
		t.Fatal("first try should pass")
	}
	d := l.Take("1.1.1.1")
	if d.OK || d.RetryAfter <= 0 {
		t.Fatalf("second try should wait, got %+v", d)
	}
	if !l.Take("2.2.2.2").OK {
		t.Fatal("another address should pass")
	}
	c.t = c.t.Add(10 * time.Minute)
	if !l.Take("1.1.1.1").OK {
		t.Fatal("should pass after the window")
	}
}

func TestLimiterStopsAtTheDailyCapAndResetsAtMidnightUTC(t *testing.T) {
	c := &clock{t: time.Date(2026, 12, 1, 23, 0, 0, 0, time.UTC)}
	l := NewLimiter(time.Minute, 2, c.now)
	l.Take("a")
	l.Take("b")
	if d := l.Take("c"); d.OK || d.Reason != "daily" {
		t.Fatalf("want daily cap, got %+v", d)
	}
	if l.Left() != 0 {
		t.Fatalf("left = %d", l.Left())
	}
	c.t = time.Date(2026, 12, 2, 0, 0, 1, 0, time.UTC)
	if !l.Take("c").OK || l.Left() != 1 {
		t.Fatal("cap should reset at midnight UTC")
	}
}

func TestLimiterGiveBackReturnsTheSlot(t *testing.T) {
	c := &clock{t: time.Date(2026, 12, 1, 10, 0, 0, 0, time.UTC)}
	l := NewLimiter(10*time.Minute, 1, c.now)
	l.Take("a")
	l.GiveBack("a")
	if !l.Take("a").OK {
		t.Fatal("a failed order should not cost the visitor their try")
	}
}

type fakeOrderer struct {
	job   int64
	err   error
	calls int
	last  Order
}

func (f *fakeOrderer) Order(_ context.Context, o Order) (int64, error) {
	f.calls++
	f.last = o
	return f.job, f.err
}

func newHandler(o Orderer) *Handler {
	c := &clock{t: time.Date(2026, 12, 1, 10, 0, 0, 0, time.UTC)}
	return &Handler{Orderer: o, Limiter: NewLimiter(10*time.Minute, 30, c.now), Wallet: "g1demo"}
}

func post(h http.Handler, body, ip string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(http.MethodPost, "/api/try", strings.NewReader(body))
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("CF-Connecting-IP", ip)
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w
}

func TestHandlerOrdersAndReturnsTheJob(t *testing.T) {
	f := &fakeOrderer{job: 42}
	w := post(newHandler(f), `{"mind":2,"service":0,"prompt":"Tell me a joke"}`, "9.9.9.9")
	if w.Code != http.StatusOK {
		t.Fatalf("status %d: %s", w.Code, w.Body)
	}
	var out struct {
		Job int64 `json:"job"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &out); err != nil || out.Job != 42 {
		t.Fatalf("body %s", w.Body)
	}
	if f.last.Mind != 2 || f.last.Prompt != "Tell me a joke" {
		t.Fatalf("ordered %+v", f.last)
	}
}

func TestHandlerRateLimitsBySourceAddress(t *testing.T) {
	h := newHandler(&fakeOrderer{job: 1})
	post(h, `{"mind":1,"prompt":"a"}`, "5.5.5.5")
	w := post(h, `{"mind":1,"prompt":"b"}`, "5.5.5.5")
	if w.Code != http.StatusTooManyRequests || w.Header().Get("Retry-After") == "" {
		t.Fatalf("want 429 with Retry-After, got %d", w.Code)
	}
}

func TestHandlerRejectsBadJSONAndBadInputWithoutOrdering(t *testing.T) {
	f := &fakeOrderer{job: 1}
	h := newHandler(f)
	for _, body := range []string{`{`, `{"mind":0,"prompt":"x"}`, `{"mind":1,"prompt":""}`, `{"mind":1,"prompt":"x","extra":1}`} {
		if w := post(h, body, "6.6.6.6"); w.Code != http.StatusBadRequest {
			t.Errorf("%s: status %d", body, w.Code)
		}
	}
	if f.calls != 0 {
		t.Fatal("bad input must not reach the chain")
	}
}

func TestHandlerExplainsARefusalBeforeBroadcastAndGivesTheTryBack(t *testing.T) {
	f := &fakeOrderer{err: Refused("this gnome is asleep: feed it first")}
	h := newHandler(f)
	w := post(h, `{"mind":1,"prompt":"hi"}`, "7.7.7.7")
	if w.Code != http.StatusConflict || !strings.Contains(w.Body.String(), "asleep") || strings.Contains(w.Body.String(), "stacktrace") {
		t.Fatalf("got %d %s", w.Code, w.Body)
	}
	f.err = nil
	f.job = 3
	if w := post(h, `{"mind":1,"prompt":"hi"}`, "7.7.7.7"); w.Code != http.StatusOK {
		t.Fatalf("the refused try should be given back, got %d", w.Code)
	}
}

func TestHandlerHidesUnknownErrors(t *testing.T) {
	f := &fakeOrderer{err: errors.New("rpc: dial tcp 10.0.0.5:26657: secret detail")}
	w := post(newHandler(f), `{"mind":1,"prompt":"hi"}`, "8.8.8.8")
	if w.Code != http.StatusBadGateway || strings.Contains(w.Body.String(), "10.0.0.5") {
		t.Fatalf("got %d %s", w.Code, w.Body)
	}
}

func TestHandlerStatusShowsWhatIsLeft(t *testing.T) {
	h := newHandler(&fakeOrderer{job: 1})
	post(h, `{"mind":1,"prompt":"hi"}`, "1.2.3.4")
	r := httptest.NewRequest(http.MethodGet, "/api/try", nil)
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"left":29`) || !strings.Contains(w.Body.String(), `"wallet":"g1demo"`) {
		t.Fatalf("got %d %s", w.Code, w.Body)
	}
}

func TestHandlerRejectsOtherMethods(t *testing.T) {
	r := httptest.NewRequest(http.MethodDelete, "/api/try", nil)
	w := httptest.NewRecorder()
	newHandler(&fakeOrderer{}).ServeHTTP(w, r)
	if w.Code != http.StatusMethodNotAllowed {
		t.Fatalf("got %d", w.Code)
	}
}

func TestHandlerKeepsTheTryWhenTheOrderWasBroadcast(t *testing.T) {
	f := &fakeOrderer{err: errors.New("order: panic: you have 5 open jobs with this gnome\nstacktrace")}
	h := newHandler(f)
	w := post(h, `{"mind":1,"prompt":"hi"}`, "7.7.7.8")
	if w.Code != http.StatusConflict || !strings.Contains(w.Body.String(), "busy with free tries") {
		t.Fatalf("got %d %s", w.Code, w.Body)
	}
	f.err = nil
	if w := post(h, `{"mind":1,"prompt":"hi"}`, "7.7.7.8"); w.Code != http.StatusTooManyRequests {
		t.Fatalf("a broadcast order spent gas, so the try must stay used, got %d", w.Code)
	}
}

func TestHandlerGivesBackOnlyErrorsBeforeBroadcast(t *testing.T) {
	f := &fakeOrderer{err: fmt.Errorf("read gnome: %w", ErrNotSent)}
	h := newHandler(f)
	if w := post(h, `{"mind":1,"prompt":"hi"}`, "7.7.7.9"); w.Code != http.StatusBadGateway {
		t.Fatalf("got %d", w.Code)
	}
	f.err = nil
	if w := post(h, `{"mind":1,"prompt":"hi"}`, "7.7.7.9"); w.Code != http.StatusOK {
		t.Fatalf("a try that never reached the chain should be given back, got %d", w.Code)
	}
}

func TestValidateCountsBytesLikeTheRealm(t *testing.T) {
	if _, err := Validate(Request{Mind: 1, Prompt: strings.Repeat("\U0001F600", 251)}); err == nil {
		t.Fatal("251 emoji are 1004 bytes, over the realm's 1000")
	}
}

func TestHandlerNeedsJSONContentType(t *testing.T) {
	f := &fakeOrderer{job: 1}
	r := httptest.NewRequest(http.MethodPost, "/api/try", strings.NewReader(`{"mind":1,"prompt":"hi"}`))
	r.Header.Set("Content-Type", "text/plain")
	w := httptest.NewRecorder()
	newHandler(f).ServeHTTP(w, r)
	if w.Code != http.StatusUnsupportedMediaType || f.calls != 0 {
		t.Fatalf("got %d, calls %d", w.Code, f.calls)
	}
}

func TestClientKeyIgnoresForwardedForAndGroupsIPv6By64(t *testing.T) {
	r := httptest.NewRequest(http.MethodPost, "/api/try", nil)
	r.RemoteAddr = "127.0.0.1:5000"
	r.Header.Set("X-Forwarded-For", "6.6.6.6")
	if got := clientKey(r); got != "127.0.0.1" {
		t.Fatalf("X-Forwarded-For must not be trusted, got %q", got)
	}
	r.Header.Set("CF-Connecting-IP", "2001:db8:1:2:aaaa::1")
	a := clientKey(r)
	r.Header.Set("CF-Connecting-IP", "2001:db8:1:2:bbbb::9")
	if b := clientKey(r); a != b || a != "2001:db8:1:2::/64" {
		t.Fatalf("one /64 is one visitor: %q %q", a, b)
	}
	r.Header.Set("CF-Connecting-IP", "not-an-ip")
	if got := clientKey(r); got != "127.0.0.1" {
		t.Fatalf("a bad header falls back to the peer, got %q", got)
	}
}
