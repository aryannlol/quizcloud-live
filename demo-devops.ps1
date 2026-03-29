param(
    [int]$Port = 5000,
    [string]$ImageName = "quizcloud:demo"
)

$ErrorActionPreference = "Continue"

function Step($message) {
    Write-Host ""
    Write-Host "==> $message" -ForegroundColor Cyan
}

function Pass($message) {
    Write-Host "[PASS] $message" -ForegroundColor Green
}

function Warn($message) {
    Write-Host "[WARN] $message" -ForegroundColor Yellow
}

Step "DevOps Demo: CI checks (local equivalent)"
python -m py_compile app.py
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] Python compile check failed" -ForegroundColor Red
    exit 1
}
Pass "Python compile check passed"

python -c "from app import app; c=app.test_client(); assert c.get('/').status_code==200; assert c.get('/join').status_code==200; r=c.get('/api/health'); assert r.status_code==200 and r.get_json().get('ok') is True; print('API smoke tests passed')"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[FAIL] API smoke tests failed" -ForegroundColor Red
    exit 1
}
Pass "API smoke tests passed"

Step "DevOps Demo: Container CI (Docker build + health check)"
$dockerInfoOutput = cmd /c "docker info" 2>&1
if ($LASTEXITCODE -ne 0) {
    Warn "Docker daemon is not reachable. Start Docker Desktop, then rerun this script."
    $dockerInfoText = ($dockerInfoOutput | Out-String)
    $dockerHint = ($dockerInfoText -split "`r?`n" | Where-Object { $_ -match "failed to connect|docker_engine|docker API|Server:" } | Select-Object -Last 1)
    if ($dockerHint) {
        Write-Host $dockerHint
    } else {
        Write-Host $dockerInfoText
    }
    exit 1
}

$buildOutput = cmd /c "docker build -t $ImageName ." 2>&1
if ($LASTEXITCODE -ne 0) {
    Warn "Docker build failed. Is Docker Desktop running?"
    Write-Host $buildOutput
    exit 1
}
Pass "Docker image built: $ImageName"

$containerName = "quizcloud-demo-" + [guid]::NewGuid().ToString("N").Substring(0, 8)
try {
    $runOutput = cmd /c "docker run -d --name $containerName -p ${Port}:5000 -e PORT=5000 $ImageName" 2>&1
    if ($LASTEXITCODE -ne 0) {
        Warn "Container failed to start. Docker output:"
        Write-Host $runOutput
        exit 1
    }
    $healthy = $false
    for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Seconds 1
        try {
            $resp = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/api/health" -TimeoutSec 2
            if ($resp.ok -eq $true) {
                $healthy = $true
                break
            }
        } catch {
        }
    }

    if (-not $healthy) {
        Warn "Container did not become healthy in time"
        cmd /c "docker logs $containerName"
        exit 1
    }

    Pass "Container health check passed at http://127.0.0.1:$Port/api/health"
    Pass "Live DevOps concept demo complete"
} finally {
    cmd /c "docker rm -f $containerName" | Out-Null
}
