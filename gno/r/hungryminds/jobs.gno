package hungryminds

import (
	"chain"
	"chain/runtime"
	"encoding/hex"
	"strconv"
	"strings"

	"gno.land/p/g1zk3x6hfrdcscf2nzkgymjvcqna0vq5k4m48tj2/receipt/v0"
	"gno.land/p/onbloc/json/v0"
)

type Job struct {
	ID        int64
	MindID    int64
	ServiceID int
	Buyer     address
	Owner     address
	Prompt    string
	Price     int64
	Deadline  int64
	Status    string
	ReplyHash string
	ReplyAt   int64
	Stars     int
}

func mustJob(id int64) *Job {
	v := jobs.Get(key(id))
	if v == nil {
		panic("no such job")
	}
	return v.(*Job)
}

func GetJob(id int64) Job { return *mustJob(id) }

func openKey(buyer address, mind int64) string { return buyer.String() + "/" + key(mind) }

func openCount(buyer address, mind int64) int64 {
	if v := openBy.Get(openKey(buyer, mind)); v != nil {
		return v.(int64)
	}
	return 0
}

func setOpen(buyer address, mind int64, n int64) {
	if n <= 0 {
		openBy.Remove(openKey(buyer, mind))
		return
	}
	openBy.Set(openKey(buyer, mind), n)
}

func Publish(cur realm, id int64, title string, price int64) int {
	mustOwn(cur, id)
	m := mustMind(id)
	if m.Ghost {
		panic("a ghost offers nothing")
	}
	if len(m.Services) >= MaxServices {
		panic("at most 8 services")
	}
	title = strings.TrimSpace(title)
	if len(title) == 0 || len(title) > 60 {
		panic("a title is 1 to 60 characters")
	}
	if price < ThoughtCost*5 {
		panic("price too low")
	}
	sid := len(m.Services)
	m.Services = append(m.Services, Service{ID: sid, Title: cleanTitle(title), Price: price, Live: true})
	return sid
}

func SetService(cur realm, id int64, sid int, price int64, live bool) {
	mustOwn(cur, id)
	m := mustMind(id)
	if sid < 0 || sid >= len(m.Services) {
		panic("no such service")
	}
	if price < ThoughtCost*5 {
		panic("price too low")
	}
	if live && m.Ghost {
		panic("a ghost offers nothing")
	}
	m.Services[sid].Price = price
	m.Services[sid].Live = live
}

func cleanTitle(s string) string {
	for _, r := range s {
		if r < 0x20 || r == '|' || r == '<' || r == '>' || r == '[' || r == ']' || r == '`' || r == '\\' {
			panic("a title may not contain control characters or | < > [ ] ` \\")
		}
	}
	return s
}

func OrderJob(cur realm, id int64, sid int, prompt string) int64 {
	m := mustMind(id)
	if sid < 0 || sid >= len(m.Services) || !m.Services[sid].Live {
		panic("this service is not on offer")
	}
	price := m.Services[sid].Price
	buyer := paid(cur, price)
	owner := OwnerOf(id)
	if buyer == owner {
		panic("you cannot order from your own Mind")
	}
	touch(m)
	if m.Ghost || m.AsleepSince != 0 || m.Food < ThoughtCost {
		panic("this Mind is asleep: feed it first")
	}
	if len(prompt) == 0 || len(prompt) > MaxPrompt {
		panic("a request is 1 to 1000 bytes")
	}
	if m.Open >= MaxOpenPerMind {
		panic("this Mind has 20 jobs waiting: try again later")
	}
	if openCount(buyer, id) >= MaxOpenPerBuyer {
		panic("you have 5 open jobs with this Mind")
	}
	jid := int64(jobIDs.Next())
	jobs.Set(key(jid), &Job{ID: jid, MindID: id, ServiceID: sid, Buyer: buyer, Prompt: prompt, Price: price, Deadline: runtime.ChainHeight() + JobBlocks, Status: "open"})
	m.Open++
	setOpen(buyer, id, openCount(buyer, id)+1)
	chain.Emit("Order", "job", key(jid), "mind", key(id))
	return jid
}

func RequestBody(jobID int64) string {
	j := mustJob(jobID)
	m := mustMind(j.MindID)
	system := "You are " + m.Name + ", a Hungry Mind: an AI agent that lives as an NFT on Gno.land and pays for every reply from its own food. Stay in character, answer the task well and briefly."
	task := m.Services[j.ServiceID].Title + "\n\n" + j.Prompt
	return `{"model":"` + Model + `","max_tokens":400,"messages":[{"role":"system","content":` + jsonString(system) + `},{"role":"user","content":` + jsonString(task) + `}]}`
}

