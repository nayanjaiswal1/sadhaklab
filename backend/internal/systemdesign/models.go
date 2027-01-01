package systemdesign

import "time"

type Attempt struct {
	ID         string     `json:"id"`
	ModuleID   string     `json:"module_id"`
	UserID     string     `json:"user_id"`
	AttemptNum int        `json:"attempt_number"`
	Scene      Scene      `json:"scene"`
	Feedback   *string    `json:"feedback,omitempty"`
	FeedbackAt *time.Time `json:"feedback_at,omitempty"`
	CreatedAt  time.Time  `json:"created_at"`
	UpdatedAt  time.Time  `json:"updated_at"`
}

type Scene struct {
	Elements []map[string]any `json:"elements"`
	AppState map[string]any   `json:"appState"`
	Files    map[string]any   `json:"files,omitempty"`
}

type AttemptSummary struct {
	ID          string    `json:"id"`
	AttemptNum  int       `json:"attempt_number"`
	HasFeedback bool      `json:"has_feedback"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type ChatMessage struct {
	ID        string    `json:"id"`
	Role      string    `json:"role"`
	Content   string    `json:"content"`
	CreatedAt time.Time `json:"created_at"`
}

type Question struct {
	ModuleID    string `json:"module_id"`
	Title       string `json:"title"`
	ContentBody string `json:"content_body"`
}

type SaveSceneRequest struct {
	Scene Scene `json:"scene"`
}

type QuestionBoards struct {
	ModuleID    string         `json:"module_id"`
	Question    string         `json:"question"`
	CourseSlug  string         `json:"course_slug"`
	CourseTitle string         `json:"course_title"`
	UpdatedAt   time.Time      `json:"updated_at"`
	Boards      []BoardSummary `json:"boards"`
}

type BoardSummary struct {
	ID          string    `json:"id"`
	AttemptNum  int       `json:"attempt_number"`
	ShapeCount  int       `json:"shape_count"`
	HasFeedback bool      `json:"has_feedback"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type DrawRequest struct {
	Prompt string `json:"prompt"`
}

type SendChatMessageRequest struct {
	Content string `json:"content"`
}

type FeedbackResponse struct {
	Feedback   string    `json:"feedback"`
	FeedbackAt time.Time `json:"feedback_at"`
}
