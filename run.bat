@echo off
echo ===================================================
echo   EduNavigator - College Discovery Platform MVP
echo ===================================================
echo.

:: Navigate to project root folder directory
cd "%~dp0"

:: Check for node_modules in backend
if not exist "backend\node_modules\" (
    echo [1/4] Installing backend dependencies...
    cd backend
    call npm install
    cd ..
) else (
    echo [1/4] Backend dependencies already installed.
)

:: Check for node_modules in frontend
if not exist "frontend\node_modules\" (
    echo [2/4] Installing frontend dependencies...
    cd frontend
    call npm install
    cd ..
) else (
    echo [2/4] Frontend dependencies already installed.
)

echo [3/4] Starting Backend Server (Port 5000)...
start "EduNavigator Backend Server" cmd /c "cd backend && npm run dev"

echo [4/4] Starting Frontend Vite Server (Port 5173)...
start "EduNavigator Frontend Dev Server" cmd /c "cd frontend && npm run dev"

echo.
echo ===================================================
echo   Services are running!
echo   - Backend API: http://localhost:5000
echo   - Frontend App: http://localhost:5173
echo ===================================================
echo.
echo Opening browser in 3 seconds...
timeout /t 3 /nobreak > nul
start http://localhost:5173
