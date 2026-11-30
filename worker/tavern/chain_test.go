package tavern

import (
	"errors"
	"strings"
	"testing"
)

func TestParseInt64(t *testing.T) {
	if n, err := ParseInt64("(42 int64)\n"); err != nil || n != 42 {
		t.Fatalf("got %d %v", n, err)
	}
	for _, s := range []string{"", "42", `("42" string)`, "(x int64)"} {
		if _, err := ParseInt64(s); err == nil {
			t.Errorf("%q should fail", s)
		}
	}
}

func TestFreePriceRefusesWhatTheChainWouldRefuse(t *testing.T) {
	mind := func(extra string) string {
		return `{"id":2,"open":0,"ghost":false,"asleepSince":0` + extra + `,"services":[{"id":0,"price":20000,"live":true},{"id":1,"price":5000000,"live":true},{"id":2,"price":30000,"live":false}]}`
	}
	if p, err := FreePrice(mind(""), 0, 100_000); err != nil || p != 20000 {
		t.Fatalf("got %d %v", p, err)
	}
	cases := []struct {
		name string
		json string
		sid  int
		want string
	}{
		{"price above the free cap", mind(""), 1, "too pricey"},
		{"paused service", mind(""), 2, "not on offer"},
		{"missing service", mind(""), 7, "not on offer"},
		{"asleep", `{"asleepSince":5,"services":[{"id":0,"price":1,"live":true}]}`, 0, "asleep"},
		{"ghost", `{"ghost":true,"services":[{"id":0,"price":1,"live":true}]}`, 0, "asleep"},
		{"queue full", `{"open":20,"services":[{"id":0,"price":1,"live":true}]}`, 0, "20 jobs"},
	}
	for _, c := range cases {
		_, err := FreePrice(c.json, c.sid, 100_000)
		var r Refused
		if !errors.As(err, &r) || !strings.Contains(err.Error(), c.want) {
			t.Errorf("%s: got %v", c.name, err)
		}
		if !errors.Is(err, ErrNotSent) {
			t.Errorf("%s: a refusal before broadcast must be ErrNotSent", c.name)
		}
	}
	if _, err := FreePrice("{", 0, 100_000); !errors.Is(err, ErrNotSent) {
		t.Fatal("bad json should fail before broadcast")
	}
}
