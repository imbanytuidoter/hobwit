package main

import (
	"context"
	"encoding/hex"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"strings"
	"time"
)

func main() {
	key, err := os.ReadFile(os.ExpandEnv("$HOME/.config/hungry-minds-gno/phala.key"))
	if err != nil {
		log.Fatal(err)
	}
	pub, err := hex.DecodeString(os.Args[1])
	if err != nil {
		log.Fatal(err)
	}
	base := "https://inference.phala.com/v1"
	auth := "Bearer " + strings.TrimSpace(string(key))
	client := &http.Client{Timeout: 120 * time.Second}
	body := `{"model":"qwen/qwen3.8-27b","max_tokens":400,"messages":[{"role":"system","content":"You are Nova, a Hungry Mind. Answer briefly."},{"role":"user","content":"Explain a realm\n\nwhat is a realm on gno.land? one sentence"}]}`
	ctx := context.Background()
	req, _ := http.NewRequestWithContext(ctx, http.MethodPost, base+"/chat/completions", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", auth)
	res, err := client.Do(req)
	if err != nil {
		log.Fatal(err)
	}
	resp, _ := io.ReadAll(res.Body)
	res.Body.Close()
	fmt.Println("status", res.StatusCode)
	for k, v := range res.Header {
		if strings.Contains(strings.ToLower(k), "receipt") || strings.Contains(strings.ToLower(k), "signature") || strings.Contains(strings.ToLower(k), "attest") {
			fmt.Println("header", k, v)
		}
	}
	fmt.Println("response", string(resp))
	os.WriteFile(os.Args[2]+".req", []byte(body), 0o600)
	os.WriteFile(os.Args[2]+".resp", resp, 0o600)
	id := res.Header.Get("X-Receipt-Id")
	if id == "" {
		return
	}
	time.Sleep(time.Second)
	req, _ = http.NewRequestWithContext(ctx, http.MethodGet, base+"/aci/receipts/"+id, nil)
	req.Header.Set("Authorization", auth)
	res, err = client.Do(req)
	if err != nil {
		log.Fatal(err)
	}
	raw, _ := io.ReadAll(res.Body)
	res.Body.Close()
	fmt.Println("receipt status", res.StatusCode)
	os.WriteFile(os.Args[2], raw, 0o600)
	fmt.Println("receipt", string(raw))
	_ = pub
}
