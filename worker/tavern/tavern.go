package tavern

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log"
	"mime"
	"net/http"
	"net/netip"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode"
	"unicode/utf8"
)

const (
	MaxPrompt      = 280
	maxPromptBytes = 1000
	maxService     = 7
	maxMind        = 1_000_000_000
	maxBody        = 4 << 10
)

type Request struct {
	Mind    int64  `json:"mind"`
	Service int    `json:"service"`
	Prompt  string `json:"prompt"`
}

type Order struct {
	Mind    int64
	Service int
	Prompt  string
}

func Validate(r Request) (Order, error) {
	if r.Mind < 1 || r.Mind > maxMind {
		return Order{}, errors.New("pick a gnome")
	}
	if r.Service < 0 || r.Service > maxService {
		return Order{}, errors.New("pick one of the gnome's services")
	}
	p := strings.TrimSpace(strings.NewReplacer("\r\n", "\n", "\r", "\n", "\t", " ").Replace(r.Prompt))
	if p == "" {
		return Order{}, errors.New("ask the gnome something")
	}
	if !utf8.ValidString(p) || utf8.RuneCountInString(p) > MaxPrompt {
		return Order{}, errors.New("keep the question under 280 characters")
	}
	if len(p) > maxPromptBytes {
		return Order{}, errors.New("the question is too long for the realm: use fewer emoji or symbols")
	}
	for _, c := range p {
		if c != '\n' && unicode.IsControl(c) {
			return Order{}, errors.New("the question has a control character")
		}
	}
	return Order{Mind: r.Mind, Service: r.Service, Prompt: p}, nil
}

type Decision struct {
	OK         bool
	RetryAfter time.Duration
	Reason     string
}

type Limiter struct {
	mu    sync.Mutex
	per   time.Duration
	daily int
	now   func() time.Time
	last  map[string]time.Time
	day   string
	used  int
}

func NewLimiter(per time.Duration, daily int, now func() time.Time) *Limiter {
	return &Limiter{per: per, daily: daily, now: now, last: map[string]time.Time{}}
}

func (l *Limiter) roll(t time.Time) {
	d := t.UTC().Format("2006-01-02")
	if d == l.day {
		return
	}
	l.day = d
	l.used = 0
	for ip, at := range l.last {
		if t.Sub(at) >= l.per {
			delete(l.last, ip)
		}
	}
}

func (l *Limiter) Take(ip string) Decision {
	l.mu.Lock()
	defer l.mu.Unlock()
	t := l.now()
	l.roll(t)
	if l.used >= l.daily {
		next := time.Date(t.UTC().Year(), t.UTC().Month(), t.UTC().Day()+1, 0, 0, 0, 0, time.UTC)
		return Decision{RetryAfter: next.Sub(t), Reason: "daily"}
	}
	if at, ok := l.last[ip]; ok && t.Sub(at) < l.per {
		return Decision{RetryAfter: l.per - t.Sub(at), Reason: "address"}
	}
	l.last[ip] = t
	l.used++
	return Decision{OK: true}
}

func (l *Limiter) GiveBack(ip string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	delete(l.last, ip)
	if l.used > 0 {
		l.used--
	}
}

func (l *Limiter) Left() int {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.roll(l.now())
	return l.daily - l.used
}

type Orderer interface {
	Order(ctx context.Context, o Order) (int64, error)
}

type Handler struct {
	Orderer Orderer
	Limiter *Limiter
	Wallet  string
}

var refusals = []struct{ chain, visitor string }{
	{"this gnome is asleep: feed it first", "this gnome is asleep: feed it first"},
	{"this service is not on offer", "this service is not on offer"},
	{"this gnome has 20 jobs waiting", "this gnome has 20 jobs waiting: try again later"},
	{"you have 5 open jobs with this gnome", "this gnome is busy with free tries: try another gnome or come back in a few minutes"},
	{"you cannot order from your own gnome", "this gnome belongs to the tavern: try another one"},
}

func clientKey(r *http.Request) string {
	if a, err := netip.ParseAddr(strings.TrimSpace(r.Header.Get("CF-Connecting-IP"))); err == nil {
		return addrKey(a)
	}
	if ap, err := netip.ParseAddrPort(r.RemoteAddr); err == nil {
		return addrKey(ap.Addr())
	}
	return r.RemoteAddr
}

func addrKey(a netip.Addr) string {
	a = a.Unmap()
	if a.Is4() {
		return a.String()
	}
	p, err := a.Prefix(64)
	if err != nil {
		return a.String()
	}
	return p.String()
}

func reply(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(code)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("tavern: write reply: %v", err)
	}
}

func fail(w http.ResponseWriter, code int, msg string) {
	reply(w, code, map[string]string{"error": msg})
}

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		reply(w, http.StatusOK, map[string]any{"left": h.Limiter.Left(), "wallet": h.Wallet, "perAddressMinutes": int(h.Limiter.per.Minutes())})
	case http.MethodPost:
		h.order(w, r)
	default:
		w.Header().Set("Allow", "GET, POST")
		fail(w, http.StatusMethodNotAllowed, "use GET or POST")
	}
}

func (h *Handler) order(w http.ResponseWriter, r *http.Request) {
	if mt, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type")); mt != "application/json" {
		fail(w, http.StatusUnsupportedMediaType, "send JSON with mind, service and prompt")
		return
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, maxBody))
	dec.DisallowUnknownFields()
	var req Request
	if err := dec.Decode(&req); err != nil {
		fail(w, http.StatusBadRequest, "send JSON with mind, service and prompt")
		return
	}
	o, err := Validate(req)
	if err != nil {
		fail(w, http.StatusBadRequest, err.Error())
		return
	}
	ip := clientKey(r)
	d := h.Limiter.Take(ip)
	if !d.OK {
		w.Header().Set("Retry-After", strconv.Itoa(int(d.RetryAfter.Seconds())+1))
		msg := "one free try per visitor every few minutes: come back soon"
		if d.Reason == "daily" {
			msg = "the free tries for today are used up: connect Adena to hire a gnome yourself"
		}
		fail(w, http.StatusTooManyRequests, msg)
		return
	}
	job, err := h.Orderer.Order(r.Context(), o)
	if err != nil {
		h.failed(w, ip, o, err)
		return
	}
	log.Printf("tavern: job %d for gnome %d", job, o.Mind)
	reply(w, http.StatusOK, map[string]int64{"job": job})
}

func (h *Handler) failed(w http.ResponseWriter, ip string, o Order, err error) {
	if errors.Is(err, ErrNotSent) {
		h.Limiter.GiveBack(ip)
	}
	var refused Refused
	if errors.As(err, &refused) {
		fail(w, http.StatusConflict, string(refused))
		return
	}
	for _, m := range refusals {
		if strings.Contains(err.Error(), m.chain) {
			fail(w, http.StatusConflict, m.visitor)
			return
		}
	}
	log.Printf("tavern: order for gnome %d failed: %v", o.Mind, err)
	if strings.Contains(err.Error(), "insufficient funds") {
		fail(w, http.StatusServiceUnavailable, "the free-try wallet is empty for now: connect Adena to hire a gnome yourself")
		return
	}
	fail(w, http.StatusBadGateway, "the testnet did not take the order: try again in a minute")
}
