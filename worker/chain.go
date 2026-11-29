package main

import (
	"encoding/hex"
	"errors"
	"fmt"
	"strconv"
	"strings"

	"github.com/gnolang/gno/gno.land/pkg/gnoclient"
	"github.com/gnolang/gno/gno.land/pkg/keyscli"
	"github.com/gnolang/gno/gno.land/pkg/sdk/vm"
	"github.com/gnolang/gno/tm2/pkg/crypto"
)

type Realm struct {
	Client  *gnoclient.Client
	Path    string
	Address crypto.Address
	GasFee  string
	Gas     int64
}

func unquote(qeval string) (string, error) {
	s := strings.TrimSpace(qeval)
	if !strings.HasPrefix(s, "(") || !strings.HasSuffix(s, " string)") {
		return "", fmt.Errorf("unexpected qeval result: %s", clip(s, 120))
	}
	return strconv.Unquote(strings.TrimSuffix(strings.TrimPrefix(s, "("), " string)"))
}

func (r *Realm) eval(expr string) (string, error) {
	out, _, err := r.Client.QEval(r.Path, expr)
	if err != nil {
		return "", fmt.Errorf("qeval %s: %w", expr, err)
	}
	return unquote(out)
}

func (r *Realm) OpenJobs() ([]int64, error) {
	s, err := r.eval("OpenJobs(20)")
	if err != nil {
		return nil, err
	}
	if s == "" {
		return nil, nil
	}
	var ids []int64
	for _, part := range strings.Split(s, ",") {
		id, err := strconv.ParseInt(part, 10, 64)
		if err != nil {
			return nil, fmt.Errorf("bad job id %q", part)
		}
		ids = append(ids, id)
	}
	return ids, nil
}

func (r *Realm) RequestBody(job int64) (string, error) {
	return r.eval(fmt.Sprintf("RequestBody(%d)", job))
}

func (r *Realm) ModelKey() ([]byte, error) {
	s, err := r.eval("ModelKey()")
	if err != nil {
		return nil, err
	}
	return hex.DecodeString(s)
}

type Delivered struct {
	Hash         string
	GasUsed      int64
	StorageBytes int64
	StorageFee   string
}

func (r *Realm) Deliver(job int64, response, text, sig string, requestAt, responseAt int) (Delivered, error) {
	acc, _, err := r.Client.QueryAccount(r.Address)
	if err != nil {
		return Delivered{}, fmt.Errorf("account: %w", err)
	}
	cfg := gnoclient.BaseTxCfg{GasFee: r.GasFee, GasWanted: r.Gas, AccountNumber: acc.AccountNumber, SequenceNumber: acc.Sequence}
	msg := vm.MsgCall{Caller: r.Address, PkgPath: r.Path, Func: "Deliver", Args: []string{strconv.FormatInt(job, 10), response, text, sig, strconv.Itoa(requestAt), strconv.Itoa(responseAt)}}
	res, err := r.Client.Call(cfg, msg)
	if err != nil {
		return Delivered{}, fmt.Errorf("deliver %d: %w", job, err)
	}
	if res.CheckTx.IsErr() {
		return Delivered{}, errors.New("deliver check: " + clip(res.CheckTx.Log, 300))
	}
	if res.DeliverTx.IsErr() {
		return Delivered{}, errors.New("deliver: " + clip(res.DeliverTx.Log, 300))
	}
	bytes, fee, _ := keyscli.GetStorageInfo(res.DeliverTx.Events)
	return Delivered{Hash: hex.EncodeToString(res.Hash), GasUsed: res.DeliverTx.GasUsed, StorageBytes: bytes, StorageFee: fee.String()}, nil
}
