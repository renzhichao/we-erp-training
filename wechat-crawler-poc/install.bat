@echo off
chcp 65001 >nul
echo ========================================
echo 微信聊天记录采集器 - 安装脚本
echo ========================================
echo.

REM 检查Python是否已安装
python --version >nul 2>&1
if errorlevel 1 (
    echo ❌ 未检测到Python，请先安装Python 3.8+
    echo 下载地址: https://www.python.org/downloads/
    pause
    exit /b 1
)

echo ✅ 检测到Python版本:
python --version
echo.

REM 创建虚拟环境
echo 📦 正在创建虚拟环境...
python -m venv venv
if errorlevel 1 (
    echo ❌ 创建虚拟环境失败
    pause
    exit /b 1
)
echo ✅ 虚拟环境创建成功
echo.

REM 激活虚拟环境并安装依赖
echo 📥 正在安装依赖包...
call venv\Scripts\activate.bat
pip install -r requirements.txt --default-timeout=100
if errorlevel 1 (
    echo ❌ 依赖安装失败
    pause
    exit /b 1
)
echo ✅ 依赖安装成功
echo.

REM 创建必要的目录
echo 📁 正在创建输出目录...
if not exist "output" mkdir output
if not exist "logs" mkdir logs
if not exist "reference_images" mkdir reference_images
echo ✅ 目录创建成功
echo.

echo ========================================
echo ✅ 安装完成！
echo ========================================
echo.
echo 下一步操作：
echo 1. 确保微信PC客户端已启动并登录
echo 2. 编辑 config.py 配置目标联系人
echo 3. 运行: venv\Scripts\activate.bat
echo 4. 运行: python crawler.py
echo.
pause
