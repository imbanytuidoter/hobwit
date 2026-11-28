package main

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
)

func h(s string) string { x := sha256.Sum256([]byte(s)); return hex.EncodeToString(x[:]) }

func main() {
	seed := sha256.Sum256([]byte("hungry-minds-spike-test-key"))
	priv := ed25519.NewKeyFromSeed(seed[:])
	pub := priv.Public().(ed25519.PublicKey)
	req := `{"model":"qwen/qwen3.8-27b","messages":[{"role":"system","content":"You are Nova, a Hungry Mind. Answer in character, briefly."},{"role":"user","content":"who are you?"}]}`
	resp := `{"id":"chat-1","choices":[{"message":{"role":"assistant","content":"I am Nova. I eat thoughts."}}]}`
	signed := `{"event_log":[{"body_hash":"sha256:` + h(req) + `","type":"request.received"},{"body_hash":"sha256:` + h(resp) + `","type":"response.returned"}],"key_id":"dstack-kms-receipt-ed25519-v1"}`
	sig := ed25519.Sign(priv, []byte(signed))
	fmt.Printf("const testKey = %q\n", hex.EncodeToString(pub))
	fmt.Printf("const testResponse = %q\n", resp)
	fmt.Printf("const testSigned = %q\n", signed)
	fmt.Printf("const testSig = %q\n", hex.EncodeToString(sig))
}
