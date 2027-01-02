# backend/internal/contentpipeline/canonical

## course_meta.go

### `func ParseCourseMeta`
Strict: a mistyped key (`enforce_sequental`) must fail, not be dropped.

### `type Alias`
Renamed stable keys; read by `release.Build`, never by the generator.

## doc.go

### `package`
Schema authority for the course model. Keep it a leaf: no imports of other backend domain packages.

## ids.go

### `var Namespace`
Fixed so regenerating gives identical UUIDs (idempotent upserts). Never change it.

### `func ID`
The suffix separates rows sharing an id_key; changing a suffix changes ids of existing rows.

### `func LabBlockID`
Platform block ids derive from key (and version), so recipes can pin them before the blocks are loaded.
`labauthor` must use the same functions.

## text.go

### `func isLineBreakRune`
Bundle text is untrusted and lands in SQL and shell: single-line fields take no control characters, bodies only
tab/LF/CR.

## types.go

### `type Common`
`id_key` seeds the ids: never change it once authored.

### `type Lesson`
`Lab` attaches a lab to the notes module itself (inline `[[lab-task:N]]` markers).

### `type Task`
`solution_script` is self-test only: never write it to SQL, the DB or any student or proxy output.

### `type LabSpec`
`run_script` is stored but never sent to the client. A recipe lab omits lab_type/environment/tasks/files/
setup_script; it is emitted unpublished and `coursegen blocks import` publishes it.

## validate.go

### `const MaxVerifyTimeoutSeconds`
Must equal `labs.MaxVerifyTimeoutSeconds` (asserted in labs tests). The `[[lab-task:N]]` regex matches
`frontend/lib/courses/markdown.ts`.

### `var validLabTypes, validWorkspaceLayouts, validQuestionTypes`
Mirror the DB CHECK constraints and `assessment` question types (leaf package, so copied).

### `func (Lesson) Validate`
A lab with tasks but no marker in the body is unreachable in the app, so it is rejected.

### `func (LabSpec) validate`
A required lab needs a non-optional task or it can never be completed. playground and sandbox may have zero tasks.

### `var labFilePathRE`
Starter paths go unquoted into shell lines: plain segments only.
