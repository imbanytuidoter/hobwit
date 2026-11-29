package main

import (
	"log"
	"net/http"
	"os"

	"hungryminds/worker/fake"
)

func main() {
	addr := "127.0.0.1:18990"
	if len(os.Args) > 1 {
		addr = os.Args[1]
	}
	log.Printf("fake phala on %s", addr)
	log.Fatal(http.ListenAndServe(addr, &fake.Phala{Priv: fake.TestKey(), Reply: os.Getenv("FAKE_REPLY")}))
}
