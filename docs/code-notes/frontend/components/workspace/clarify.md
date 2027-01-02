# frontend/components/workspace/clarify
## answer-form.tsx
Non-owner managers may only mark an assumption, and only after 5 unanswered days (`QuestionAssumptionAfter`, else
`ErrTooEarly`). The owner answers or defers any time.
## gaps-panel.tsx
Does not check the role itself; the caller must render it for manager+ only.
