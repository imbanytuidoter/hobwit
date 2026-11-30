package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"log"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"

	rpcclient "github.com/gnolang/gno/tm2/pkg/bft/rpc/client"

	"hungryminds/worker/watch"
)

type chain struct {
	rpc   *rpcclient.RPCClient
	realm string
}

func (c chain) query(path, data string) (string, error) {
	res, err := c.rpc.ABCIQuery(context.Background(), path, []byte(data))
	if err != nil {
		return "", fmt.Errorf("%s: %w", path, err)
	}
	if res.Response.Error != nil {
		return "", fmt.Errorf("%s: %s", path, res.Response.Log)
	}
	return string(res.Response.Data), nil
}

func (c chain) eval(expr string) (string, error) {
	return c.query("vm/qeval", c.realm+"."+expr)
}

func (c chain) evalString(expr string) (string, error) {
	raw, err := c.eval(expr)
	if err != nil {
		return "", err
	}
	s := strings.TrimSpace(raw)
	if !strings.HasPrefix(s, "(") || !strings.HasSuffix(s, " string)") {
		return "", fmt.Errorf("%s: unexpected result %.80s", expr, s)
	}
	return strconv.Unquote(strings.TrimSuffix(strings.TrimPrefix(s, "("), " string)"))
}

var ugnot = regexp.MustCompile(`(\d+)ugnot`)

func (c chain) balance(addr string) (int64, error) {
	raw, err := c.query("bank/balances/"+addr, "")
	if err != nil {
		return 0, err
	}
	m := ugnot.FindStringSubmatch(raw)
	if m == nil {
		return 0, nil
	}
	return strconv.ParseInt(m[1], 10, 64)
}

func snapshot(c chain, tavernAddr string, keyExpires time.Time) (watch.Snapshot, error) {
	econJSON, err := c.evalString("EconomyJSON()")
	if err != nil {
		return watch.Snapshot{}, err
	}
	var econ struct {
		Height    int64  `json:"height"`
		JobBlocks int64  `json:"jobBlocks"`
		Responder string `json:"responder"`
	}
	if err := json.Unmarshal([]byte(econJSON), &econ); err != nil {
		return watch.Snapshot{}, fmt.Errorf("economy: %w", err)
	}
	open, err := c.evalString("OpenJobs(50)")
	if err != nil {
		return watch.Snapshot{}, err
	}
	var deadlines []int64
	for _, id := range strings.Split(open, ",") {
		if id = strings.TrimSpace(id); id == "" {
			continue
		}
		jobJSON, err := c.evalString("JobJSON(" + id + ")")
		if err != nil {
			return watch.Snapshot{}, err
		}
		var j struct {
			Deadline int64 `json:"deadline"`
		}
		if err := json.Unmarshal([]byte(jobJSON), &j); err != nil {
			return watch.Snapshot{}, fmt.Errorf("job %s: %w", id, err)
		}
		deadlines = append(deadlines, j.Deadline)
	}
	worker, err := c.balance(econ.Responder)
	if err != nil {
		return watch.Snapshot{}, err
	}
	tav, err := c.balance(tavernAddr)
	if err != nil {
		return watch.Snapshot{}, err
	}
	return watch.Snapshot{Now: time.Now(), Height: econ.Height, JobBlocks: econ.JobBlocks, OpenDeadlines: deadlines, WorkerBalance: worker, TavernBalance: tav, KeyExpires: keyExpires}, nil
}

func env(k, d string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return d
}

func run(dry bool) error {
	var keyExpires time.Time
	if v := os.Getenv("RECEIPT_KEY_EXPIRES"); v != "" {
		t, err := time.Parse(time.RFC3339, v)
		if err != nil {
			return fmt.Errorf("RECEIPT_KEY_EXPIRES: %w", err)
		}
		keyExpires = t
	}
	tavernAddr := os.Getenv("TAVERN_ADDRESS")
	if tavernAddr == "" {
		return errors.New("TAVERN_ADDRESS is required")
	}
	rpc, err := rpcclient.NewHTTPClient(env("GNO_RPC", "https://rpc.onyx.testnets.gno.land:443"), rpcclient.WithRequestTimeout(20*time.Second))
	if err != nil {
		return fmt.Errorf("rpc: %w", err)
	}
	c := chain{rpc: rpc, realm: env("REALM", "gno.land/r/g1zk3x6hfrdcscf2nzkgymjvcqna0vq5k4m48tj2/hungryminds/v7")}
	limits := watch.Limits{StuckBlocks: 60, MinWorker: 2_000_000, MinTavern: 3_000_000, KeyWarn: 7 * 24 * time.Hour}
	alerts := []watch.Alert{}
	s, err := snapshot(c, tavernAddr, keyExpires)
	if err != nil {
		alerts = append(alerts, watch.Alert{Name: "HobwitChainUnreadable", Severity: "warning", Summary: "The watcher could not read the realm: " + err.Error()})
	} else {
		alerts = watch.Check(s, limits)
		log.Printf("watch: height %d, %d open, worker %d, tavern %d", s.Height, len(s.OpenDeadlines), s.WorkerBalance, s.TavernBalance)
	}
	for _, a := range alerts {
		log.Printf("watch: %s %s: %s", a.Severity, a.Name, a.Summary)
	}
	if dry || len(alerts) == 0 {
		return nil
	}
	return watch.Push(env("ALERTMANAGER", "http://127.0.0.1:9093/api/v2/alerts"), alerts, time.Now(), 15*time.Minute)
}

func main() {
	dry := flag.Bool("dry-run", false, "print alerts without sending them")
	flag.Parse()
	if err := run(*dry); err != nil {
		log.Fatal(err)
	}
}
