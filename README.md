# AI-Powered Handbook Generator

Full-stack SaaS application for generating comprehensive handbooks from PDF documents using AI (Cohere Command + embeddings) with RAG (Retrieval-Augmented Generation).

## Features

- 📄 **PDF Upload & Processing**: Upload PDFs, extract text, and generate embeddings
- 💬 **RAG-Powered Chat**: Ask questions about your documents with context-aware responses
- 📚 **Handbook Generation**: Generate 20,000+ word structured handbooks with real-time streaming
- 📥 **Export**: Download completed handbooks as DOCX (Table of Contents, bookmarks)
- 📊 **Analytics & Cost Tracking**: Monitor token usage and AI costs with interactive charts
- 🔐 **Authentication**: Secure user authentication with Supabase Auth
- ⚡ **Real-time Updates**: Server-Sent Events (SSE) for streaming responses
- 🎯 **Background Jobs**: Priority-based job queue with BullMQ for handbook generation

## Tech Stack

### Backend
- Node.js 20+ with Express
- Cohere (Command model + embed-multilingual-v2.0 for RAG)
- Supabase (PostgreSQL + pgvector)
- BullMQ + Redis for background jobs
- Winston for logging
- Sentry for error tracking

### Frontend
- Next.js 16 (App Router)
- React 19 + TypeScript
- Tailwind CSS v4
- Zustand for state management
- Recharts for analytics visualization
- Axios for HTTP requests

## Setup Instructions

### Prerequisites
- Node.js 20+
- Redis (for BullMQ)
- Supabase account
- Cohere API key

### Backend Setup

1. Navigate to backend directory:
```bash
cd handbook-backend
```

2. Install dependencies:
```bash
npm install
```

3. Copy `.env.example` to `.env` and fill in your credentials:
```bash
cp .env.example .env
```

4. Set up Supabase database:
   - Create a new Supabase project
   - Run the SQL schema from `database/schema.sql` in the Supabase SQL editor

5. Start Redis (required for BullMQ):
```bash
# On macOS with Homebrew
brew services start redis

# On Linux
sudo systemctl start redis

# Or use Docker
docker run -d -p 6379:6379 redis
```

6. Start the backend server:
```bash
npm start
# Or for development with auto-reload
npm run dev
```

7. Start the handbook worker (in a separate terminal):
```bash
npm run worker
```

### Frontend Setup

1. Navigate to frontend directory:
```bash
cd handbook-frontend
```

2. Install dependencies:
```bash
npm install
```

3. Copy `.env.local.example` to `.env.local` and fill in your credentials:
```bash
cp .env.local.example .env.local
```

4. Start the development server:
```bash
npm run dev
```

5. Open [http://localhost:3000](http://localhost:3000) in your browser

## Project Structure

```
.
├── handbook-backend/          # Backend Express server
│   ├── config/                 # Configuration files
│   ├── controllers/            # Route controllers
│   ├── middleware/             # Express middleware
│   ├── routes/                 # API routes
│   ├── services/               # Business logic services
│   ├── utils/                  # Utility functions
│   ├── workers/                # Background job workers
│   └── prompts/                # AI prompts
│
└── handbook-frontend/          # Next.js frontend
    ├── src/
    │   ├── app/                # Next.js app router pages
    │   ├── components/         # React components
    │   ├── lib/                # Utility libraries
    │   ├── store/              # Zustand stores
    │   └── types/              # TypeScript types
```

## API Endpoints

### Authentication
- `GET /api/auth/me` - Get current user

### Documents
- `POST /api/upload` - Upload PDF document
- `GET /api/documents` - Get user's documents
- `GET /api/documents/:id` - Get single document
- `DELETE /api/documents/:id` - Delete document

### Chat
- `POST /api/chat/message` - Send chat message (non-streaming)
- `POST /api/chat/stream` - Stream chat response (SSE)

### Handbooks
- `POST /api/handbooks` - Create handbook generation job
- `GET /api/handbooks` - Get user's handbooks
- `GET /api/handbooks/:id` - Get single handbook
- `GET /api/handbooks/:id/stream` - Stream generation progress (SSE)
- `GET /api/handbooks/:id/export` - Export as DOCX

### Analytics
- `GET /api/analytics/me` - Get current user usage stats

### Admin
- `GET /api/admin/stats` - Get global analytics (admin only)

## Environment Variables

### Backend (.env)
```
PORT=3001
NODE_ENV=development
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_KEY=your_supabase_service_key
SUPABASE_ANON_KEY=your_supabase_anon_key
COHERE_API_KEY=your_cohere_api_key
REDIS_HOST=localhost
REDIS_PORT=6379
SENTRY_DSN=your_sentry_dsn (optional)
```

### Frontend (.env.local)
```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
NEXT_PUBLIC_API_URL=http://localhost:3001
```

## Usage

1. **Sign Up/Login**: Create an account or sign in
2. **Upload Documents**: Upload PDF files to process
3. **Chat**: Ask questions about your documents
4. **Generate Handbook**: Select documents and generate a comprehensive handbook
5. **View Analytics**: Check your usage and costs in the profile page

## Development

### Running in Development Mode

Backend:
```bash
cd handbook-backend
npm run dev
```

Frontend:
```bash
cd handbook-frontend
npm run dev
```

Worker (separate terminal):
```bash
cd handbook-backend
npm run worker
```

## License

ISC
