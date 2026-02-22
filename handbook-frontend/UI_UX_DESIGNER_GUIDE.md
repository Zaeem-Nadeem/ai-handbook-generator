# AI Handbook Generator - UI/UX Designer Guide

This document outlines the core user flows, available features, and the exact data structures the backend provides. Use this to design all screens, loading states, and interactions for the SaaS platform.

## 🎯 Core Value Proposition
Users upload PDF documents (company policies, technical docs, manuals), use an AI chat interface to ask questions about those documents, and automatically generate comprehensive, multi-chapter handbooks based on the selected documents.

---

## 🗺️ High-Level User Flows

### 1. Authentication Flow
*   **Sign Up / Log In**: Standard email/password or OAuth (handled via Supabase Auth).
*   **Protected Routes**: All main app features require the user to be logged in.

### 2. Document Management Flow (The "Knowledge Base")
*   **Upload**: User drags & drops a PDF.
    *   *UI Need*: Progress indicator for upload. The backend extracts text, chunks it, and generates AI embeddings. This takes a few seconds.
    *   *States*: Uploading -> Processing -> Completed / Failed.
*   **List**: User sees a list/grid of their uploaded documents.
    *   *Data displayed*: File name, file size (MB), page count, word count, upload date, status.
*   **Delete**: User can remove a document.

### 3. Interactive Chat Flow (RAG Chat)
*   **Selection**: User selects one or more documents to chat with.
*   **Messaging**: User types a question.
*   **Streaming Response**: The AI responds in real-time, streaming the text byte-by-byte (like ChatGPT).
    *   *UI Need*: A typing indicator, stopping generation, markdown rendering for the response (bolding, lists, code blocks).
*   **History**: Previous conversations are saved and can be resumed.

### 4. Handbook Generation Flow (The Core SaaS Feature)
*   **Configuration**: User selects multiple source documents, provides an optional title, and optionally defines a custom outline (or lets the AI generate one dynamically).
*   **Trigger**: User clicks "Generate Handbook".
*   **Background Processing**: The generation happens in the background via a worker queue. It can take several minutes.
    *   *UI Need*: A real-time progress bar (0% to 100%) showing the current chapter being written.
*   **Result Viewer**: Once 100% complete, the user views the massive generated handbook.
    *   *UI Need*: Table of contents navigation, markdown rendering, word count display.
*   **Export**: User can click "Download as DOCX".

### 5. Profile & Analytics Dashboard
*   **Usage Stats**: Users can see how many AI tokens they've consumed, their estimated cost, and total interactions.
*   **Admin View**: Global stats for the platform owner.

---

## 🔌 API Endpoints & UI Data Structures

The frontend communicates with a REST API and Server-Sent Events (SSE) for real-time streaming.

### 📄 Documents API

*   **`POST /api/upload` (multipart/form-data)**
    *   *Action*: Uploads a PDF.
    *   *Response*: `{ document: { id, name, size, pageCount, status: 'completed', wordCount } }`
*   **`GET /api/documents`**
    *   *Action*: Fetches all user documents.
    *   *Response*: List of Document objects.
*   **`DELETE /api/documents/:id`**

### 💬 Chat API (Streaming)

*   **`POST /api/chat/stream`**
    *   *Payload*: `{ message: "What is our leave policy?", documentIds: ["uuid-1", "uuid-2"], conversationId?: "..." }`
    *   *Action*: Opens an SSE stream.
    *   *UI Handling*: The UI listens for text chunks and appends them to the chat bubble. The stream can be aborted by the user.
*   **`GET /api/chat/:conversationId/history`**
    *   *Action*: Loads past messages.
    *   *Response*: `{ messages: [{ id, role: 'user' | 'assistant', content, created_at }] }`

### 📚 Handbook Generation API (Async + Streaming Progress)

*   **`POST /api/handbooks`**
    *   *Payload*: `{ documentIds: ["uuid"], title: "Employee Manual" }`
    *   *Action*: Starts the background job.
    *   *Response*: `{ handbook: { id, title, status: 'pending' } }`
*   **`GET /api/handbooks/:id/stream`**
    *   *Action*: Opens an SSE stream to listen for progress updates every 1 second.
    *   *Stream Data*: `{ status: 'generating', progress: 45, currentSection: 3, content: "## Chapter 3..." }`
    *   *UI Handling*: Use `progress` (0-100) for a progress bar. Optionally show the live `content` appending as chapters finish.
*   **`GET /api/handbooks`**
    *   *Action*: List all handbooks (past and present).
    *   *Data*: `{ id, title, status: 'completed'|'failed'|'generating', word_count, created_at }`
*   **`GET /api/handbooks/:id/export?format=docx`**
    *   *Action*: Downloads the handbook as a formatted Word Document.

### 📊 Analytics API

*   **`GET /api/profile/analytics`**
    *   *Data*: Token usage charts, interaction counts.

---

## 🎨 UI/UX Design Requirements

When designing the UI, please account for the following states and components:

1.  **Empty States**: Beautiful empty states for when the user has 0 documents, 0 handbooks, or an empty chat.
2.  **Loading States**: 
    *   Skeleton loaders for fetching document lists.
    *   Spinner for PDF upload & embedding processing.
    *   Chat typing bubbles `...` while waiting for the AI's first byte.
3.  **Real-time Progress Components**:
    *   A dynamic progress bar for Handbook Generation that tells the user exactly what's happening (e.g., "Drafting Chapter 3 of 10... 45%").
4.  **Markdown Renderers**:
    *   The chat responses and the final Handbooks are returned in **Markdown**. The typography hierarchy (H1, H2, H3, paragraphs, lists, code blocks, tables) needs to be styled beautifully.
5.  **Selection Controls**:
    *   Clean checkboxes to select multiple documents when starting a new chat or generating a handbook. Default to "Select All".
6.  **Responsive Layout**: 
    *   The app should ideally feature a sidebar for navigation (Chat, Documents, Handbooks, Settings) and a main content area. Make sure it collapses elegantly on mobile.
