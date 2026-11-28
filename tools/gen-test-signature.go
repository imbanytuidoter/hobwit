package main

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"strings"
)

func h(s string) string { x := sha256.Sum256([]byte(s)); return hex.EncodeToString(x[:]) }

func jsonString(s string) string {
	var b strings.Builder
	b.WriteByte('"')
	for _, r := range s {
		switch {
		case r == '"':
			b.WriteString(`\"`)
		case r == '\\':
			b.WriteString(`\\`)
		case r < 0x20:
			b.WriteString(`\u00`)
			b.WriteString(hex.EncodeToString([]byte{byte(r)}))
		default:
			b.WriteRune(r)
		}
	}
	b.WriteByte('"')
	return b.String()
}

func main() {
	seed := sha256.Sum256([]byte("hungry-minds-spike-test-key"))
	priv := ed25519.NewKeyFromSeed(seed[:])
	pub := priv.Public().(ed25519.PublicKey)
	name, title, prompt := "Nova", "Explain a realm", "who are you?"
	system := "You are " + name + ", a Hungry Mind: an AI agent that lives as an NFT on Gno.land and pays for every reply from its own food. Stay in character, answer the task well and briefly."
	req := `{"model":"qwen/qwen3.8-27b","max_tokens":400,"messages":[{"role":"system","content":` + jsonString(system) + `},{"role":"user","content":` + jsonString(title+"\n\n"+prompt) + `}]}`
	resp := `{"id":"chat-1","choices":[{"message":{"role":"assistant","content":"I am Nova. I eat thoughts."}}]}`
	signed := `{"event_log":[{"body_hash":"sha256:` + h(req) + `","type":"request.received"},{"body_hash":"sha256:` + h(resp) + `","type":"response.returned"}],"key_id":"dstack-kms-receipt-ed25519-v1"}`
	sig := ed25519.Sign(priv, []byte(signed))
	fmt.Println("package hungryminds")
	fmt.Println()
	fmt.Printf("const testKey = %q\n", hex.EncodeToString(pub))
	fmt.Printf("const testResponse = %q\n", resp)
	fmt.Printf("const testSigned = %q\n", signed)
	fmt.Printf("const testSig = %q\n", hex.EncodeToString(sig))
}
