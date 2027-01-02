# shellcheck shell=bash
export GOPRIVATE="github.com/nayanjaiswal1/*"
KIT_DOCKER_SECRET=()
KIT_KEY_FILE="${KIT_DEPLOY_KEY_FILE:-$HOME/.ssh/kit_deploy_key}"
if [[ -r "$KIT_KEY_FILE" ]]; then
  KIT_KNOWN_HOSTS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/github_known_hosts"
  export GIT_SSH_COMMAND="ssh -i $KIT_KEY_FILE -o IdentitiesOnly=yes -o UserKnownHostsFile=$KIT_KNOWN_HOSTS"
  export GIT_CONFIG_COUNT=1
  export GIT_CONFIG_KEY_0="url.ssh://git@github.com/nayanjaiswal1/kit.insteadOf"
  export GIT_CONFIG_VALUE_0="https://github.com/nayanjaiswal1/kit"
  KIT_DOCKER_SECRET=(--secret "id=kit_deploy_key,src=$KIT_KEY_FILE")
else
  KIT_KEY_FILE=""
fi
