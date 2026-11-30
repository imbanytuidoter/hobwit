package tavern

import (
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
)

func ParseInt64(qeval string) (int64, error) {
	s := strings.TrimSpace(qeval)
	if !strings.HasPrefix(s, "(") || !strings.HasSuffix(s, " int64)") {
		return 0, fmt.Errorf("not an int64 result: %.80s", s)
	}
	return strconv.ParseInt(strings.TrimSuffix(strings.TrimPrefix(s, "("), " int64)"), 10, 64)
}

type service struct {
	ID    int   `json:"id"`
	Price int64 `json:"price"`
	Live  bool  `json:"live"`
}

func ServicePrice(mindJSON string, sid int) (int64, error) {
	var m struct {
		Services []service `json:"services"`
	}
	if err := json.Unmarshal([]byte(mindJSON), &m); err != nil {
		return 0, fmt.Errorf("read gnome: %w", err)
	}
	for _, s := range m.Services {
		if s.ID == sid && s.Live && s.Price > 0 {
			return s.Price, nil
		}
	}
	return 0, fmt.Errorf("this service is not on offer")
}
