# AI-Powered Evangadi Forum

A modern, full-stack developer community platform built with Express 5, React 19, MySQL/MariaDB, and Google Gemini Generative AI. Features real-time AI drafting assistance, answer evaluation, vector-based semantic search with cosine similarity, and a full Retrieval-Augmented Generation (RAG) knowledge base system for uploaded PDF documents.

---

## 🌟 Key Features

### Milestone 1: Authentication System
- **Secure Registration & Login**: Password hashing with `bcryptjs`, email uniqueness checks, input validation using `express-validator`.
- **JWT Session Management**: Signed tokens, automatic expiration, header authorization (`Bearer <token>`).
- **Frontend Route Protection**: Global `AuthContext`, Axios request interceptors attaching auth headers, automated redirection to login on unauthorized access.
- **Engaging UI**: Polished landing page and fluid animated login/register tabs powered by `framer-motion`.

### Milestone 2: Questions & Answers with AI Integration
- **Post & Manage Questions**: Markdown formatting support, tag chips, deterministic hash generation (`question_hash`).
- **Dual Search Modes**:
  - **Keyword Search**: Quick text and tag-based filtering.
  - **Vector Semantic Search**: Matches concepts and intent using 768-dimensional vector embeddings and cosine similarity.
- **AI Question Draft Coach**: Real-time writing feedback providing quality scores, title critiques, and actionable suggestions before posting.
- **AI Answer Fit Evaluation**: Compares an answer draft against the question to provide an alignment score, tone feedback, and relevance check.
- **Community Answers Timeline**: Markdown rendering with syntax highlighting, author attribution, and self-answer prevention.
- **Related & Similar Questions**: Automatically suggests conceptually related community questions based on vector proximity.
- **Personalized "My Questions"**: Filtered view of questions authored by the current user.

### Milestone 3: Knowledge Base & RAG System
- **PDF Document Upload**: Secure file handling via Multer, metadata extraction, and storage.
- **Text Extraction & Chunking**: Extracts text with `pdf-parse` and segments into configurable text chunks with sliding overlap.
- **Chunk Vector Embeddings**: Generates and stores 768-dimensional embeddings for all document chunks.
- **In-Document Semantic Search**: Returns the most relevant excerpts with similarity confidence percentages.
- **Grounded AI Answering**: Generates answers strictly restricted to the content of the uploaded document, complete with source chunk citations.
- **Integrated PDF Preview**: Streamed PDF endpoint allowing full in-browser document reading alongside the AI tools.
- **Document Management**: Complete metadata inspection and cascading deletion.

---

## 🛠️ Tech Stack

- **Backend**: Node.js (ES Modules), Express 5, MariaDB / MySQL (`mysql2`), `@google/genai`, `jsonwebtoken`, `bcryptjs`, `express-validator`, `multer`, `pdf-parse`
- **Frontend**: React 19, Vite 8, React Router v7, `framer-motion`, `lucide-react`, `react-markdown`, Axios
- **Database**: MariaDB 10.4 / MySQL 8.0 (Relational tables + Vector coordinates storage)

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js**: v18.0.0 or higher
- **MariaDB / MySQL**: running locally (e.g., via XAMPP or native service) on port `3306`

### 2. Database Initialization
Ensure your MySQL server is running, then execute the schema file:
```bash
# In MySQL CLI or phpMyAdmin:
CREATE DATABASE IF NOT EXISTS evangadi_forum;
USE evangadi_forum;
SOURCE ./backend/db/schema.sql;
```

### 3. Backend Setup
Navigate to the `backend` folder and install dependencies:
```bash
cd backend
npm install
```

Configure `backend/.env`:
```env
PORT=3777
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=evangadi_forum
JWT_SECRET=supersecretjwtkey_change_in_production
GEMINI_API_KEY=your_gemini_api_key_here
```
*(Note: If `GEMINI_API_KEY` is omitted, the system automatically uses robust 768-dimensional deterministic fallback embeddings and heuristic coaches for offline testing).*

Start the backend server:
```bash
npm run dev
# or: node index.js
```
The server will start on [http://localhost:3777](http://localhost:3777).

### 4. Frontend Setup
Navigate to the `frontend` folder and install dependencies:
```bash
cd ../frontend
npm install
```

Configure `frontend/.env`:
```env
VITE_API_BASE_URL=http://localhost:3777
```

Start the frontend development server:
```bash
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## 🧪 Testing & Verification

An end-to-end integration test suite is included in `backend/test/e2e-test.js` covering all 23 key capabilities across all three milestones:

```bash
cd backend
node test/e2e-test.js
```

### Test Coverage Highlights:
- User registration, login, and JWT generation
- Input validations and duplicate registration checks
- Question creation with automated vector generation
- Question listing, keyword search, and author filtering
- Semantic question search with cosine similarity scoring
- Similar question recommendations
- Answer submission and self-answer prevention checks
- AI Question Draft Coach evaluation
- AI Answer Fit evaluation
- PDF upload, text parsing, and chunk embedding
- RAG semantic chunk search
- RAG grounded Q&A with chunk citations
- RAG PDF streaming preview and cascade deletion

---

## 📁 Project Structure

```text
ai-powered-forum-project-main/
├── backend/
│   ├── db/
│   │   ├── connect.js              # MySQL connection pool (Promise-based)
│   │   └── schema.sql              # Database schema (7 tables)
│   ├── src/
│   │   ├── api/
│   │   │   ├── auth/               # User registration, login, JWT verification
│   │   │   ├── question/           # Questions, semantic search, AI draft coach
│   │   │   ├── answer/             # Community answers & self-answer guards
│   │   │   ├── rag/                # PDF upload, chunking, embeddings, grounded Q&A
│   │   │   └── routes.js           # API root router
│   │   ├── app.js                  # Express middleware configuration
│   │   └── middleware/             # Auth guards & error handlers
│   ├── test/
│   │   └── e2e-test.js             # 23-step automated E2E test suite
│   ├── index.js                    # Server entry point
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/             # Navbar, Sidebar, Layout, Cards, ProtectedRoute
│   │   ├── context/                # AuthContext & session state
│   │   ├── pages/
│   │   │   ├── Landing/            # Public hero & feature overview
│   │   │   ├── Auth/               # Login & Register with Framer Motion
│   │   │   ├── Dashboard/          # Questions feed, stats, semantic search
│   │   │   ├── PostQuestion/       # Question form with AI Draft Coach
│   │   │   ├── QuestionDetail/     # Answers list, AI Answer Fit, similar questions
│   │   │   ├── MyQuestions/        # Authored questions view
│   │   │   └── RagDocuments/       # PDF management, RAG search & Grounded AI Q&A
│   │   ├── services/               # Axios API client & endpoints
│   │   ├── App.jsx                 # Route definitions & guards
│   │   └── main.jsx                # Application root
│   ├── vite.config.js
│   └── package.json
└── tasks/
    └── MASTER_TASK_LIST.md         # Comprehensive task tracking & specifications
```
