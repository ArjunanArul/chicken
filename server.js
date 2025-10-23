/**
 * AI Subtitle Generator Backend Server
 * 
 * This server provides endpoints for:
 * 1. Video file upload and processing
 * 2. Audio extraction using ffmpeg
 * 3. Speech recognition using OpenAI Whisper API
 * 4. Text translation using OpenAI API
 * 5. Subtitle generation in SRT format
 * 
 * Security considerations:
 * - File upload validation and size limits
 * - Temporary file cleanup
 * - API key protection via environment variables
 * - Input sanitization and validation
 * 
 * Error handling:
 * - Comprehensive try-catch blocks
 * - Graceful failure responses
 * - Detailed error logging
 * - User-friendly error messages
 */

const express = require('express');
const multer = require('multer');
const ffmpeg = require('fluent-ffmpeg');
const OpenAI = require('openai');
const cors = require('cors');
const fs = require('fs-extra');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Middleware setup
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
  next();
});

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, 'uploads');
    fs.ensureDirSync(uploadDir);
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueId = uuidv4();
    const extension = path.extname(file.originalname);
    cb(null, `${uniqueId}${extension}`);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 500 * 1024 * 1024, // 500MB limit
  },
  fileFilter: (req, file, cb) => {
    // Validate video file types
    const allowedTypes = ['video/mp4', 'video/avi', 'video/mov', 'video/quicktime', 'video/x-msvideo'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only MP4, AVI, and MOV files are allowed.'), false);
    }
  }
});

// Temporary directories for processing
const tempDir = path.join(__dirname, 'temp');
const uploadsDir = path.join(__dirname, 'uploads');

// Ensure directories exist
fs.ensureDirSync(tempDir);
fs.ensureDirSync(uploadsDir);

/**
 * Extract audio from video file using ffmpeg
 * @param {string} videoPath - Path to the input video file
 * @param {string} audioPath - Path for the output audio file
 * @returns {Promise<string>} - Path to the extracted audio file
 */
async function extractAudio(videoPath, audioPath) {
  return new Promise((resolve, reject) => {
    console.log(`Extracting audio from ${videoPath} to ${audioPath}`);
    
    ffmpeg(videoPath)
      .output(audioPath)
      .audioCodec('pcm_s16le') // Use PCM format for better Whisper compatibility
      .audioChannels(1) // Mono audio
      .audioFrequency(16000) // 16kHz sample rate
      .on('end', () => {
        console.log('Audio extraction completed');
        resolve(audioPath);
      })
      .on('error', (err) => {
        console.error('Audio extraction failed:', err);
        reject(new Error(`Audio extraction failed: ${err.message}`));
      })
      .run();
  });
}

/**
 * Transcribe audio using OpenAI Whisper API with timestamps
 * @param {string} audioPath - Path to the audio file
 * @param {string} sourceLanguage - Source language code
 * @returns {Promise<Array>} - Array of transcription segments with timestamps
 */
async function transcribeAudio(audioPath, sourceLanguage = 'auto') {
  try {
    console.log(`Transcribing audio: ${audioPath} in language: ${sourceLanguage}`);
    
    // Prepare transcription parameters
    const transcriptionParams = {
      file: fs.createReadStream(audioPath),
      model: 'whisper-1',
      response_format: 'verbose_json',
      timestamp_granularities: ['segment']
    };
    
    // Only add language parameter if it's not 'auto'
    if (sourceLanguage !== 'auto') {
      transcriptionParams.language = sourceLanguage;
    }
    
    const transcription = await openai.audio.transcriptions.create(transcriptionParams);

    console.log('Transcription completed successfully');
    console.log('Transcription segments:', transcription.segments ? transcription.segments.length : 0);
    return transcription.segments || [];
  } catch (error) {
    console.error('Transcription failed:', error);
    console.error('Error details:', {
      message: error.message,
      status: error.status,
      code: error.code,
      type: error.type
    });
    throw new Error(`Transcription failed: ${error.message}`);
  }
}

/**
 * Translate text using OpenAI API
 * @param {string} text - Text to translate
 * @param {string} targetLanguage - Target language code
 * @param {string} sourceLanguage - Source language code
 * @returns {Promise<string>} - Translated text
 */
async function translateText(text, targetLanguage, sourceLanguage = 'en') {
  try {
    console.log(`Translating text from ${sourceLanguage} to ${targetLanguage}`);
    
    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: `You are a professional translator. Translate the following text from ${sourceLanguage} to ${targetLanguage}. Return only the translated text without any additional formatting or explanations.`
        },
        {
          role: 'user',
          content: text
        }
      ],
      max_tokens: 1000,
      temperature: 0.3
    });

    const translatedText = completion.choices[0].message.content.trim();
    console.log('Translation completed successfully');
    return translatedText;
  } catch (error) {
    console.error('Translation failed:', error);
    throw new Error(`Translation failed: ${error.message}`);
  }
}

/**
 * Convert Whisper segments to subtitle format
 * @param {Array} segments - Whisper transcription segments
 * @param {string} targetLanguage - Target language for translation
 * @param {string} sourceLanguage - Source language
 * @returns {Promise<Array>} - Formatted subtitle array
 */
