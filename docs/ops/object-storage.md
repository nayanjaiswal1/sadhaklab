# Object storage: RustFS, move, go back, keys

Uploaded files (course files, lesson videos, avatars, lab bundles) live in an S3-compatible store in the cluster. The live
site uses RustFS (`values-ideapad.yaml`); MinIO is off and its disk is kept as the way back.

## Where it lives
- Chart `templates/rustfs.yaml`, `templates/minio.yaml`; `scripts/move-object-store.sh`, `scripts/ensure-infra-images.sh`.
- The app only knows `minio:9000` and keeps its `MINIO_*` settings whichever store answers.

| Bucket | Holds | Who can read it |
|---|---|---|
| `mindforge` | avatars, course and group images, documents | anyone with the link |
| `mindforge-private` | lab bundles, recordings, organization exports | only the app |
| `mindforge-videos` | lesson videos | only through links that expire |

| Chart value | Default | Meaning |
|---|---|---|
| `objectStore.engine` | `minio` | the store the app and public file links use |
| `rustfs.enabled` | `false` | run RustFS (disk `data-rustfs-0`) |
| `minio.enabled` | `true` | run MinIO (disk `data-minio-0`); `false` stops it and keeps the disk |

## Steps
Move MinIO to RustFS (the live site is already moved). Rehearse on [staging](staging.md) first.
`bash scripts/move-object-store.sh <stage|ideapad> switch-help` prints the commands. Change one thing per deploy so a failed
deploy falls back to something that works. Set the same values in `values-stage.yaml` so staging tests the live store.
Commands run on the ideapad in the deploy checkout; "deploy" is `bash scripts/deploy-by-hand.sh` after merging.

1. Set `rustfs.enabled: true` in `k8s/chart/mindforge/values-ideapad.yaml`, deploy. The app does not notice.
2. `bash scripts/move-object-store.sh ideapad copy` then `... ideapad verify`. A stopped copy can be run again. It never
   deletes from MinIO, but before the switch it makes RustFS an exact mirror (removes extra files there).
3. Also set `objectStore.engine: rustfs`, deploy.
4. Run `copy` and `verify` again straight away (files uploaded during the deploy). After the switch `copy` only adds what
   RustFS lacks. Do not run it days later: it brings back files deleted since.
5. Limited app key:
   ```bash
   bash scripts/move-object-store.sh ideapad app-key          # writes k8s/secrets.ideapad.env
   # deploy
   bash scripts/move-object-store.sh ideapad drop-old-keys
   ```
6. Point the nightly off-site backup at RustFS: `~/db-backup.sh` (private `ideapad-config` repo) reads pod `minio-0`; change
   it to `rustfs-0` (folder stays `/data`). Until then new files are not backed up off site.

To stop MinIO set `minio.enabled: false` and deploy. The disk `data-minio-0` stays; deleting it is a separate manual
decision that ends the way back.

## Check
- `... ideapad verify` compares every object (size, type, SHA-256) and ends with
  `OK: everything on minio is on rustfs, byte for byte`, or lists differences and fails. It reads every file serially
  (about 3,500 files, 63 MB, in December 2026: ten minutes or more).
- Which store the app uses: `kubectl -n mindforge get service minio -o jsonpath='{.spec.selector.app}'`.
- By hand: open a profile picture, play a lesson video, upload a course image, start a lab.

## Undo
If MinIO is stopped, first set `minio.enabled: true` and deploy (its disk holds the files as of the switch). RustFS must
keep running.

1. `bash scripts/move-object-store.sh ideapad copy-back`: adds files uploaded since the switch to MinIO and compares. It
   removes and overwrites nothing there, so files deleted since the switch reappear.
2. Only if the limited app key is in use: MinIO does not know it. In `k8s/secrets.ideapad.env` set `MINIO_ACCESS_KEY` /
   `MINIO_SECRET_KEY` to the values of `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD`. For the same reason a plain
   `helm rollback` to a pre-switch release is not enough.
3. Set `objectStore.engine: minio`, deploy, and run `copy-back` once more straight away.

To try the move again, start at step 2: `copy` then makes RustFS match MinIO exactly.

## Change keys

| Key | How |
|---|---|
| App key | `app-key`, deploy, `drop-old-keys`. The old key works until the last command |
| Root key | change `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD` in `k8s/secrets.<env>.env`, deploy; both stores restart. If the app still uses the root key, change `MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY` in the same edit. App keys are unaffected |

## Rules
- The app key can list, read, write and delete in the three buckets only: no bucket create/delete, no policy changes, no
  users (`app-key` tests this and removes the key on failure). A new bucket is created with the root key, then `app-key` is
  run again with the bucket added in the script.
- The app sets the public-read rule only when it creates a bucket, so `copy` carries that rule over.
- The copy keeps content and file type, not versions or custom labels (the app uses neither).
- The RustFS image is mirrored by digest into the local registry (`scripts/ensure-infra-images.sh`). Upgrade by changing
  the digest in `values.yaml`, the tag in `values-ideapad.yaml` (first 12 hex) and the version in
  `.github/workflows/e2e.yml` together.
- RustFS stores users and secrets unencrypted on its disk (`RUSTFS_IAM_MASTER_KEY` unset on purpose: whoever reads that
  disk can already read the files).
- Organization storage limit `storage_bytes` (set on platform pricing) counts course files, lesson videos and group images
  and refuses an upload before storing it ([entitlements.md](../core/entitlements.md#org-course-file-storage-storage_bytes)).
  Not counted: avatars (one per person, 5 MB), captures (`CAPTURE_STORAGE_QUOTA_BYTES` per person).
