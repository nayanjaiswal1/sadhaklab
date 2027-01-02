$ErrorActionPreference = 'Continue'

$vhdx = @(
  "$env:LOCALAPPDATA\Docker\wsl\disk\docker_data.vhdx",
  "$env:LOCALAPPDATA\Packages\CanonicalGroupLimited.Ubuntu_79rhkp1fndgsc\LocalState\ext4.vhdx"
)
$diskpartScript = Join-Path $env:TEMP 'compact-wsl-disks.txt'
$lines = foreach ($f in $vhdx) { if (Test-Path -LiteralPath $f) { "select vdisk file=`"$f`"", 'attach vdisk readonly', 'compact vdisk', 'detach vdisk' } }
($lines + 'exit') | Set-Content -LiteralPath $diskpartScript -Encoding ascii

function Get-FreeGB { [math]::Round((Get-PSDrive C).Free / 1GB, 2) }

"Free before: $(Get-FreeGB) GB"

& docker desktop stop 2>$null | Out-Null
Get-Process 'Docker Desktop' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
wsl --shutdown | Out-Null
Start-Sleep -Seconds 5

foreach ($f in $vhdx) {
  if (Test-Path -LiteralPath $f) {
    "Compacting {0} ({1:N2} GB)..." -f $f, ((Get-Item -LiteralPath $f).Length / 1GB)
  }
}

& diskpart /s $diskpartScript

foreach ($f in $vhdx) {
  if (Test-Path -LiteralPath $f) {
    "After {0} = {1:N2} GB" -f $f, ((Get-Item -LiteralPath $f).Length / 1GB)
  }
}

"Free after: $(Get-FreeGB) GB"

Start-Process 'C:\Program Files\Docker\Docker\Docker Desktop.exe'
