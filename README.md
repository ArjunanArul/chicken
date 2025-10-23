# AI Subtitle Generator Backend

A Node.js backend server that provides AI-powered subtitle generation using OpenAI's Whisper API for speech recognition and GPT for translation.

## Features

- **Video Upload**: Accept video files (MP4, AVI, MOV) up to 500MB
- **Audio Extraction**: Extract audio from video files using FFmpeg
- **Speech Recognition**: Transcribe audio with timestamps using OpenAI Whisper API
- **Translation**: Translate transcribed text using OpenAI GPT API
- **Subtitle Generation**: Output subtitles in SRT format with proper timestamps
- **Error Handling**: Comprehensive error handling and validation
- **File Cleanup**: Automatic cleanup of temporary files

## Prerequisites

- Node.js (v16 or higher)
- FFmpeg installed on your system
- OpenAI API key

### Installing FFmpeg

**Windows:**
```bash
# Using Chocolatey
choco install ffmpeg

# Or download from https://ffmpeg.org/download.html
```

**macOS:**
```bash
brew install ffmpeg
```

**Linux (Ubuntu/Debian):**
```bash
sudo apt update
sudo apt install ffmpeg
```

## Installation

1. **Clone or download the project files**

2. **Install dependencies:**
```bash
npm install
```

3. **Set up environment variables:**
```bash
# Copy the example environment file
cp env.example .env

# Edit .env and add your OpenAI API key
OPENAI_API_KEY=your_actual_api_key_here
```

4. **Get your OpenAI API key:**
   - Visit [OpenAI Platform](https://platform.openai.com/api-keys)
   - Create a new API key
   - Add it to your `.env` file

## Usage

### Development Mode
```bash
npm run dev
```

### Production Mode
```bash
npm start
```

The server will start on `http://localhost:3001` (or the port specified in your `.env` file).

## API Endpoints

### Health Check
```
GET /health
```
Returns server status and basic information.

### Generate Subtitles
```
POST /api/generate-subtitles
```

**Request:**
- Method: POST
- Content-Type: multipart/form-data
- Body:
  - `video`: Video file (required)
  - `sourceLanguage`: Source language code (optional, default: 'auto')
  - `targetLanguage`: Target language code (optional, default: 'en')

**Response:**
```json
{
  "success": true,
  "result": {
    "subtitles": [
      {
        "id": 1,
        "start": "00:00:01,230",
        "end": "00:00:04,500",
        "text": "Translated subtitle text"
      }
    ],
    "metadata": {
      "originalFilename": "video.mp4",
      "sourceLanguage": "auto",
      "targetLanguage": "en",
      "processingTimeMs": 15000,
      "segmentCount": 10
    }
  },
  "message": "Subtitles generated successfully"
}
```

## Supported Languages

The API supports all languages that OpenAI Whisper can detect. Common language codes:

- `en`: English
- `es`: Spanish
- `fr`: French
- `de`: German
- `it`: Italian
- `pt`: Portuguese
- `ru`: Russian
- `ja`: Japanese
- `ko`: Korean
- `zh`: Chinese
- `hi`: Hindi
- `ml`: Malayalam
- `auto`: Auto-detect (default)

## Error Handling

The API returns structured error responses:

```json
{
  "success": false,
  "message": "Error description",
  "error": "Detailed error information (development only)"
}
```

Common error scenarios:
- Invalid file type
- File too large (>500MB)
- Missing OpenAI API key
- Audio extraction failure
- Transcription failure
- Translation failure

## Security Considerations

- File upload validation and size limits
- Temporary file cleanup after processing
- API key protection via environment variables
- Input sanitization and validation
- CORS configuration for frontend integration

## File Structure

```
├── server.js          # Main server file
├── package.json       # Dependencies and scripts
├── env.example        # Environment variables template
├── uploads/           # Temporary video uploads (auto-created)
├── temp/             # Temporary audio files (auto-created)
└── README.md         # This file
```

## Troubleshooting

### Common Issues

1. **FFmpeg not found:**
   - Ensure FFmpeg is installed and available in your system PATH
   - Test with: `ffmpeg -version`

2. **OpenAI API errors:**
   - Verify your API key is correct
   - Check your OpenAI account has sufficient credits
   - Ensure the API key has the necessary permissions

3. **File upload issues:**
   - Check file size (max 500MB)
   - Verify file format (MP4, AVI, MOV)
   - Ensure sufficient disk space

4. **Memory issues:**
   - Large video files may require more memory
   - Consider increasing Node.js memory limit: `node --max-old-space-size=4096 server.js`

### Logs

The server provides detailed logging for debugging:
- File upload and processing steps
- API call status
- Error details
- Performance metrics

## Development

### Adding New Features

1. **New API endpoints:** Add routes in `server.js`
2. **Additional file formats:** Update multer configuration
3. **New languages:** Add to supported languages list
4. **Enhanced error handling:** Extend error middleware

### Testing

Test the API using tools like:
- Postman
- curl
- Your frontend application

Example curl command:
```bash
curl -X POST http://localhost:3001/api/generate-subtitles \
  -F "video=@path/to/your/video.mp4" \
  -F "sourceLanguage=auto" \
  -F "targetLanguage=en"
```

## License

MIT License - see LICENSE file for details.

## Support

For issues and questions:
1. Check the troubleshooting section
2. Review server logs for error details
3. Verify all prerequisites are installed
4. Ensure environment variables are properly configured
