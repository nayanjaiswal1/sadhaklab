#!/usr/bin/env bash
set -euo pipefail

LAB_POOL="${LAB_POOL:?set LAB_POOL to the daemon.json default-address-pools base, e.g. 172.28.0.0/14}"
CHAIN="MINDFORGE-LABS"
PRIVATE_RANGES=(10.0.0.0/8 172.16.0.0/12 192.168.0.0/16 169.254.0.0/16 100.64.0.0/10)

iptables -N "$CHAIN" 2>/dev/null || true
iptables -F "$CHAIN"
iptables -A "$CHAIN" -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN
iptables -A "$CHAIN" -s "$LAB_POOL" -d "$LAB_POOL" -m physdev --physdev-is-bridged -j RETURN
for range in "${PRIVATE_RANGES[@]}"; do
  iptables -A "$CHAIN" -s "$LAB_POOL" -d "$range" -j DROP
done
iptables -A "$CHAIN" -j RETURN

iptables -C DOCKER-USER -s "$LAB_POOL" -j "$CHAIN" 2>/dev/null || iptables -I DOCKER-USER 1 -s "$LAB_POOL" -j "$CHAIN"

iptables -N "$CHAIN-IN" 2>/dev/null || true
iptables -F "$CHAIN-IN"
iptables -A "$CHAIN-IN" -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN
iptables -A "$CHAIN-IN" -j DROP
iptables -C INPUT -s "$LAB_POOL" -j "$CHAIN-IN" 2>/dev/null || iptables -I INPUT 1 -s "$LAB_POOL" -j "$CHAIN-IN"

echo "labhost-egress: rules installed for $LAB_POOL"
