package watch

import (
	"bytes"
	"encoding/json"
	"fmt"
	"html"
	"net/http"
	"time"
)

type Snapshot struct {
	Now           time.Time
	Height        int64
	JobBlocks     int64
	OpenDeadlines []int64
	WorkerBalance int64
	TavernBalance int64
	KeyExpires    time.Time
}

type Limits struct {
	StuckBlocks int64
	MinWorker   int64
	MinTavern   int64
	KeyWarn     time.Duration
}

type Alert struct {
	Name     string
	Severity string
	Summary  string
}

func gnot(ugnot int64) string { return fmt.Sprintf("%.2f GNOT", float64(ugnot)/1e6) }

func oldestWait(s Snapshot) int64 {
	var oldest int64
	for _, d := range s.OpenDeadlines {
		if s.Height > d {
			continue
		}
		if wait := s.Height - (d - s.JobBlocks); wait > oldest {
			oldest = wait
		}
	}
	return oldest
}

func Check(s Snapshot, l Limits) []Alert {
	var out []Alert
	if wait := oldestWait(s); wait > l.StuckBlocks {
		out = append(out, Alert{"HobwitWorkerStuck", "critical", fmt.Sprintf("A paid job has waited %d blocks for a reply (%d open). Check hungry-minds-gno-worker and the Phala balance.", wait, len(s.OpenDeadlines))})
	}
	if s.WorkerBalance < l.MinWorker {
		out = append(out, Alert{"HobwitWorkerLowBalance", "warning", "The worker has " + gnot(s.WorkerBalance) + " for gas. Top it up from the faucet or call Withdraw."})
	}
	if s.TavernBalance < l.MinTavern {
		out = append(out, Alert{"HobwitTavernLowBalance", "warning", "The free-try wallet has " + gnot(s.TavernBalance) + ". Free tries will start failing."})
	}
	if !s.KeyExpires.IsZero() && s.KeyExpires.Sub(s.Now) < l.KeyWarn {
		out = append(out, Alert{"HobwitReceiptKeyExpiring", "critical", "The Phala receipt key expires " + s.KeyExpires.UTC().Format("2006-01-02 15:04 UTC") + ". Rotate it with SetModelKey or deliveries will fail."})
	}
	return out
}

type amAlert struct {
	Labels      map[string]string `json:"labels"`
	Annotations map[string]string `json:"annotations"`
	EndsAt      string            `json:"endsAt"`
}

func Push(url string, alerts []Alert, now time.Time, ttl time.Duration) error {
	ends := now.Add(ttl).UTC().Format(time.RFC3339)
	body := make([]amAlert, 0, len(alerts))
	for _, a := range alerts {
		body = append(body, amAlert{
			Labels:      map[string]string{"alertname": a.Name, "severity": a.Severity, "instance": "hobwit", "category": "product"},
			Annotations: map[string]string{"summary": html.EscapeString(a.Summary)},
			EndsAt:      ends,
		})
	}
	raw, err := json.Marshal(body)
	if err != nil {
		return fmt.Errorf("encode alerts: %w", err)
	}
	client := &http.Client{Timeout: 10 * time.Second}
	res, err := client.Post(url, "application/json", bytes.NewReader(raw))
	if err != nil {
		return fmt.Errorf("alertmanager: %w", err)
	}
	defer res.Body.Close()
	if res.StatusCode >= 300 {
		return fmt.Errorf("alertmanager: HTTP %d", res.StatusCode)
	}
	return nil
}
