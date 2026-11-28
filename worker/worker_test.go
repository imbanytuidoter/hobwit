package main

import (
	"context"
	"crypto/ed25519"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"hungryminds/worker/fake"
)

func TestCanonicalDropsSignatureAndSortsKeys(t *testing.T) {
	text, sig, err := Canonical([]byte(`{"z":1,"signature":"0xabcd","a":{"y":"é","b":[2,1]}}`))
	if err != nil {
		t.Fatal(err)
	}
	if text != `{"a":{"b":[2,1],"y":"é"},"z":1}` {
		t.Fatalf("canonical form: %s", text)
	}
	if sig != "abcd" {
		t.Fatalf("signature: %s", sig)
	}
}

func TestCanonicalUnwrapsAReceiptEnvelope(t *testing.T) {
	text, sig, err := Canonical([]byte(`{"receipt":{"signature":"aa","k":"v"}}`))
	if err != nil || text != `{"k":"v"}` || sig != "aa" {
		t.Fatalf("got %q %q %v", text, sig, err)
	}
}

func TestCanonicalNeedsASignature(t *testing.T) {
	if _, _, err := Canonical([]byte(`{"k":"v"}`)); err == nil {
		t.Fatal("expected an error")
	}
}

func TestUnquoteQEval(t *testing.T) {
	got, err := unquote(`("3,1" string)`)
	if err != nil || got != "3,1" {
		t.Fatalf("got %q %v", got, err)
	}
	if _, err := unquote(`(3 int64)`); err == nil {
		t.Fatal("expected an error for a non-string")
	}
}

func TestPhalaRoundTripVerifies(t *testing.T) {
	priv := fake.TestKey()
	srv := httptest.NewServer(&fake.Phala{Priv: priv})
	defer srv.Close()
	p := &Phala{Base: srv.URL, Key: "k", Client: http.DefaultClient}
	body := `{"model":"m","messages":[]}`
	resp, id, err := p.Complete(context.Background(), body)
	if err != nil {
		t.Fatal(err)
	}
	text, sig, err := p.Receipt(context.Background(), id)
	if err != nil {
		t.Fatal(err)
	}
	pub := priv.Public().(ed25519.PublicKey)
	if err := Check(pub, body, resp, text, sig); err != nil {
		t.Fatal(err)
	}
	if err := Check(pub, body+" ", resp, text, sig); err == nil || !strings.Contains(err.Error(), "request") {
		t.Fatalf("a different request must fail, got %v", err)
	}
	other := ed25519.NewKeyFromSeed(make([]byte, 32)).Public().(ed25519.PublicKey)
	if err := Check(other, body, resp, text, sig); err == nil {
		t.Fatal("a different key must fail")
	}
}

func TestPhalaErrorsAreReported(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Error(w, `{"error":"insufficient balance"}`, http.StatusPaymentRequired)
	}))
	defer srv.Close()
	p := &Phala{Base: srv.URL, Key: "k", Client: http.DefaultClient}
	if _, _, err := p.Complete(context.Background(), "{}"); err == nil || !strings.Contains(err.Error(), "402") {
		t.Fatalf("got %v", err)
	}
}
