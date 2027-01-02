# Code similarity (anti-cheat)

Flags accepted coding answers that closely match another learner's accepted answer to the same question. A flag is
advice for a reviewer: it never fails a submission or changes a score, and learners never see it.

## Where it lives
- `backend/internal/codesim`, page `/teach/code-similarity`, `/api/similarity-flags`.
- Permission `integrity.review`. Env: `ANTICHEAT_SIMILARITY_THRESHOLD` (0.9, in (0,1]).
- Callers: `codingpractice` (practice and contest submits), `assessment` (all-pass coding answer at attempt submit).

## Rules
- Only answers that pass every test are fingerprinted, in the same transaction as the submission row.
- Compared only within the same org and question, against other users. Practice and contest answers to a problem are
  compared with each other.
- Each review change writes an `audit_logs` row (`similarity_flag.review`).

## Data
- Tokens: identifiers, numbers, whole strings, single punctuation. `#` comments are dropped for Python, Ruby, shell,
  Perl, R; `//` and `/* */` for all others (so C `#include` stays, and `#` or `//` inside a string stays).
- Shingles: hashes of every 5 tokens. Score: Jaccard. A flag keeps up to 10 matches, best first.
- Fingerprints cascade-delete with their submission row, so erasing a user, course or org removes them; missing matched
  ids are skipped in the detail view.

## Limits and open problems
- Answers under 25 tokens are not fingerprinted (trivial solutions look alike honestly).
- Renaming variables lowers the score. No identifier normalisation, as it would flag honest standard solutions.
- Only the latest 500 candidates per question are compared.
- No style warnings (eval/exec, long names): they measure style, not copying.
