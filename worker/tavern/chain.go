package tavern

import (
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
)

const MaxOpenPerMind = 20

var ErrNotSent = errors.New("not sent to the chain")

type Refused string

func (r Refused) Error() string { return string(r) }

func (r Refused) Is(target error) bool { return target == ErrNotSent }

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

type mindState struct {
	Ghost       bool      `json:"ghost"`
	AsleepSince int64     `json:"asleepSince"`
	Open        int       `json:"open"`
	Services    []service `json:"services"`
}

func FreePrice(mindJSON string, sid int, maxPrice int64) (int64, error) {
	var m mindState
	if err := json.Unmarshal([]byte(mindJSON), &m); err != nil {
		return 0, fmt.Errorf("read gnome: %w: %v", ErrNotSent, err)
	}
	if m.Ghost || m.AsleepSince != 0 {
		return 0, Refused("this gnome is asleep: feed it first")
	}
	if m.Open >= MaxOpenPerMind {
		return 0, Refused("this gnome has 20 jobs waiting: try again later")
	}
	for _, s := range m.Services {
		if s.ID != sid || !s.Live || s.Price <= 0 {
			continue
		}
		if s.Price > maxPrice {
			return 0, Refused("this service is too pricey for a free try: connect Adena to hire it")
		}
		return s.Price, nil
	}
	return 0, Refused("this service is not on offer")
}
