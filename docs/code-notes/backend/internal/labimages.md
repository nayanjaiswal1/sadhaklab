# backend/internal/labimages

## labimages.go

### `Platform`
Mirrors `scripts/lib-lab-images.sh`; `TestPlatformMatchesBuildList` fails on drift.

### `Allowed`
ponytail: images are pinned by tag, not digest; digest pinning is deferred.

### `tenantDeniedPrefix`
Nested-docker images need elevated capabilities, so tenant bundles never run them.
