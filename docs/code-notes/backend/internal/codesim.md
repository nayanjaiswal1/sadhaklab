# internal/codesim

Feature doc: [docs/learning/code-similarity.md](../../../learning/code-similarity.md).

- `fingerprint.go` `Tokens`: string literals stay whole tokens, so a comment marker inside a string never truncates
  code (triple quotes for docstrings). An unterminated quote stops at the newline.
- `record.go` `Record`: run it in the same transaction as the submission insert. Two answers submitted at the same
  instant do not see each other. ponytail: an O(500 x shingles) scan per accepted submission; move to MinHash/LSH
  buckets if a question passes ~10k accepted answers.
- `code_fingerprints` has one nullable FK per submission table with `num_nonnulls(...) = 1`, so cascades clean up.
