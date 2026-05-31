@echo off
setlocal

set PORT_VALUE=3000
if not "%~1"=="" set PORT_VALUE=%~1

where node >nul 2>nul
if errorlevel 1 (
  echo 没有找到 node。请先安装 Node.js，或使用 Render/VPS 部署。
  exit /b 1
)

set CLOUDFLARED=cloudflared
if exist ".tools\cloudflared.exe" (
  set CLOUDFLARED=.tools\cloudflared.exe
) else (
  where cloudflared >nul 2>nul
  if errorlevel 1 (
    echo 没有找到 cloudflared。
    echo 你可以把 cloudflared.exe 放到 .tools\cloudflared.exe 后再运行本脚本。
    echo 下载地址：https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
    echo 或者直接使用 Render/VPS 部署。
    exit /b 1
  )
)

echo 正在启动日常屿本地服务：http://localhost:%PORT_VALUE%
set PORT=%PORT_VALUE%
start "daily-isle-server" /min node server.js

timeout /t 2 /nobreak >nul

echo 服务启动后，下面会生成一个公网临时链接。
echo 把终端里的 https://...trycloudflare.com 发给不同网络下的朋友即可访问。
echo 保持这个窗口打开；关闭窗口或电脑断网后，临时链接会失效。

"%CLOUDFLARED%" tunnel --url http://localhost:%PORT_VALUE%
