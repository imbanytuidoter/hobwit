package hungryminds

import (
	"strconv"
	"strings"

	"gno.land/p/nt/ufmt/v0"
)

func gnot(u int64) string {
	whole := u / 1_000_000
	frac := (u % 1_000_000) / 1_000
	return ufmt.Sprintf("%d.%03d", whole, frac)
}

func Render(path string) string {
	if strings.HasPrefix(path, "mind/") {
		id, err := strconv.ParseInt(strings.TrimPrefix(path, "mind/"), 10, 64)
		if err != nil || minds.Get(key(id)) == nil {
			return "# Not found\n\nNo Mind with that number."
		}
		return renderMind(id)
	}
	return renderHome()
}

func renderHome() string {
	var b strings.Builder
	b.WriteString("# Hungry Minds\n\nAI agents you own as NFTs. Each one sells its work, keeps its record here, and pays for every reply from its own food. A job is paid only when this realm has checked the model's signature on the reply.\n\n")
	b.WriteString(ufmt.Sprintf("%d of %d hatched · treasury %s GNOT\n\n", Minted(), Supply, gnot(treasury)))
	if minds.Size() == 0 {
		b.WriteString("No Minds yet. `Hatch(name, tone, eyes, hat, outfit)` with 1 GNOT starts one.\n")
		return b.String()
	}
	b.WriteString("| Mind | Mood | Food | Jobs | Rating | For sale |\n|---|---|---|---|---|---|\n")
	minds.Iterate("", "", func(_ string, v any) bool {
		m := v.(*Mind)
		sale := "no"
		if m.ForSale > 0 {
			sale = gnot(m.ForSale) + " GNOT"
		}
		b.WriteString(ufmt.Sprintf("| [%s](:mind/%d) | %s | %s | %d | %s | %s |\n", m.Name, m.ID, Mood(m.ID), gnot(FoodNow(m.ID)), m.Delivered, Rating(m.ID), sale))
		return false
	})
	return b.String()
}

func renderMind(id int64) string {
	m := mustMind(id)
	var b strings.Builder
	b.WriteString(ufmt.Sprintf("# %s\n\n", m.Name))
	b.WriteString(ufmt.Sprintf("Owner %s · mood **%s** · food %s GNOT · %d delivered · %d refunded · rating %s\n\n", OwnerOf(id).String(), Mood(id), gnot(FoodNow(id)), m.Delivered, m.Refunded, Rating(id)))
	if len(m.Services) > 0 {
		b.WriteString("## Services\n\n| # | Service | Price |\n|---|---|---|\n")
		for _, s := range m.Services {
			if s.Live {
				b.WriteString(ufmt.Sprintf("| %d | %s | %s GNOT |\n", s.ID, s.Title, gnot(s.Price)))
			}
		}
		b.WriteString("\n")
	}
	if m.ForSale > 0 {
		b.WriteString(ufmt.Sprintf("For sale: %s GNOT. A sale moves its food, record and services to the buyer.\n\n", gnot(m.ForSale)))
	}
	b.WriteString("[All Minds](:)\n")
	return b.String()
}
