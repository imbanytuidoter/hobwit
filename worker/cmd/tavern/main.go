package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/gnolang/gno/gno.land/pkg/gnoclient"
	"github.com/gnolang/gno/gno.land/pkg/sdk/vm"
	rpcclient "github.com/gnolang/gno/tm2/pkg/bft/rpc/client"
	"github.com/gnolang/gno/tm2/pkg/crypto"
	"github.com/gnolang/gno/tm2/pkg/crypto/keys"
	"github.com/gnolang/gno/tm2/pkg/std"

	"hungryminds/worker/tavern"
)

const maxFreePrice int64 = 100_000

type chainOrderer struct {
	turn   chan struct{}
	client *gnoclient.Client
	path   string
	addr   crypto.Address
	gas    int64
	fee    string
}

func unquote(qeval string) (string, error) {
	s := strings.TrimSpace(qeval)
	if !strings.HasPrefix(s, "(") || !strings.HasSuffix(s, " string)") {
		return "", fmt.Errorf("unexpected result: %.80s", s)
	}
	return strconv.Unquote(strings.TrimSuffix(strings.TrimPrefix(s, "("), " string)"))
}

func notSent(what string, err error) error {
	return fmt.Errorf("%s: %w: %v", what, tavern.ErrNotSent, err)
}

func (c *chainOrderer) Order(ctx context.Context, o tavern.Order) (int64, error) {
	select {
	case c.turn <- struct{}{}:
	case <-ctx.Done():
		return 0, notSent("wait for turn", ctx.Err())
	}
	defer func() { <-c.turn }()
	raw, _, err := c.client.QEval(c.path, fmt.Sprintf("MindJSON(%d)", o.Mind))
	if err != nil {
		return 0, notSent(fmt.Sprintf("read gnome %d", o.Mind), err)
	}
	mind, err := unquote(raw)
	if err != nil {
		return 0, notSent(fmt.Sprintf("read gnome %d", o.Mind), err)
	}
	price, err := tavern.FreePrice(mind, o.Service, maxFreePrice)
	if err != nil {
		return 0, err
	}
	rawFee, _, err := c.client.QEval(c.path, "DeliveryFee()")
	if err != nil {
		return 0, notSent("read delivery fee", err)
	}
	fee, err := tavern.ParseInt64(rawFee)
	if err != nil {
		return 0, notSent("read delivery fee", err)
	}
	acc, _, err := c.client.QueryAccount(c.addr)
	if err != nil {
		return 0, notSent("account", err)
	}
	if ctx.Err() != nil {
		return 0, notSent("visitor left", ctx.Err())
	}
	cfg := gnoclient.BaseTxCfg{GasFee: c.fee, GasWanted: c.gas, AccountNumber: acc.AccountNumber, SequenceNumber: acc.Sequence}
	msg := vm.MsgCall{
		Caller:  c.addr,
		PkgPath: c.path,
		Func:    "OrderJob",
		Args:    []string{strconv.FormatInt(o.Mind, 10), strconv.Itoa(o.Service), o.Prompt},
		Send:    std.Coins{std.NewCoin("ugnot", price+fee)},
	}
	res, err := c.client.Call(cfg, msg)
	if err != nil {
		return 0, fmt.Errorf("order: %w", err)
	}
	if res.CheckTx.IsErr() {
		return 0, notSent("order check", errors.New(res.CheckTx.Log))
	}
	if res.DeliverTx.IsErr() {
		return 0, errors.New("order: " + res.DeliverTx.Log)
	}
	return tavern.ParseInt64(string(res.DeliverTx.Data))
}

func env(k, d string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return d
}

func run() error {
	pw, err := os.ReadFile(env("TAVERN_PASSWORD_FILE", os.ExpandEnv("$HOME/.config/hungry-minds-gno/tavern.password")))
	if err != nil {
		return fmt.Errorf("tavern key password: %w", err)
	}
	kb, err := keys.NewKeyBaseFromDir(env("KEY_HOME", os.ExpandEnv("$HOME/.config/hungry-minds-gno/tavern-keys")))
	if err != nil {
		return fmt.Errorf("keybase: %w", err)
	}
	name := env("TAVERN_KEY_NAME", "tavern")
	info, err := kb.GetByNameOrAddress(name)
	if err != nil {
		return fmt.Errorf("tavern key: %w", err)
	}
	rpc, err := rpcclient.NewHTTPClient(env("GNO_RPC", "https://rpc.onyx.testnets.gno.land:443"), rpcclient.WithRequestTimeout(30*time.Second))
	if err != nil {
		return fmt.Errorf("rpc: %w", err)
	}
	signer := gnoclient.SignerFromKeybase{Keybase: kb, Account: name, Password: strings.TrimSpace(string(pw)), ChainID: env("GNO_CHAIN_ID", "onyx-1")}
	daily, err := strconv.Atoi(env("TAVERN_DAILY", "30"))
	if err != nil || daily < 1 {
		return errors.New("TAVERN_DAILY must be a positive integer")
	}
	orderer := &chainOrderer{
		turn:   make(chan struct{}, 1),
		client: &gnoclient.Client{Signer: signer, RPCClient: rpc},
		path:   env("REALM", "gno.land/r/g1zk3x6hfrdcscf2nzkgymjvcqna0vq5k4m48tj2/hungryminds/v7"),
		addr:   info.GetAddress(),
		gas:    40_000_000,
		fee:    "40000ugnot",
	}
	h := &tavern.Handler{Orderer: orderer, Limiter: tavern.NewLimiter(10*time.Minute, daily, time.Now), Wallet: info.GetAddress().String()}
	mux := http.NewServeMux()
	mux.Handle("/api/try", http.TimeoutHandler(h, 50*time.Second, `{"error":"the testnet is slow right now: try again in a minute"}`))
	srv := &http.Server{Addr: env("TAVERN_ADDR", "127.0.0.1:3221"), Handler: mux, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 60 * time.Second}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	go func() {
		<-ctx.Done()
		shut, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := srv.Shutdown(shut); err != nil {
			log.Printf("tavern: shutdown: %v", err)
		}
	}()
	log.Printf("tavern: demo wallet %s on %s, %d free tries a day", info.GetAddress(), srv.Addr, daily)
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}
