@echo off
setlocal
chcp 65001 >nul
title Snap2Space
cd /d "%~dp0" || goto failed
set "URL=http://127.0.0.1:5180/"
where.exe node.exe >nul 2>&1
if errorlevel 1 goto neednode
node -e "const [m,n]=process.versions.node.split('.').map(Number);process.exit(m>=24 || (m===22 && n>=18) ? 0 : 1)"
if errorlevel 1 goto neednode

node -e "fetch(process.env.URL,{signal:AbortSignal.timeout(2500),redirect:'error'}).then(async r=>{const html=await r.text();process.exit(r.ok && html.includes('<title>Snap2Space') && html.includes('/src/main.tsx') ? 0 : 2)}).catch(()=>process.exit(1))"
if errorlevel 2 goto busy
if not errorlevel 1 goto running

where.exe npm.cmd >nul 2>&1
if errorlevel 1 goto neednode
if not exist "node_modules\vite\bin\vite.js" (
  echo 首次启动，正在安装项目依赖，请保持网络连接...
  call npm.cmd ci
  if errorlevel 1 goto failed
)
echo 正在启动 Snap2Space，浏览器将自动打开 %URL%
echo 使用期间请保留此窗口。按 Ctrl+C 可停止服务。
call npm.cmd run dev -- --strictPort --open
if errorlevel 1 goto failed
exit /b 0

:running
echo Snap2Space 已在运行，正在打开 %URL%
start "" "%URL%"
exit /b 0

:busy
echo 5180 端口正在运行其他网页，请检查端口占用后重试。
goto failed

:neednode
echo 请安装 Node.js 24 LTS（含 npm），然后重新双击此文件。
echo https://nodejs.org/
:failed
echo 启动未完成，请查看上方提示。
pause
exit /b 1
