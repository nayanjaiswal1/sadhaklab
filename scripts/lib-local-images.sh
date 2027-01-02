# shellcheck shell=bash
ensure_local_images() {
  local img have
  have="$(sudo k3s ctr images ls -q)"
  for img in mindforge-backend mindforge-labproxy mindforge-frontend; do
    grep -qxF "docker.io/library/${img}:$1" <<<"$have" && continue
    echo "k3s no longer has ${img}:$1; importing it again"
    docker save "${img}:$1" | sudo k3s ctr images import -
  done
}
