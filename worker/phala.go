package main

import (
	"bytes"
	"context"
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/gowebpki/jcs"
)

const maxBody = 1 << 20

type Phala struct {
	Base   string
	Key    string
	Client *http.Client
}

type Signed struct {
	Response  string
	Text      string
	Signature string
}

func (p *Phala) Complete(ctx context.Context, body string) (string, string, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, p.Base+"/chat/completions", bytes.NewReader([]byte(body)))
	if err != nil {
		return "", "", err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+p.Key)
	res, err := p.Client.Do(req)
	if err != nil {
		return "", "", fmt.Errorf("phala completion: %w", err)
	}
	defer res.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(res.Body, maxBody))
	if err != nil {
		return "", "", fmt.Errorf("phala completion body: %w", err)
	}
	if res.StatusCode != http.StatusOK {
		return "", "", fmt.Errorf("phala completion: HTTP %d: %s", res.StatusCode, clip(string(raw), 300))
	}
	id := res.Header.Get("X-Receipt-Id")
	if id == "" {
		return "", "", errors.New("phala completion: no x-receipt-id header")
	}
	return string(raw), id, nil
}

func (p *Phala) Receipt(ctx context.Context, id string) (string, string, error) {
	var last error
	for attempt := 0; attempt < 6; attempt++ {
		text, sig, err := p.receiptOnce(ctx, id)
		if err == nil {
			return text, sig, nil
		}
		last = err
		select {
		case <-ctx.Done():
			return "", "", ctx.Err()
		case <-time.After(time.Duration(attempt+1) * 500 * time.Millisecond):
		}
	}
	return "", "", last
}

func (p *Phala) receiptOnce(ctx context.Context, id string) (string, string, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, p.Base+"/aci/receipts/"+id, nil)
	if err != nil {
		return "", "", err
	}
	req.Header.Set("Authorization", "Bearer "+p.Key)
	res, err := p.Client.Do(req)
	if err != nil {
		return "", "", fmt.Errorf("phala receipt: %w", err)
	}
	defer res.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(res.Body, maxBody))
	if err != nil {
		return "", "", fmt.Errorf("phala receipt body: %w", err)
	}
	if res.StatusCode != http.StatusOK {
		return "", "", fmt.Errorf("phala receipt: HTTP %d: %s", res.StatusCode, clip(string(raw), 300))
	}
	return Canonical(raw)
}

func Canonical(receipt []byte) (string, string, error) {
	var obj map[string]json.RawMessage
	if err := json.Unmarshal(receipt, &obj); err != nil {
		return "", "", fmt.Errorf("receipt is not a JSON object: %w", err)
	}
	if inner, ok := obj["receipt"]; ok && len(obj) <= 3 {
		if _, hasSig := obj["signature"]; !hasSig {
			return Canonical(inner)
		}
	}
	rawSig, ok := obj["signature"]
	if !ok {
		return "", "", errors.New("receipt has no signature")
	}
	var sig string
	if err := json.Unmarshal(rawSig, &sig); err != nil {
		return "", "", fmt.Errorf("receipt signature is not a string: %w", err)
	}
	delete(obj, "signature")
	without, err := json.Marshal(obj)
	if err != nil {
		return "", "", err
	}
	text, err := jcs.Transform(without)
	if err != nil {
		return "", "", fmt.Errorf("canonicalize receipt: %w", err)
	}
	return string(text), strings.TrimPrefix(sig, "0x"), nil
}

func hashHex(s string) string {
	sum := sha256.Sum256([]byte(s))
	return hex.EncodeToString(sum[:])
}

func Check(key []byte, request, response, text, sigHex string) error {
	if len(key) != ed25519.PublicKeySize {
		return errors.New("model key is not set in the realm")
	}
	sig, err := hex.DecodeString(sigHex)
	if err != nil || len(sig) != ed25519.SignatureSize {
		return errors.New("signature is not 64 bytes of hex")
	}
	if !ed25519.Verify(key, []byte(text), sig) {
		return errors.New("signature does not match the receipt (wrong key or canonical form)")
	}
	if !strings.Contains(text, "sha256:"+hashHex(request)) {
		return errors.New("receipt does not name the request body")
	}
	if !strings.Contains(text, "sha256:"+hashHex(response)) {
		return errors.New("receipt does not name the response body")
	}
	return nil
}

func clip(s string, n int) string {
	if len(s) <= n {
		return s
	}
	return s[:n] + "…"
}
