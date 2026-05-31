@echo off
setlocal

if not exist ".tools" mkdir ".tools"

echo 正在下载 Cloudflare Tunnel 到 .tools\cloudflared.exe
powershell -NoProfile -ExecutionPolicy Bypass -Command "Invoke-WebRequest -Uri 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe' -OutFile '.tools\cloudflared.exe'"

if errorlevel 1 (
  echo 下载失败。可以手动打开下面地址下载，然后把文件保存为 .tools\cloudflared.exe
  echo https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
  exit /b 1
)

echo 下载完成。现在可以运行：
echo scripts\public-tunnel.cmd
