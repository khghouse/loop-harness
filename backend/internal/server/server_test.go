package server_test

import (
	"bytes"
	"log"
	"net/http"
	"os"
	"strings"
	"testing"
)

// 요청 경로의 줄바꿈으로 가짜 로그 줄을 만들 수 없어야 한다.
func TestErrorLog_EscapesNewline(t *testing.T) {
	ts, _ := newTestServer(t)
	var buf bytes.Buffer
	log.SetOutput(&buf)
	t.Cleanup(func() { log.SetOutput(os.Stderr) })

	send(t, ts, http.MethodGet, "/posts/abc%0AFAKE%0D", nil, "", "", nil)

	got := buf.String()
	if !strings.Contains(got, "FAKE") {
		t.Fatalf("log = %q, want the request path", got)
	}
	if strings.Count(got, "\n") != 1 || strings.Contains(got, "\r") {
		t.Errorf("log = %q, want one line", got)
	}
}
