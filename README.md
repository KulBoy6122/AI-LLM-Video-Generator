# AI Video Pipeline

An AI-powered pipeline that converts product assets (image + description) into short marketing videos.

## Architecture

```
Client Request
     │
     ▼
Express API (POST /api/video/generate)
     │
     ├─► Input Validation (Joi)
     │
     ├─► Content Service (OpenAI GPT-4o)
     │       └─ Returns: headline, scene captions, CTA, tagline
     │
     ├─► Video Service (FFmpeg)
     │       ├─ Resize/pad product image to 1280×720
     │       ├─ Intro slide  (headline, 3s)
     │       ├─ Scene slides (captions, 4s each)
     │       ├─ Outro slide  (CTA + tagline, 4s)
     │       └─ Concatenate → final MP4
     │
     └─► Response: { videoUrl, content, jobId }
```

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env and add your OPENAI_API_KEY

# 3. Start the server
npm start
# or for development with auto-reload:
npm run dev
```

## API Usage

### Generate a Marketing Video

```
POST /api/video/generate
Content-Type: multipart/form-data
```

| Field         | Type   | Required | Description                                              |
|---------------|--------|----------|----------------------------------------------------------|
| `image`       | File   | ✅       | Product image (JPG, PNG, WebP — max 20MB)               |
| `productName` | String | ✅       | Name of the product                                      |
| `description` | String | ✅       | Product description (10–2000 chars)                      |
| `tone`        | String | ❌       | `energetic`, `professional`, `playful`, `luxurious`, `friendly` (default: `professional`) |
| `ctaText`     | String | ❌       | Call-to-action text (default: `Shop Now`)                |

**Example with curl:**

```bash
curl -X POST http://localhost:3000/api/video/generate \
  -F "image=@/path/to/product.jpg" \
  -F "productName=AirPods Pro" \
  -F "description=Premium wireless earbuds with active noise cancellation, spatial audio, and 30-hour battery life." \
  -F "tone=energetic" \
  -F "ctaText=Buy Now"
```

**Response:**

```json
{
  "success": true,
  "jobId": "550e8400-e29b-41d4-a716-446655440000",
  "videoUrl": "/outputs/550e8400-e29b-41d4-a716-446655440000.mp4",
  "content": {
    "headline": "Sound That Moves With You",
    "scenes": [
      { "caption": "Active noise cancellation blocks the world out", "duration": 4 },
      { "caption": "Spatial audio puts you inside the music", "duration": 4 },
      { "caption": "30 hours of battery — all day, every day", "duration": 4 }
    ],
    "ctaText": "Buy Now",
    "tagline": "Your world. Your sound."
  },
  "message": "Video generated successfully."
}
```

Download the video at: `http://localhost:3000/outputs/<jobId>.mp4`

### Health Check

```
GET /health
```

## Project Structure

```
ai-video-pipeline/
├── src/
│   ├── server.js              # Express app entry point
│   ├── config.js              # Centralized configuration
│   ├── routes/
│   │   └── video.js           # Route definitions + multer upload
│   ├── controllers/
│   │   └── videoController.js # Request handling + orchestration
│   └── services/
│       ├── contentService.js  # OpenAI content generation
│       └── videoService.js    # FFmpeg video rendering
├── uploads/                   # Temp upload storage (gitignored)
├── outputs/                   # Generated videos (gitignored)
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Video Output

- Resolution: 1280×720 (720p)
- Format: MP4 (H.264, web-optimized)
- Duration: ~19 seconds (3s intro + 3×4s scenes + 4s outro)
- Frame rate: 30fps
- Text overlays with fade in/out transitions
