package systemdesign

import (
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"
)

var ErrBadDiagram = errors.New("systemdesign: AI returned an unusable diagram")

const (
	maxDiagramNodes = 24
	maxDiagramEdges = 40
	maxDiagramNotes = 4
	maxNodeLabel    = 40
	maxNodeDetail   = 70
	maxEdgeLabel    = 28
	maxNoteText     = 220
	maxTitleText    = 80
	maxKnownBoxes   = 60
	defaultNodeKind = "service"
)

var nodeKinds = []string{"client", "service", "gateway", "database", "cache", "queue", "external"}

type Diagram struct {
	Title string        `json:"title"`
	Nodes []DiagramNode `json:"nodes"`
	Edges []DiagramEdge `json:"edges"`
	Notes []string      `json:"notes"`
}

type DiagramNode struct {
	ID      string `json:"id"`
	Label   string `json:"label"`
	Detail  string `json:"detail"`
	Kind    string `json:"kind"`
	Failure bool   `json:"failure"`
}

type DiagramEdge struct {
	From    string `json:"from"`
	To      string `json:"to"`
	Label   string `json:"label"`
	Failure bool   `json:"failure"`
}

type knownBox struct {
	Alias     string
	ElementID string
	Label     string
}

func boxesOnBoard(scene Scene) []knownBox {
	labels := map[string]string{}
	for _, el := range scene.Elements {
		container, _ := el["containerId"].(string)
		text, _ := el["text"].(string)
		if deleted, _ := el["isDeleted"].(bool); deleted || container == "" {
			continue
		}
		if text = strings.Join(strings.Fields(text), " "); text != "" {
			labels[container] = text
		}
	}
	boxes := []knownBox{}
	for _, el := range scene.Elements {
		id, _ := el["id"].(string)
		kind, _ := el["type"].(string)
		deleted, _ := el["isDeleted"].(bool)
		if deleted || labels[id] == "" || !slices.Contains([]string{"rectangle", "ellipse", "diamond"}, kind) {
			continue
		}
		boxes = append(boxes, knownBox{Alias: fmt.Sprintf("board%d", len(boxes)+1), ElementID: id, Label: clip(labels[id], maxNodeLabel+maxNodeDetail)})
		if len(boxes) == maxKnownBoxes {
			break
		}
	}
	return boxes
}

func parseDiagram(raw string, known []knownBox) (Diagram, error) {
	var in Diagram
	if err := json.Unmarshal([]byte(raw), &in); err != nil {
		return Diagram{}, fmt.Errorf("%w: %w", ErrBadDiagram, err)
	}
	ends := map[string]string{}
	for _, b := range known {
		ends[b.Alias] = b.ElementID
	}
	out := Diagram{Title: clip(in.Title, maxTitleText), Nodes: []DiagramNode{}, Edges: []DiagramEdge{}, Notes: []string{}}
	for _, n := range in.Nodes {
		n.Label, n.Detail = clip(n.Label, maxNodeLabel), clip(n.Detail, maxNodeDetail)
		if _, taken := ends[n.ID]; taken || n.ID == "" || n.Label == "" || len(out.Nodes) == maxDiagramNodes {
			continue
		}
		if !slices.Contains(nodeKinds, n.Kind) {
			n.Kind = defaultNodeKind
		}
		ends[n.ID] = n.ID
		out.Nodes = append(out.Nodes, n)
	}
	seen := map[[2]string]bool{}
	for _, e := range in.Edges {
		from, okFrom := ends[e.From]
		to, okTo := ends[e.To]
		if !okFrom || !okTo || from == to || seen[[2]string{from, to}] || len(out.Edges) == maxDiagramEdges {
			continue
		}
		seen[[2]string{from, to}] = true
		out.Edges = append(out.Edges, DiagramEdge{From: from, To: to, Label: clip(e.Label, maxEdgeLabel), Failure: e.Failure})
	}
	for _, note := range in.Notes {
		if note = clip(note, maxNoteText); note != "" && len(out.Notes) < maxDiagramNotes {
			out.Notes = append(out.Notes, note)
		}
	}
	if len(out.Nodes) == 0 && len(out.Edges) == 0 {
		return Diagram{}, fmt.Errorf("%w: nothing to draw", ErrBadDiagram)
	}
	return out, nil
}

func clip(s string, limit int) string {
	s = strings.Join(strings.Fields(s), " ")
	if r := []rune(s); len(r) > limit {
		return strings.TrimSpace(string(r[:limit-1])) + "…"
	}
	return s
}
