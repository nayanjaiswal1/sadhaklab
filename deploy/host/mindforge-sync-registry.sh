#!/usr/bin/env bash
set -euo pipefail
REG="${LOCAL_REGISTRY:-localhost:5000}"
export KUBECONFIG="${KUBECONFIG:-/etc/rancher/k3s/k3s.yaml}"
CTR=(k3s ctr -n k8s.io)
rc=0
mapfile -t refs < <(kubectl get pods -A -o jsonpath='{range .items[*]}{range .spec.containers[*]}{.image}{"\n"}{end}{range .spec.initContainers[*]}{.image}{"\n"}{end}{end}' | sort -u)
for ref in "${refs[@]}"; do
  [[ -n "$ref" && "$ref" != "$REG"/* ]] || continue
  [[ "$ref" != *@* ]] || continue
  name="$ref"; tag=latest; [[ "${name##*/}" == *:* ]] && { tag="${name##*:}"; name="${name%:*}"; }
  host=docker.io; path="$name"
  if [[ "$name" == */* && "${name%%/*}" == *[.:]* ]]; then host="${name%%/*}"; path="${name#*/}"; fi
  [[ "$host" != docker.io || "$path" == */* ]] || path="library/$path"
  dst="$REG/$path:$tag"
  if curl -fsI -m 10 -H 'Accept: application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json, application/vnd.docker.distribution.manifest.v2+json, application/vnd.oci.image.manifest.v1+json' "http://$REG/v2/$path/manifests/$tag" >/dev/null; then continue; fi
  "${CTR[@]}" images ls -q "name==$host/$path:$tag" 2>/dev/null | grep -q . || { echo "skip $ref: not in containerd"; continue; }
  had=false; docker image inspect "$host/$path:$tag" >/dev/null 2>&1 && had=true
  if { "${CTR[@]}" images export --platform linux/amd64 - "$host/$path:$tag" 2>/dev/null | docker load >/dev/null \
       || docker pull -q "$ref" >/dev/null; } \
     && docker tag "$(docker image inspect -f '{{.Id}}' "${name}:${tag}")" "$dst" && docker push -q "$dst" >/dev/null; then
    echo "mirrored $ref -> $dst"
  else
    echo "FAILED to mirror $ref (not in containerd or push error)" >&2; rc=1
  fi
  docker rmi "$dst" >/dev/null 2>&1 || true
  $had || docker rmi "${name}:${tag}" >/dev/null 2>&1 || true
done
exit "$rc"
