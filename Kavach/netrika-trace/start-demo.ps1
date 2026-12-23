# One-click start for the Kavach demo (Windows PowerShell).
#   .\start-demo.ps1
# Builds the dashboard if needed, starts the server on port 8888 and opens it in your browser.

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

$py = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
if (-not (Test-Path $py)) { $py = 'python' }

if (-not (Test-Path 'frontend\dist\index.html')) {
    Write-Host 'Building the dashboard (first run only)...'
    Push-Location frontend
    npm install
    npm run build
    Pop-Location
}

try {
    Invoke-WebRequest -Uri 'http://localhost:8888/health' -UseBasicParsing -TimeoutSec 2 | Out-Null
    Write-Host 'Kavach is already running on http://localhost:8888'
} catch {
    Write-Host 'Starting Kavach...'
    Start-Process -FilePath $py -ArgumentList 'backend/main.py' -WindowStyle Minimized
    for ($i = 0; $i -lt 60; $i++) {
        Start-Sleep -Seconds 1
        try { Invoke-WebRequest -Uri 'http://localhost:8888/health' -UseBasicParsing -TimeoutSec 2 | Out-Null; break } catch { }
    }
}

Start-Process 'http://localhost:8888'
Write-Host 'Open: http://localhost:8888   Login: admin@enterprise.com / Admin@123456'
