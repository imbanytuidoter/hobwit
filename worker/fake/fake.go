package fake

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"strconv"
	"strings"
	"sync"

	"github.com/gowebpki/jcs"
)

type Phala struct {
	Priv  ed25519.PrivateKey
	Reply string
	mu    sync.Mutex
	n     int
	saved map[string][2]string
}

func TestKey() ed25519.PrivateKey {
	seed := sha256.Sum256([]byte("hungry-minds-spike-test-key"))
	return ed25519.NewKeyFromSeed(seed[:])
}

func hashOf(s string) string {
	sum := sha256.Sum256([]byte(s))
	return "sha256:" + hex.EncodeToString(sum[:])
}

func (p *Phala) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Header.Get("Authorization") == "" {
		http.Error(w, "no key", http.StatusUnauthorized)
		return
	}
	switch {
	case r.Method == http.MethodPost && strings.HasSuffix(r.URL.Path, "/chat/completions"):
		body, _ := io.ReadAll(r.Body)
		reply := p.Reply
		if reply == "" {
			reply = "I am a Hungry Mind.\nI eat thoughts <yum>."
		}
		content, _ := json.Marshal(reply)
		resp := `{"id":"chat","object":"chat.completion","choices":[{"index":0,"message":{"role":"assistant","content":` + string(content) + `},"finish_reason":"stop"}]}`
		p.mu.Lock()
		if p.saved == nil {
			p.saved = map[string][2]string{}
		}
		p.n++
		id := "rcpt-" + strconv.Itoa(p.n)
		p.saved[id] = [2]string{string(body), resp}
		p.mu.Unlock()
		w.Header().Set("X-Receipt-Id", id)
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(resp))
	case r.Method == http.MethodGet && strings.Contains(r.URL.Path, "/aci/receipts/"):
		id := r.URL.Path[strings.LastIndex(r.URL.Path, "/")+1:]
		p.mu.Lock()
		pair, ok := p.saved[id]
		p.mu.Unlock()
		if !ok {
			http.NotFound(w, r)
			return
		}
		receipt := map[string]any{
			"api_version": "aci/1",
			"receipt_id":  id,
			"key_id":      "dstack-kms-receipt-ed25519-v1",
			"event_log": []map[string]any{
				{"type": "request.received", "body_hash": hashOf(pair[0]), "seq": 1},
				{"type": "response.returned", "body_hash": hashOf(pair[1]), "seq": 2},
			},
		}
		raw, _ := json.Marshal(receipt)
		canon, _ := jcs.Transform(raw)
		receipt["signature"] = hex.EncodeToString(ed25519.Sign(p.Priv, canon))
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(receipt)
	default:
		http.NotFound(w, r)
	}
}
