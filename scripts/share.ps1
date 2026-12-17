# Публичная ссылка на сайт для показа другому человеку (в любой сети).
# Production-сборка сайта + Cloudflare Quick Tunnel (бесплатно, без регистрации).
# Сайт доступен по ссылке, пока открыто это окно. Закрыть окно = остановить сайт и ссылку.
param(
  [int]$Port = 3000,
  # Не пересобирать, если сайт не менялся с прошлого запуска
  [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$Host.UI.RawUI.WindowTitle = "SEAM — сайт для показа (не закрывайте окно)"

function Step([string]$text) {
  Write-Host ""
  Write-Host "==> $text" -ForegroundColor Cyan
}

function Fail([string]$text) {
  Write-Host ""
  Write-Host $text -ForegroundColor Red
  exit 1
}

# --- Проверки ---------------------------------------------------------------
$cloudflared = Get-Command cloudflared -ErrorAction SilentlyContinue
$cloudflaredPath = if ($cloudflared) { $cloudflared.Source } else { "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe" }
if (-not (Test-Path $cloudflaredPath)) {
  Fail "Не найден cloudflared. Установите его: winget install --id Cloudflare.cloudflared"
}
if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) {
  Fail "Порт $Port уже занят — скорее всего, запущен другой экземпляр сайта (npm run dev). Закройте его и запустите снова."
}

# --- Подготовка -------------------------------------------------------------
if (-not (Test-Path (Join-Path $root "node_modules"))) {
  Step "Устанавливаю зависимости (один раз, пару минут)"
  npm install --no-audit --no-fund
  if ($LASTEXITCODE) { Fail "npm install не удался" }
}

Step "Готовлю базу данных"
npm run db:seed
if ($LASTEXITCODE) { Fail "Не удалось подготовить базу данных" }

if (-not $SkipBuild) {
  Step "Собираю сайт (1–2 минуты)"
  npm run build
  if ($LASTEXITCODE) { Fail "Сборка не удалась" }
}

# --- Запуск -----------------------------------------------------------------
# Оба процесса привязаны к этому окну (-NoNewWindow): закрытие окна останавливает и их.
$logDir = Join-Path $root "data"
New-Item -ItemType Directory -Force $logDir | Out-Null
$serverLog = Join-Path $logDir "share-server.log"
$tunnelLog = Join-Path $logDir "share-tunnel.log"
$urlFile = Join-Path $logDir "share-url.txt"
Remove-Item $urlFile -ErrorAction SilentlyContinue

Step "Запускаю сайт на http://localhost:$Port"
$server = Start-Process -FilePath "cmd.exe" -ArgumentList "/c", "npx next start -p $Port" `
  -NoNewWindow -PassThru -RedirectStandardOutput $serverLog -RedirectStandardError "$serverLog.err"

$ready = $false
for ($i = 0; $i -lt 60 -and -not $ready -and -not $server.HasExited; $i++) {
  Start-Sleep -Seconds 1
  try { $ready = (Invoke-WebRequest -UseBasicParsing "http://localhost:$Port/" -TimeoutSec 5).StatusCode -eq 200 } catch {}
}
if (-not $ready) {
  # Причина обычно в stderr сервера (например, не задан EMAIL_CODE_SECRET) — показываем её сразу
  $reason = if (Test-Path "$serverLog.err") { (Get-Content "$serverLog.err" -Encoding UTF8 | Where-Object { $_.Trim() }) -join "`n" } else { "" }
  if (-not $server.HasExited) { taskkill /T /F /PID $server.Id | Out-Null }
  if ($reason) { Fail "Сайт не запустился:`n$reason" }
  Fail "Сайт не запустился. Подробности: $serverLog"
}

Step "Открываю публичную ссылку (Cloudflare Tunnel)"
$tunnel = Start-Process -FilePath $cloudflaredPath `
  -ArgumentList "tunnel", "--no-autoupdate", "--url", "http://localhost:$Port" `
  -NoNewWindow -PassThru -RedirectStandardOutput "$tunnelLog.out" -RedirectStandardError $tunnelLog

$url = $null
for ($i = 0; $i -lt 60 -and -not $url; $i++) {
  Start-Sleep -Seconds 1
  if (Test-Path $tunnelLog) {
    $match = Select-String -Path $tunnelLog -Pattern "https://[a-z0-9-]+\.trycloudflare\.com" | Select-Object -First 1
    if ($match) { $url = $match.Matches[0].Value }
  }
}
if (-not $url) { Fail "Не удалось получить ссылку от Cloudflare. Подробности: $tunnelLog" }

# Ссылку показываем сразу: DNS провайдера может минутами отвечать «имя не найдено»
# для нового адреса, хотя у других людей ссылка уже открывается
Set-Content -Path $urlFile -Value $url -Encoding UTF8
try { Set-Clipboard -Value $url } catch {}

Write-Host ""
Write-Host "  ============================================================" -ForegroundColor Green
Write-Host "   Ссылка на сайт (уже скопирована, можно вставлять в чат):" -ForegroundColor Green
Write-Host ""
Write-Host "   $url" -ForegroundColor White
Write-Host "  ============================================================" -ForegroundColor Green

# Короткая проверка, только для подсказки — не дольше ~30 секунд
$online = $false
for ($i = 0; $i -lt 6 -and -not $online; $i++) {
  try { $online = (Invoke-WebRequest -UseBasicParsing $url -TimeoutSec 5).StatusCode -eq 200 } catch { Start-Sleep -Seconds 2 }
}
if ($online) {
  Write-Host "  Ссылка открывается." -ForegroundColor Green
} else {
  Write-Host "  На этом компьютере ссылка может заработать через пару минут (кэш DNS)," -ForegroundColor Yellow
  Write-Host "  у других людей она обычно открывается сразу." -ForegroundColor Yellow
}
Write-Host ""
Write-Host "  Сайт работает, пока открыто это окно и компьютер не спит."
Write-Host "  Чтобы остановить — закройте окно или нажмите Ctrl+C."
Write-Host "  При каждом запуске ссылка новая."

try {
  while (-not $server.HasExited -and -not $tunnel.HasExited) { Start-Sleep -Seconds 2 }
  if ($server.HasExited) { Write-Host "Сайт остановился. Подробности: $serverLog" -ForegroundColor Red }
  if ($tunnel.HasExited) { Write-Host "Туннель закрылся. Подробности: $tunnelLog" -ForegroundColor Red }
} finally {
  # Ctrl+C: гасим сайт и туннель вместе с дочерними процессами
  foreach ($p in @($tunnel, $server)) {
    if ($p -and -not $p.HasExited) { taskkill /T /F /PID $p.Id | Out-Null }
  }
  Remove-Item $urlFile -ErrorAction SilentlyContinue
}
