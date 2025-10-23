# AI Subtitle Generator - Installation Script for Windows
# This script helps set up the backend server

Write-Host "AI Subtitle Generator - Backend Setup" -ForegroundColor Cyan
Write-Host "=====================================" -ForegroundColor Cyan

# Check if Node.js is installed
Write-Host "`nChecking Node.js installation..." -ForegroundColor Yellow
try {
    $nodeVersion = node --version
    Write-Host "✓ Node.js found: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "✗ Node.js not found. Please install Node.js from https://nodejs.org/" -ForegroundColor Red
    Write-Host "After installing Node.js, run this script again." -ForegroundColor Yellow
    exit 1
}

# Check if FFmpeg is installed
Write-Host "`nChecking FFmpeg installation..." -ForegroundColor Yellow
try {
    $ffmpegVersion = ffmpeg -version 2>$null
    if ($ffmpegVersion) {
        Write-Host "✓ FFmpeg found" -ForegroundColor Green
    } else {
        throw "FFmpeg not found"
    }
} catch {
    Write-Host "✗ FFmpeg not found. Installing via Chocolatey..." -ForegroundColor Red
    
    # Check if Chocolatey is installed
    try {
        $chocoVersion = choco --version
        Write-Host "✓ Chocolatey found: $chocoVersion" -ForegroundColor Green
    } catch {
        Write-Host "✗ Chocolatey not found. Installing Chocolatey..." -ForegroundColor Red
        Set-ExecutionPolicy Bypass -Scope Process -Force
        [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072
        iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))
    }
    
    # Install FFmpeg
    Write-Host "Installing FFmpeg..." -ForegroundColor Yellow
    choco install ffmpeg -y
    
    # Refresh PATH
    $env:PATH = [System.Environment]::GetEnvironmentVariable("PATH","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("PATH","User")
}

# Install Node.js dependencies
Write-Host "`nInstalling Node.js dependencies..." -ForegroundColor Yellow
npm install

if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Dependencies installed successfully" -ForegroundColor Green
} else {
    Write-Host "✗ Failed to install dependencies" -ForegroundColor Red
    exit 1
}

# Set up environment file
Write-Host "`nSetting up environment configuration..." -ForegroundColor Yellow
if (!(Test-Path ".env")) {
    Copy-Item "env.example" ".env"
    Write-Host "✓ Environment file created (.env)" -ForegroundColor Green
    Write-Host "⚠ Please edit .env file and add your OpenAI API key" -ForegroundColor Yellow
} else {
    Write-Host "✓ Environment file already exists" -ForegroundColor Green
}

# Final instructions
Write-Host "`n" -ForegroundColor Cyan
Write-Host "Setup Complete!" -ForegroundColor Green
Write-Host "==============" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "1. Edit .env file and add your OpenAI API key" -ForegroundColor White
Write-Host "2. Get your API key from: https://platform.openai.com/api-keys" -ForegroundColor White
Write-Host "3. Start the server: npm start" -ForegroundColor White
Write-Host "4. Open your HTML file in a browser" -ForegroundColor White
Write-Host ""
Write-Host "Server will run on: http://localhost:3001" -ForegroundColor Cyan
Write-Host "API endpoint: http://localhost:3001/api/generate-subtitles" -ForegroundColor Cyan
Write-Host ""
Write-Host "For development mode: npm run dev" -ForegroundColor Yellow