async function processSubtitles(segments, targetLanguage, sourceLanguage) {
  const subtitles = [];
  
  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    
    // Format timestamps to SRT format (HH:MM:SS,mmm)
    const startTime = formatTimestamp(segment.start);
    const endTime = formatTimestamp(segment.end);
    
    // Translate text if target language is different from source
    let text = segment.text.trim();
    if (targetLanguage !== sourceLanguage && targetLanguage !== 'auto') {
      try {
        text = await translateText(text, targetLanguage, sourceLanguage);
      } catch (error) {
        console.warn(`Translation failed for segment ${i + 1}, using original text:`, error.message);
        // Keep original text if translation fails
      }
    }
    
    subtitles.push({
      id: i + 1,
      start: startTime,
      end: endTime,
      text: text
    });
  }
  
  return subtitles;
}

/**
 * Format timestamp from seconds to SRT format
 * @param {number} seconds - Time in seconds
 * @returns {string} - Formatted timestamp (HH:MM:SS,mmm)
 */
function formatTimestamp(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const milliseconds = Math.floor((seconds % 1) * 1000);
  
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')},${milliseconds.toString().padStart(3, '0')}`;
}

/**
 * Clean up temporary files
 * @param {Array} filePaths - Array of file paths to delete
 */
async function cleanupFiles(filePaths) {
  for (const filePath of filePaths) {
    try {
      if (await fs.pathExists(filePath)) {
        await fs.remove(filePath);
        console.log(`Cleaned up file: ${filePath}`);
      }
    } catch (error) {
      console.warn(`Failed to cleanup file ${filePath}:`, error.message);
    }
  }
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    success: true, 
    message: 'AI Subtitle Generator Backend is running',
    timestamp: new Date().toISOString()
  });
});

// Main subtitle generation endpoint
app.post('/api/generate-subtitles', upload.single('video'), async (req, res) => {
  const startTime = Date.now();
  let tempFiles = [];
  
  console.log('=== NEW REQUEST RECEIVED ===');
  console.log('Request body:', req.body);
  console.log('File info:', req.file ? {
    originalname: req.file.originalname,
    mimetype: req.file.mimetype,
    size: req.file.size,
    path: req.file.path
  } : 'No file');
  
  try {
    // Validate request
    if (!req.file) {
      console.log('ERROR: No file provided');
      return res.status(400).json({
        success: false,
        message: 'No video file provided. Please upload a valid video file.'
      });
    }

    const { sourceLanguage = 'auto', targetLanguage = 'en' } = req.body;
    
    // For debugging, let's try auto-detection first
    const actualSourceLanguage = sourceLanguage === 'ml' ? 'auto' : sourceLanguage;
    
    console.log(`Processing video: ${req.file.originalname}`);
    console.log(`Source language: ${sourceLanguage}, Target language: ${targetLanguage}`);
    
    const videoPath = req.file.path;
    const audioPath = path.join(tempDir, `${uuidv4()}.wav`);
    tempFiles.push(videoPath, audioPath);
    
    // Step 1: Extract audio from video
    console.log('Step 1: Extracting audio...');
    console.log('Video path:', videoPath);
    console.log('Audio path:', audioPath);
    await extractAudio(videoPath, audioPath);
    console.log('Audio extraction completed successfully');
    
    // Step 2: Transcribe audio with timestamps
    console.log('Step 2: Transcribing speech...');
    const segments = await transcribeAudio(audioPath, actualSourceLanguage);
    console.log('Transcription completed, segments count:', segments.length);
    
    if (!segments || segments.length === 0) {
      throw new Error('No speech detected in the audio file');
    }
    
    // Step 3: Process and translate subtitles
    console.log('Step 3: Processing subtitles...');
    const subtitles = await processSubtitles(segments, targetLanguage, sourceLanguage);
    
    const processingTime = Date.now() - startTime;
    console.log(`Processing completed in ${processingTime}ms`);
    
    // Return success response with subtitle data
    res.json({
      success: true,
      result: {
        subtitles: subtitles,
        metadata: {
          originalFilename: req.file.originalname,
          sourceLanguage: sourceLanguage,
          targetLanguage: targetLanguage,
          processingTimeMs: processingTime,
          segmentCount: subtitles.length
        }
      },
      message: 'Subtitles generated successfully'
    });
    
  } catch (error) {
    console.error('Subtitle generation failed:', error);
    
    // Return error response
    res.status(500).json({
      success: false,
      message: `Subtitle generation failed: ${error.message}`,
      error: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  } finally {
    // Clean up temporary files
    await cleanupFiles(tempFiles);
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'File too large. Maximum file size is 500MB.'
      });
    }
  }
  
  res.status(500).json({
    success: false,
    message: 'Internal server error occurred',
    error: process.env.NODE_ENV === 'development' ? error.message : undefined
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`AI Subtitle Generator Backend running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`API endpoint: http://localhost:${PORT}/api/generate-subtitles`);
  
  // Validate environment variables
  if (!process.env.OPENAI_API_KEY) {
    console.warn('WARNING: OPENAI_API_KEY environment variable is not set!');
    console.warn('Please set your OpenAI API key in the .env file');
  }
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\nShutting down server gracefully...');
  
  // Clean up any remaining temporary files
  try {
    await fs.remove(tempDir);
    await fs.remove(uploadsDir);
    console.log('Temporary files cleaned up');
  } catch (error) {
    console.warn('Error cleaning up temporary files:', error.message);
  }
  
  process.exit(0);
});

module.exports = app;
