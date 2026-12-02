@echo off
chcp 65001 >nul
setlocal

echo ============================================
echo   论径 (LunJing) 一键启动
echo ============================================

rem 1. 检查 Node.js 是否安装
where node >nul 2>nul
if errorlevel 1 (
    echo [错误] 未检测到 Node.js
    echo 请先到 https://nodejs.org/ 下载安装 LTS 版本
    echo 安装完成后重新双击本文件
    echo.
    pause
    exit /b 1
)

rem 2. 进入 blog-v3 目录
cd /d "%~dp0blog-v3"

rem 3. 首次运行：安装依赖
if not exist "node_modules" (
    echo.
    echo [1/3] 首次运行，正在安装依赖（可能需要几分钟）...
    call npm install
    if errorlevel 1 (
        echo.
        echo [错误] 依赖安装失败，请检查网络后重试
        pause
        exit /b 1
    )
)

rem 4. 首次运行：打包项目
if not exist "dist" (
    echo.
    echo [2/3] 首次运行，正在打包项目（可能需要几分钟）...
    call npm run build
    if errorlevel 1 (
        echo.
        echo [错误] 打包失败
        pause
        exit /b 1
    )
)

rem 5. 启动服务
echo.
echo [3/3] 正在启动服务...
echo 访问地址：http://localhost:8765
echo 关闭本窗口即可停止服务。
echo.
start "" http://localhost:8765
node server.js

echo.
echo 服务已停止。
pause
