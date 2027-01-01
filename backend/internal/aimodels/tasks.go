package aimodels

import "strings"

const TaskDefault = "default"

type task struct {
	key, label, hint string
	features         []string
	siteOrOrgOnly    bool
}

var tasks = []task{
	{key: TaskDefault, label: "Everything else", hint: "Any AI feature without its own model below."},
	{key: "design_board", label: "System design board", hint: "Draw with AI, board feedback and clarifying questions.", features: []string{"systemdesign."}},
	{key: "grading", label: "Assessment grading", hint: "Marks written answers in assessments.", features: []string{"assessment."}, siteOrOrgOnly: true},
	{key: "practice", label: "Practice", hint: "Reviews practice answers.", features: []string{"practice"}},
	{key: "interview", label: "Interview preparation", hint: "Interview reviews, reports and resume reading.", features: []string{"interviewprep.", "handlers.handleInterviewReview", "profile."}},
	{key: "study", label: "Study plans and revision", hint: "Roadmaps, revision plans, flashcards, digests and tutor memory.", features: []string{"handlers.handleRevisionPlan", "handlers.handleRoadmap", "handlers.handleAnnotationCard", "srs.", "digest.", "tutormemory."}},
	{key: "notes", label: "Notes and English", hint: "Diary entries, English fixes, captures and highlight explanations.", features: []string{"entries.", "captures.", "highlights."}},
	{key: "labs", label: "Labs", hint: "Lab hints, write-up reviews and lab drafts.", features: []string{"labs.", "labauthor."}},
	{key: "authoring", label: "Course authoring", hint: "Drafts and reviews of course content.", features: []string{"aidraft."}},
	{key: "projects", label: "Projects and code review", hint: "Merge request reviews and workspace summaries.", features: []string{"gitlab.", "workspace."}},
}

func taskFor(feature string) task {
	for _, t := range tasks {
		for _, prefix := range t.features {
			if strings.HasPrefix(feature, prefix) {
				return t
			}
		}
	}
	return tasks[0]
}

func knownTask(o Owner, key string) bool {
	for _, t := range tasks {
		if t.key == key {
			return o.UserID == "" || !t.siteOrOrgOnly
		}
	}
	return false
}
