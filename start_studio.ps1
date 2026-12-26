# One-Click Launcher for Lemonade OmniPulse Studio (Windows)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "=== Lemonade OmniPulse Studio Launcher ===" -ForegroundColor Red
$lemond = Get-ChildItem "$root\.lemonade-runtime\bin" -Recurse -Filter "lemond.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
if ($lemond) {
  Write-Host "[1/2] Starting embedded AMD Lemonade v2026.52.0 on http://127.0.0.1:13305 ..." -ForegroundColor Cyan
  Start-Process -FilePath $lemond.FullName -ArgumentList "`"$($lemond.DirectoryName)`"" -WindowStyle Minimized
  Start-Sleep -Seconds 2
} else {
  Write-Host "[1/2] Ensure Lemonade Server v2026.52.0+ is running on http://127.0.0.1:13305 (or use built-in Replay Sandbox)." -ForegroundColor Yellow
}

Write-Host "[2/2] Starting OmniPulse Studio on http://127.0.0.1:8765 ..." -ForegroundColor Green
Set-Location "$root\backend"
python -m uvicorn app.main:app --host 127.0.0.1 --port 8765
