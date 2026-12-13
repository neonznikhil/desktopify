# Downloads the standalone yt-dlp binary into vendor/ so packaged builds are self-contained.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$vendor = Join-Path $root 'vendor'
New-Item -ItemType Directory -Force -Path $vendor | Out-Null
$dest = Join-Path $vendor 'yt-dlp.exe'
$url = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe'
Write-Host "Downloading yt-dlp from $url"
curl.exe -L --fail --progress-bar -o $dest $url
& $dest --version
Write-Host "yt-dlp ready at $dest"
