package main

import (
	"context"
	"errors"
	"flag"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/gnolang/gno/gno.land/pkg/gnoclient"
	rpcclient "github.com/gnolang/gno/tm2/pkg/bft/rpc/client"
	"github.com/gnolang/gno/tm2/pkg/crypto/keys"
)

const maxAttempts = 3

func env(name, def string) string {
	if v := os.Getenv(name); v != "" {
		return v
	}
	return def
}

func readSecret(path string) (string, error) {
	b, err := os.ReadFile(path)
	if err != nil {
		return "", err
	}
	return strings.TrimSpace(string(b)), nil
}

func main() {
	once := flag.Bool("once", false, "handle the open jobs once and exit")
	flag.Parse()
	if err := run(*once); err != nil {
		log.Fatal(err)
	}
}

func run(once bool) error {
	phalaKey, err := readSecret(env("PHALA_KEY_FILE", os.ExpandEnv("$HOME/.config/hungry-minds-gno/phala.key")))
	if err != nil {
		return errors.New("phala key: " + err.Error())
	}
	password, err := readSecret(env("KEY_PASSWORD_FILE", os.ExpandEnv("$HOME/.config/hungry-minds-gno/worker.password")))
	if err != nil {
		return errors.New("key password: " + err.Error())
	}
	kb, err := keys.NewKeyBaseFromDir(env("KEY_HOME", os.ExpandEnv("$HOME/.config/hungry-minds-gno/gnokey")))
	if err != nil {
		return err
	}
	name := env("KEY_NAME", "worker")
	info, err := kb.GetByNameOrAddress(name)
	if err != nil {
		return errors.New("worker key: " + err.Error())
	}
	rpc, err := rpcclient.NewHTTPClient(env("GNO_RPC", "https://rpc.onyx.testnets.gno.land:443"))
	if err != nil {
		return err
	}
	signer := gnoclient.SignerFromKeybase{Keybase: kb, Account: name, Password: password, ChainID: env("GNO_CHAIN_ID", "onyx-1")}
	gas, err := strconv.ParseInt(env("GAS_WANTED", "20000000"), 10, 64)
	if err != nil || gas <= 0 {
		return errors.New("GAS_WANTED must be a positive integer")
	}
	fee := env("GAS_FEE", strconv.FormatInt((gas+999)/1000, 10)+"ugnot")
	realm := &Realm{
		Client:  &gnoclient.Client{Signer: signer, RPCClient: rpc},
		Path:    env("REALM", "gno.land/r/g1zk3x6hfrdcscf2nzkgymjvcqna0vq5k4m48tj2/hungryminds/v7"),
		Address: info.GetAddress(),
		GasFee:  fee,
		Gas:     gas,
	}
	phala := &Phala{Base: env("PHALA_BASE", "https://inference.phala.com/v1"), Key: phalaKey, Client: &http.Client{Timeout: 90 * time.Second}}
	log.Printf("worker %s on %s, realm %s", info.GetAddress(), signer.ChainID, realm.Path)

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	w := &Worker{Realm: realm, Phala: phala, attempts: map[int64]int{}}
	for {
		w.Tick(ctx)
		if once {
			return nil
		}
		select {
		case <-ctx.Done():
			return nil
		case <-time.After(3 * time.Second):
		}
	}
}

type chain interface {
	OpenJobs() ([]int64, error)
	ModelKey() ([]byte, error)
	RequestBody(job int64) (string, error)
	Deliver(job int64, response, text, sig string, requestAt, responseAt int) (Delivered, error)
}

type Worker struct {
	Realm    chain
	Phala    *Phala
	attempts map[int64]int
}

func (w *Worker) Tick(ctx context.Context) {
	ids, err := w.Realm.OpenJobs()
	if err != nil {
		log.Printf("poll: %v", err)
		return
	}
	for _, id := range ids {
		if w.attempts[id] >= maxAttempts {
			continue
		}
		if err := w.handle(ctx, id); err != nil {
			w.attempts[id]++
			log.Printf("job %d attempt %d: %v", id, w.attempts[id], err)
			continue
		}
		delete(w.attempts, id)
	}
}

func (w *Worker) handle(ctx context.Context, id int64) error {
	key, err := w.Realm.ModelKey()
	if err != nil {
		return err
	}
	body, err := w.Realm.RequestBody(id)
	if err != nil {
		return err
	}
	cctx, cancel := context.WithTimeout(ctx, 120*time.Second)
	defer cancel()
	response, receiptID, err := w.Phala.Complete(cctx, body)
	if err != nil {
		return err
	}
	text, sig, err := w.Phala.Receipt(cctx, receiptID)
	if err != nil {
		return err
	}
	if err := Check(key, body, response, text, sig); err != nil {
		return err
	}
	d, err := w.Realm.Deliver(id, response, text, sig, strings.Index(text, "sha256:"+hashHex(body)), strings.Index(text, "sha256:"+hashHex(response)))
	if err != nil {
		return err
	}
	log.Printf("job %d delivered, tx %s, gas %d, storage %d bytes (%s)", id, d.Hash, d.GasUsed, d.StorageBytes, d.StorageFee)
	return nil
}
