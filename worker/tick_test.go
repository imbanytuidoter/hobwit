package main

import (
	"context"
	"crypto/ed25519"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"hungryminds/worker/fake"
)

type delivery struct {
	job                   int64
	response, text, sig   string
	requestAt, responseAt int
}

type fakeChain struct {
	open       []int64
	openErr    error
	key        []byte
	bodies     map[int64]string
	deliverErr error
	delivered  []delivery
}

func (c *fakeChain) OpenJobs() ([]int64, error) { return c.open, c.openErr }
func (c *fakeChain) ModelKey() ([]byte, error)  { return c.key, nil }

func (c *fakeChain) RequestBody(job int64) (string, error) {
	b, ok := c.bodies[job]
	if !ok {
		return "", errors.New("no such job")
	}
	return b, nil
}

func (c *fakeChain) Deliver(job int64, response, text, sig string, requestAt, responseAt int) (Delivered, error) {
	if c.deliverErr != nil {
		return Delivered{}, c.deliverErr
	}
	c.delivered = append(c.delivered, delivery{job, response, text, sig, requestAt, responseAt})
	return Delivered{Hash: "ab"}, nil
}

func newWorker(t *testing.T, c *fakeChain) *Worker {
	t.Helper()
	srv := httptest.NewServer(&fake.Phala{Priv: fake.TestKey()})
	t.Cleanup(srv.Close)
	return &Worker{Realm: c, Phala: &Phala{Base: srv.URL, Key: "k", Client: http.DefaultClient}, attempts: map[int64]int{}}
}

func pubKey() []byte { return fake.TestKey().Public().(ed25519.PublicKey) }

const body = `{"model":"m","messages":[{"role":"user","content":"riddle"}]}`

func TestTickDeliversAVerifiedReply(t *testing.T) {
	c := &fakeChain{open: []int64{7}, key: pubKey(), bodies: map[int64]string{7: body}}
	w := newWorker(t, c)

	w.Tick(context.Background())

	if len(c.delivered) != 1 {
		t.Fatalf("delivered %d jobs, want 1", len(c.delivered))
	}
	d := c.delivered[0]
	if d.job != 7 || d.response == "" || d.sig == "" {
		t.Fatalf("bad delivery %+v", d)
	}
	if d.requestAt < 0 || d.responseAt < 0 || !strings.HasPrefix(d.text[d.requestAt:], "sha256:"+hashHex(body)) || !strings.HasPrefix(d.text[d.responseAt:], "sha256:"+hashHex(d.response)) {
		t.Fatalf("hash offsets do not point at the hashes: %d %d", d.requestAt, d.responseAt)
	}
	if len(w.attempts) != 0 {
		t.Fatalf("attempts left after success: %v", w.attempts)
	}
}

func TestTickNeverDeliversUnderAnotherKey(t *testing.T) {
	other := ed25519.NewKeyFromSeed(make([]byte, 32)).Public().(ed25519.PublicKey)
	c := &fakeChain{open: []int64{7}, key: other, bodies: map[int64]string{7: body}}
	w := newWorker(t, c)

	w.Tick(context.Background())

	if len(c.delivered) != 0 {
		t.Fatal("a reply signed by a key the realm does not trust was delivered")
	}
	if w.attempts[7] != 1 {
		t.Fatalf("attempts = %d, want 1", w.attempts[7])
	}
}

func TestTickStopsRetryingAfterMaxAttempts(t *testing.T) {
	c := &fakeChain{open: []int64{7}, key: pubKey(), bodies: map[int64]string{7: body}, deliverErr: errors.New("out of gas")}
	w := newWorker(t, c)

	for range maxAttempts + 2 {
		w.Tick(context.Background())
	}

	if w.attempts[7] != maxAttempts {
		t.Fatalf("attempts = %d, want %d", w.attempts[7], maxAttempts)
	}
}

func TestTickSkipsABrokenJobAndServesTheNext(t *testing.T) {
	c := &fakeChain{open: []int64{6, 7}, key: pubKey(), bodies: map[int64]string{7: body}}
	w := newWorker(t, c)

	w.Tick(context.Background())

	if len(c.delivered) != 1 || c.delivered[0].job != 7 {
		t.Fatalf("delivered %+v, want only job 7", c.delivered)
	}
	if w.attempts[6] != 1 {
		t.Fatalf("job 6 attempts = %d, want 1", w.attempts[6])
	}
}

func TestTickSurvivesAPollError(t *testing.T) {
	c := &fakeChain{openErr: errors.New("rpc down")}
	w := newWorker(t, c)

	w.Tick(context.Background())

	if len(c.delivered) != 0 || len(w.attempts) != 0 {
		t.Fatal("a failed poll must not touch any job")
	}
}
