# frontend/components/learning/days

## day-card.tsx

### `function TopicBlock({ topic }: { topic: DayTopic })`

By day answers "what did I learn": one card per topic, its notes first, and everything used for recall (saved questions, key points with their status) inside one closed "Questions and key points" row. Grouping lives in `lib/learning/days.ts`: notes, questions and points join on the concept alone, oldest first, so they read in the order they were taught. A raw key or id is never shown as a title.

## day-entry.tsx

### `export function DayEntry({ title, text, badge, children }: DayEntryProps)`

Renders the Markdown only once opened, and then all of it, so a day with many long notes stays light.
