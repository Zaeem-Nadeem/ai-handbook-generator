# Quick Start Guide

## Prerequisites Checklist

- [ ] Node.js 20+ installed
- [ ] Redis installed and running
- [ ] Supabase account created
- [ ] Gemini API key obtained

## Step-by-Step Setup

### 1. Database Setup

1. Go to your Supabase project dashboard
2. Navigate to SQL Editor
3. Run the SQL from `handbook-backend/database/schema.sql`
4. This creates all necessary tables and the vector search function

### 2. Backend Setup

```bash
cd handbook-backend
npm install
cp .env.example .env
# Edit .env with your credentials
npm start
```

In a separate terminal:
```bash
cd handbook-backend
npm run worker
```

### 3. Frontend Setup

```bash
cd handbook-frontend
npm install
cp .env.local.example .env.local
# Edit .env.local with your credentials
npm run dev
```

### 4. Access the Application

- Frontend: http://localhost:3000
- Backend API: http://localhost:3001

## First Use

1. Sign up for a new account
2. Upload a PDF document
3. Wait for processing (embeddings generation)
4. Try the chat feature to ask questions
5. Generate a handbook from your documents

## Troubleshooting

### Redis Connection Error
- Make sure Redis is running: `redis-cli ping` should return `PONG`
- Check Redis host/port in `.env`

### Supabase Connection Error
- Verify your Supabase URL and keys in `.env`
- Make sure you ran the database schema SQL

### Gemini API Error
- Check your API key is correct
- Verify you have quota/credits in Google AI Studio

### Embedding Generation Fails
- Check Gemini API key and quota
- Verify the embedding model name is correct

## Environment Variables Reference

### Backend (.env)
```
PORT=3001
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_SERVICE_KEY=your_service_role_key
SUPABASE_ANON_KEY=your_anon_key
GEMINI_API_KEY=your_gemini_api_key
REDIS_HOST=localhost
REDIS_PORT=6379
```

### Frontend (.env.local)
```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
NEXT_PUBLIC_API_URL=http://localhost:3001
```

## Next Steps

- Read the full README.md for detailed documentation
- Check the implementation plan for architecture details
- Customize prompts in `handbook-backend/prompts/`
- Adjust rate limits in `handbook-backend/middleware/rateLimiter.js`
