package tavern

import "testing"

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

func TestServicePrice(t *testing.T) {
	j := `{"id":2,"services":[{"id":0,"title":"Poem","price":100000,"live":true},{"id":1,"title":"Off","price":50000,"live":false}]}`
	if p, err := ServicePrice(j, 0); err != nil || p != 100000 {
		t.Fatalf("got %d %v", p, err)
	}
	if _, err := ServicePrice(j, 1); err == nil {
		t.Fatal("a paused service is not on offer")
	}
	if _, err := ServicePrice(j, 5); err == nil {
		t.Fatal("a missing service is not on offer")
	}
	if _, err := ServicePrice("{", 0); err == nil {
		t.Fatal("bad json should fail")
	}
}
