package systemdesign

import (
	"errors"
	"strings"
	"testing"
)

func TestParseDiagramKeepsOnlyWhatCanBeDrawn(t *testing.T) {
	known := boxesOnBoard(Scene{Elements: []map[string]any{
		{"id": "el-queue", "type": "rectangle"},
		{"id": "t1", "type": "text", "containerId": "el-queue", "text": "Message\nqueue"},
		{"id": "el-gone", "type": "rectangle", "isDeleted": true},
		{"id": "t2", "type": "text", "containerId": "el-gone", "text": "Old"},
		{"id": "el-blank", "type": "ellipse"},
	}})
	if len(known) != 1 || known[0].Label != "Message queue" {
		t.Fatalf("known boxes: %+v", known)
	}

	d, err := parseDiagram(`{"title":"T","nodes":[
		{"id":"retry","label":"Retry","kind":"magic","failure":true},
		{"id":"retry","label":"Duplicate"},
		{"id":"board1","label":"Hijack"},
		{"id":"empty","label":" "},
		{"id":"long","label":"`+strings.Repeat("é", 90)+`","kind":"cache"}
	],"edges":[
		{"from":"board1","to":"retry","label":"failed"},
		{"from":"board1","to":"retry"},
		{"from":"retry","to":"retry"},
		{"from":"retry","to":"nowhere"}
	]}`, known)
	if err != nil {
		t.Fatal(err)
	}
	if len(d.Nodes) != 2 || d.Nodes[0].Kind != defaultNodeKind || !d.Nodes[0].Failure || len([]rune(d.Nodes[1].Label)) != maxNodeLabel {
		t.Fatalf("nodes: %+v", d.Nodes)
	}
	if len(d.Edges) != 1 || d.Edges[0].From != "el-queue" || d.Edges[0].To != "retry" {
		t.Fatalf("edges must point at the real element: %+v", d.Edges)
	}
	if d.Notes == nil {
		t.Fatal("notes must be [] not null")
	}
	for _, raw := range []string{"not json", `{"nodes":[]}`} {
		if _, err := parseDiagram(raw, nil); !errors.Is(err, ErrBadDiagram) {
			t.Fatalf("%q: got %v", raw, err)
		}
	}
}
