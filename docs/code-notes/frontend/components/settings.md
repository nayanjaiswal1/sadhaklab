# frontend/components/settings
## ai-consent-card.tsx
Per-user consent to send diary and capture content to the AI provider (DPDP s.6). Off by default; those AI tools refuse
without it.
## gitlab-connection-manager.tsx
### `handleDisconnect`
Use a full-page `<a>` to same-origin `/api/...` (next.config rewrites proxy): a cross-site fetch would drop the
SameSite=Lax auth cookie.
## gitlab-installation-form.tsx
### `personalAccessToken`
Plain `z.string()` with defaultValues "" (not `.optional().default("")`, which breaks zodResolver typing); `superRefine`
enforces what each authKind requires.
## leetcode-import-form.tsx
The LEETCODE_SESSION cookie is used once and never stored; keep it a password input, cleared after every attempt.
## mcp-onboard-button.tsx
No client lets a pasted message add a connector silently, so the user pastes one line that fetches /agent-setup.md and
then approves OAuth by hand.
## nominee-card.tsx
DPDP s.14 nominee; saving all three fields blank clears it.
