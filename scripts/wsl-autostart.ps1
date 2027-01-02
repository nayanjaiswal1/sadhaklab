$distro = "Ubuntu-22.04"

wsl.exe -d $distro -e true

wsl.exe -d $distro -e bash -c @'
kubectl wait --for=condition=Ready pod -l app.kubernetes.io/name=traefik -n kube-system --timeout=90s 2>/dev/null \
  || kubectl delete pod -n kube-system -l app.kubernetes.io/name=traefik --force --grace-period=0

kubectl get deploy backend -n mindforge -o jsonpath="{.spec.replicas}" | grep -qv "^0$" \
  || kubectl scale deployment/backend -n mindforge --replicas=2
'@