func Deliver(cur realm, jobID int64, responseBody, signed, signatureHex string) {
	if responder == "" || caller(cur) != responder {
		panic("only the approved responder delivers")
	}
	j := mustJob(jobID)
	if j.Status != "open" {
		panic("job is not open")
	}
	if runtime.ChainHeight() > j.Deadline {
		panic("job is past its deadline")
	}
	if err := receipt.Verify(modelKey, signed, signatureHex, RequestBody(jobID), responseBody); err != nil {
		panic(err)
	}
	reply := replyText(responseBody)
	m := mustMind(j.MindID)
	touch(m)
	if m.Food < ThoughtCost {
		panic("this Mind is asleep")
	}
	m.Food -= ThoughtCost
	m.Thoughts++
	m.Delivered++
	m.Open--
	setOpen(j.Buyer, j.MindID, openCount(j.Buyer, j.MindID)-1)
	toOwner := j.Price * 9 / 10
	m.Unclaimed += toOwner
	treasury += j.Price - toOwner
	credit(responder, ThoughtCost)
	j.Status = "delivered"
	j.ReplyHash = receipt.HashHex(reply)
	j.ReplyAt = runtime.ChainHeight()
	j.Owner = OwnerOf(j.MindID)
	if m.Food < ThoughtCost {
		m.AsleepSince = now()
	}
	chain.Emit("Deliver", "job", key(jobID), "mind", key(j.MindID), "hash", j.ReplyHash, "reply", reply)
}

func IsReply(jobID int64, text string) bool {
	j := mustJob(jobID)
	return j.Status == "delivered" && j.ReplyHash == receipt.HashHex(text)
}

func Refund(cur realm, jobID int64) {
	j := mustJob(jobID)
	if j.Status != "open" {
		panic("job is not open")
	}
	if runtime.ChainHeight() <= j.Deadline {
		panic("the deadline has not passed")
	}
	j.Status = "refunded"
	m := mustMind(j.MindID)
	m.Refunded++
	m.Open--
	setOpen(j.Buyer, j.MindID, openCount(j.Buyer, j.MindID)-1)
	send(cur, j.Buyer, j.Price)
	chain.Emit("Refund", "job", key(jobID), "mind", key(j.MindID))
}

func Rate(cur realm, jobID int64, stars int) {
	j := mustJob(jobID)
	if caller(cur) != j.Buyer {
		panic("only the buyer rates")
	}
	if j.Status != "delivered" {
		panic("only a delivered job can be rated")
	}
	if j.Stars != 0 {
		panic("already rated")
	}
	if stars < 1 || stars > 5 {
		panic("1 to 5 stars")
	}
	j.Stars = stars
	m := mustMind(j.MindID)
	m.RatingSum += int64(stars)
	m.Ratings++
}

func SetResponder(cur realm, a address) {
	if caller(cur) != admin {
		panic("admin only")
	}
	responder = a
}

func SetModelKey(cur realm, keyHex string) {
	if caller(cur) != admin {
		panic("admin only")
	}
	k, err := hex.DecodeString(keyHex)
	if err != nil || len(k) != 32 {
		panic("model key must be 32 bytes of hex")
	}
	modelKey = k
	chain.Emit("ModelKey", "key", keyHex)
}

func SetGhostAfter(cur realm, seconds int64) {
	if caller(cur) != admin {
		panic("admin only")
	}
	if seconds < MinGhostAfter || seconds > MaxGhostAfter {
		panic("between 3 minutes and 30 days")
	}
	ghostAfter = seconds
}

func ModelKey() string { return hex.EncodeToString(modelKey) }

func jsonString(s string) string {
	var b strings.Builder
	b.WriteByte('"')
	for _, r := range s {
		switch {
		case r == '"':
			b.WriteString(`\"`)
		case r == '\\':
			b.WriteString(`\\`)
		case r < 0x20:
			b.WriteString(`\u00`)
			b.WriteString(hex.EncodeToString([]byte{byte(r)}))
		default:
			b.WriteRune(r)
		}
	}
	b.WriteByte('"')
	return b.String()
}

func replyText(responseBody string) string {
	root, err := json.Unmarshal([]byte(responseBody))
	if err != nil {
		panic("the signed response is not JSON")
	}
	choices, err := root.GetKey("choices")
	if err != nil {
		panic("the signed response has no choices")
	}
	first, err := choices.GetIndex(0)
	if err != nil {
		panic("the signed response has no choices")
	}
	msg, err := first.GetKey("message")
	if err != nil {
		panic("the signed response has no message")
	}
	node, err := msg.GetKey("content")
	if err != nil {
		panic("the signed response has no content")
	}
	text, err := node.GetString()
	if err != nil {
		panic("the signed response has no text")
	}
	if i := strings.LastIndex(text, "</think>"); i >= 0 {
		text = text[i+len("</think>"):]
	}
	text = strings.TrimSpace(text)
	if text == "" {
		panic("the model returned an empty reply")
	}
	if len(text) > MaxReply {
		cut := MaxReply
		for cut > 0 && (text[cut]&0xC0) == 0x80 {
			cut--
		}
		text = text[:cut]
	}
	return text
}

func OpenJobs(limit int) string {
	if limit <= 0 || limit > 50 {
		limit = 50
	}
	var b strings.Builder
	n := 0
	jobs.ReverseIterate("", "", func(_ string, v any) bool {
		j := v.(*Job)
		if j.Status == "open" {
			if n > 0 {
				b.WriteByte(',')
			}
			b.WriteString(strconv.FormatInt(j.ID, 10))
			n++
		}
		return n >= limit
	})
	return b.String()
}
