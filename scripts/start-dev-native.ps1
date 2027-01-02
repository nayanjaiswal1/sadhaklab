$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot

Write-Host "-- Stopping any leftover processes from a previous run --" -ForegroundColor Cyan
Get-Process -Name server, air -ErrorAction SilentlyContinue | Stop-Process -Force
wsl -e bash -c "pkill -f 'kubectl port-forward' 2>/dev/null; true"

Write-Host "-- Port-forwarding k3s infra (postgres, redis, minio, labproxy, piston) --" -ForegroundColor Cyan
$forwards = @(
    @{ Name = "postgres"; Namespace = "mindforge";      Svc = "svc/postgres"; Ports = "5432:5432" },
    @{ Name = "redis";    Namespace = "mindforge";      Svc = "svc/redis";    Ports = "6379:6379" },
    @{ Name = "minio";    Namespace = "mindforge";      Svc = "svc/minio";    Ports = "9000:9000" },
    @{ Name = "labproxy"; Namespace = "mindforge";      Svc = "svc/labproxy"; Ports = "18081:8081" },
    @{ Name = "piston";   Namespace = "mindforge-labs";  Svc = "svc/piston";   Ports = "2000:2000" }
)
foreach ($f in $forwards) {
    $cmd = "kubectl port-forward -n $($f.Namespace) $($f.Svc) $($f.Ports)"
    Start-Process wsl -ArgumentList "-e bash -c `"$cmd`"" -WindowStyle Hidden
}
Start-Sleep -Seconds 3

foreach ($p in 5432, 6379, 9000, 18081, 2000) {
    $ok = (Test-NetConnection -ComputerName 127.0.0.1 -Port $p -WarningAction SilentlyContinue).TcpTestSucceeded
    if (-not $ok) { Write-Warning "Port $p is not reachable yet - check wsl: kubectl get pods -n mindforge" }
}

Write-Host "-- Starting backend (air hot-reload) in a new window --" -ForegroundColor Cyan
$airPath = Join-Path (go env GOPATH) "bin\air.exe"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$repoRoot\backend'; & '$airPath'" -WindowStyle Normal

Write-Host "-- Starting frontend (pnpm dev) in a new window --" -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$repoRoot\frontend'; pnpm dev" -WindowStyle Normal

Write-Host ""
Write-Host "Backend:  http://localhost:8080/health" -ForegroundColor Green
Write-Host "Frontend: http://localhost:3000" -ForegroundColor Green
Write-Host "(each opened its own window - close it, or Ctrl+C inside it, to stop that piece)"
