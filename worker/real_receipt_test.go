package main

import (
	"encoding/hex"
	"os"
	"testing"
)

const phalaReceiptKey = "c9bd1a9c235cfffbd07d71fb5d9ea5f51d50fe1edb937f1189ab0e771722f34e"

func TestARealPhalaReceiptVerifies(t *testing.T) {
	base := os.Getenv("HM_REAL_RECEIPT")
	if base == "" {
		base = "testdata/phala-receipt.json"
	}
	read := func(p string) string {
		b, err := os.ReadFile(p)
		if err != nil {
			t.Fatal(err)
		}
		return string(b)
	}
	text, sig, err := Canonical([]byte(read(base)))
	if err != nil {
		t.Fatal(err)
	}
	keyHex := os.Getenv("HM_MODEL_KEY")
	if keyHex == "" {
		keyHex = phalaReceiptKey
	}
	key, _ := hex.DecodeString(keyHex)
	if err := Check(key, read(base+".req"), read(base+".resp"), text, sig); err != nil {
		t.Fatal(err)
	}
}

func TestARealPhalaReceiptRejectsAnEditedResponse(t *testing.T) {
	raw, _ := os.ReadFile("testdata/phala-receipt.json")
	req, _ := os.ReadFile("testdata/phala-receipt.json.req")
	resp, _ := os.ReadFile("testdata/phala-receipt.json.resp")
	text, sig, err := Canonical(raw)
	if err != nil {
		t.Fatal(err)
	}
	key, _ := hex.DecodeString(phalaReceiptKey)
	if err := Check(key, string(req), string(resp)+" ", text, sig); err == nil {
		t.Fatal("an edited response must not verify")
	}
}
