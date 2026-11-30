package watch

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

var now = time.Date(2026, 12, 10, 12, 0, 0, 0, time.UTC)

func healthy() Snapshot {
	return Snapshot{
		Now:           now,
		Height:        10_000,
		JobBlocks:     600,
		OpenDeadlines: []int64{10_590},
		WorkerBalance: 20_000_000,
		TavernBalance: 30_000_000,
		KeyExpires:    time.Date(2026, 12, 24, 7, 21, 0, 0, time.UTC),
	}
}

func limits() Limits {
	return Limits{StuckBlocks: 60, MinWorker: 2_000_000, MinTavern: 3_000_000, KeyWarn: 7 * 24 * time.Hour}
}

func names(a []Alert) string {
	out := make([]string, 0, len(a))
	for _, x := range a {
		out = append(out, x.Name)
	}
	return strings.Join(out, ",")
}

func TestCheckHealthyHasNoAlerts(t *testing.T) {
	if a := Check(healthy(), limits()); len(a) != 0 {
		t.Fatalf("got %s", names(a))
	}
}

func TestCheckFlagsEachProblem(t *testing.T) {
	cases := []struct {
		name string
		edit func(*Snapshot)
		want string
	}{
		{"a job waits longer than the stuck window", func(s *Snapshot) { s.OpenDeadlines = []int64{10_590, 10_500} }, "HobwitWorkerStuck"},
		{"worker low on gas", func(s *Snapshot) { s.WorkerBalance = 1_000_000 }, "HobwitWorkerLowBalance"},
		{"free-try wallet low", func(s *Snapshot) { s.TavernBalance = 2_000_000 }, "HobwitTavernLowBalance"},
		{"receipt key expires within a week", func(s *Snapshot) { s.KeyExpires = now.Add(3 * 24 * time.Hour) }, "HobwitReceiptKeyExpiring"},
		{"receipt key already expired", func(s *Snapshot) { s.KeyExpires = now.Add(-time.Hour) }, "HobwitReceiptKeyExpiring"},
	}
	for _, c := range cases {
		s := healthy()
		c.edit(&s)
		if got := names(Check(s, limits())); got != c.want {
			t.Errorf("%s: got %q want %q", c.name, got, c.want)
		}
	}
}

func TestCheckIgnoresJobsPastTheirDeadline(t *testing.T) {
	s := healthy()
	s.OpenDeadlines = []int64{9_000}
	if a := Check(s, limits()); len(a) != 0 {
		t.Fatalf("a job past its deadline only waits for a refund, got %s", names(a))
	}
}

func TestCheckSkipsTheKeyWhenItsExpiryIsUnknown(t *testing.T) {
	s := healthy()
	s.KeyExpires = time.Time{}
	if a := Check(s, limits()); len(a) != 0 {
		t.Fatalf("got %s", names(a))
	}
}

func TestPushSendsAlertsToAlertmanager(t *testing.T) {
	var got []map[string]any
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/v2/alerts" || r.Header.Get("Content-Type") != "application/json" {
			t.Errorf("bad request %s %s", r.URL.Path, r.Header.Get("Content-Type"))
		}
		if err := json.NewDecoder(r.Body).Decode(&got); err != nil {
			t.Error(err)
		}
	}))
	defer srv.Close()
	err := Push(srv.URL+"/api/v2/alerts", []Alert{{Name: "HobwitWorkerStuck", Severity: "critical", Summary: "job waits <b>"}}, now, 15*time.Minute)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 1 {
		t.Fatalf("got %v", got)
	}
	labels := got[0]["labels"].(map[string]any)
	ann := got[0]["annotations"].(map[string]any)
	if labels["alertname"] != "HobwitWorkerStuck" || labels["instance"] != "hobwit" || ann["summary"] != "job waits &lt;b&gt;" || got[0]["endsAt"] != "2026-12-10T12:15:00Z" {
		t.Fatalf("got %v", got[0])
	}
}

func TestPushReportsAlertmanagerFailure(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusBadRequest) }))
	defer srv.Close()
	if err := Push(srv.URL, []Alert{{Name: "x", Severity: "warning"}}, now, time.Minute); err == nil {
		t.Fatal("a 400 from Alertmanager must be an error")
	}
}
