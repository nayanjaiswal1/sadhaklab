# Code notes

The code has no comments. These notes hold only what an agent reading the code could not work out: why a choice was made,
a trap, an ordering or locking rule, an external system's quirk, a contract with another file, a security reason.
Never describe what the code does.

- One file per package or folder, mirroring the tree: `backend/internal/<pkg>.md`, `frontend/<dir>.md` (`frontend/_root.md`
  for top-level files), `e2e.md`, and `ops.md` for scripts, CI, Docker and Kubernetes.
- Inside a file: `## file`, then `### <function, type or const the note is about>`, then one to three short lines.
- `ponytail:` marks a deliberate simplification and names its ceiling (`grep -rn 'ponytail:' docs/code-notes`).
- Change the code, update or delete its note in the same PR. Feature-level behaviour belongs in the feature doc under `docs/`.
