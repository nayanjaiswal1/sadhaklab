package workspace

import "testing"

func TestBuildPlanTreeEmptyIsNotNull(t *testing.T) {
	if buildPlanTree(nil) == nil {
		t.Fatal("an empty plan must encode as [], not null")
	}
}
