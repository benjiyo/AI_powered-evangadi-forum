# Master Task List: AI-Powered Evangadi Forum

This document provides a consolidated, milestone-by-milestone breakdown of all frontend and backend tasks for the project, referencing the detailed documentation files and current completion status.

---

## Status Summary

- **Milestone 1 (Authentication)**: 100% Completed & Verified (T-00, T-04, T-05, T-06, T-07, T-08)
- **Milestone 2 (Questions & Answers + AI)**: 100% Completed & Verified (T-09, T-10, T-11, T-12, T-13, T-14, T-15, T-16, T-17, T-18, T-20, T-21)
- **Milestone 3 (Knowledge Base RAG)**: 100% Completed & Verified (T-22, T-23, T-24, T-25)
- **Test Suite**: 23/23 End-to-End API and Integration Tests Passed

---

## Milestone 1: Authentication (Auth)

_The foundation of user access. Both backend APIs and frontend pages are implemented here._

### Backend Tasks

- [x] **Task Name**: Register User (`T-04`)
  - **Status**: Completed
  - **Implementation**: `src/api/auth/controller/auth.controller.js`, `src/api/auth/service/auth.service.js`
  - **Description**: Implemented `POST /api/auth/register` to validate input, hash passwords using bcrypt, and create new user accounts in MariaDB.
  - **Reference**: `/auth/register.md`

- [x] **Task Name**: Login User (`T-05`)
  - **Status**: Completed
  - **Implementation**: `src/api/auth/controller/auth.controller.js`, `src/api/auth/service/auth.service.js`
  - **Description**: Implemented `POST /api/auth/login` to verify user credentials and issue signed JWT tokens for session management.
  - **Reference**: `/auth/login.md`

### Frontend Tasks

- [x] **Task Name**: Axios + Auth Service (`T-06`)
  - **Status**: Completed
  - **Implementation**: `src/services/api/axios.instance.js`, `src/services/auth/auth.service.js`
  - **Description**: Setup Axios interceptors to automatically attach JWT tokens to API requests and handle global 401 unauthorized redirects.

- [x] **Task Name**: Auth Page UI (`T-07`)
  - **Status**: Completed
  - **Implementation**: `src/pages/Auth/Auth.jsx`, `src/pages/Auth/Auth.module.css`
  - **Description**: Built the combined Login/Register page at `/auth` utilizing Framer Motion for smooth form transitions.
  - **Reference**: `/auth/task-auth.md`

- [x] **Task Name**: AuthContext + ProtectedRoute (`T-08`)
  - **Status**: Completed
  - **Implementation**: `src/context/AuthContext.jsx`, `src/components/common/ProtectedRoute.jsx`
  - **Description**: Created the global React authentication context and route guards to protect authenticated pages from unauthorized access.

- [x] **Task Name**: Public Landing Page (`T-00`)
  - **Status**: Completed
  - **Implementation**: `src/pages/Landing/Landing.jsx`, `src/pages/Landing/Landing.module.css`
  - **Description**: Built the unauthenticated `/` homepage to market the application and direct users to sign up or log in.
  - **Reference**: `/public/task-landing.md`

---

## Milestone 2: Questions & Answers

_The core community forum functionality, featuring AI-assisted drafting and answer evaluation._

### Backend Tasks

- [x] **Task Name**: Create Question & Auto-Embed (`T-09`)
  - **Status**: Completed
  - **Implementation**: `src/api/question/controller/question.controller.js`, `src/api/question/service/question.service.js`
  - **Description**: Implemented `POST /api/questions` to save questions, generate deterministic question hashes, and simultaneously generate 768-dim vector embeddings for semantic search.
  - **Reference**: `/question/create-question.md`

- [x] **Task Name**: List Questions (`T-10`)
  - **Status**: Completed
  - **Implementation**: `src/api/question/controller/question.controller.js`
  - **Description**: Implemented `GET /api/questions` with support for keyword search, pagination, and `filter=mine` filter.
  - **Reference**: `/question/list-questions.md`

- [x] **Task Name**: Get Single Question Details (`T-10`)
  - **Status**: Completed
  - **Implementation**: `src/api/question/controller/question.controller.js`, `src/api/question/service/question.service.js`
  - **Description**: Implemented `GET /api/questions/:questionHash` to fetch a specific question and all its associated answers.
  - **Reference**: `/question/single-question.md`

- [x] **Task Name**: Semantic Search Questions (`T-11`)
  - **Status**: Completed
  - **Implementation**: `src/api/question/service/question.service.js` (`semanticSearchQuestions`)
  - **Description**: Implemented `GET /api/questions/search` to find conceptually related questions using AI vector cosine similarity.
  - **Reference**: `/question/search-questions.md`

- [x] **Task Name**: Find Similar Questions (`T-11`)
  - **Status**: Completed
  - **Implementation**: `src/api/question/service/question.service.js` (`getSimilarQuestions`)
  - **Description**: Implemented `GET /api/questions/:questionHash/similar` to recommend related questions based on an existing question's vector.
  - **Reference**: `/question/similar-questions.md`

- [x] **Task Name**: Create Answer (`T-12`)
  - **Status**: Completed
  - **Implementation**: `src/api/answer/controller/answer.controller.js`, `src/api/answer/service/answer.service.js`
  - **Description**: Implemented `POST /api/answers` to allow users to answer community questions with strict prevention of self-answering.
  - **Reference**: `/answer/create-answer.md`

- [x] **Task Name**: AI Question Draft Coach (`T-17`)
  - **Status**: Completed
  - **Implementation**: `src/api/question/service/geminiTextCoach.service.js` (`getDraftCoachFeedback`)
  - **Description**: Implemented `POST /api/questions/draft-coach` providing real-time AI critique, suggestions, and readability scoring for draft questions.
  - **Reference**: `/question/draft-coach.md`

- [x] **Task Name**: AI Answer Fit Evaluation (`T-18`)
  - **Status**: Completed
  - **Implementation**: `src/api/question/service/geminiTextCoach.service.js` (`evaluateAnswerFit`)
  - **Description**: Implemented `POST /api/questions/:questionHash/answer-fit` to evaluate how strongly a draft answer addresses the question.
  - **Reference**: `/question/answer-fit.md`

### Frontend Tasks

- [x] **Task Name**: Layout Shell (`T-13`)
  - **Status**: Completed
  - **Implementation**: `src/components/layout/Layout.jsx`, `src/components/layout/Navbar.jsx`, `src/components/layout/Sidebar.jsx`
  - **Description**: Created the `Layout`, `Navbar`, and `Sidebar` components to wrap and navigate between protected routes with dynamic discussion headers.

- [x] **Task Name**: Dashboard Page (`T-14`)
  - **Status**: Completed
  - **Implementation**: `src/pages/Dashboard/Dashboard.jsx`, `src/pages/Dashboard/Dashboard.module.css`
  - **Description**: Built the `/dashboard` page to list questions with stats, author badges, and unified keyword/semantic search toggle.
  - **Reference**: `/dashboard/task-dashboard.md`

- [x] **Task Name**: Post Question Page (`T-15`)
  - **Status**: Completed
  - **Implementation**: `src/pages/PostQuestion/PostQuestion.jsx`, `src/pages/PostQuestion/PostQuestion.module.css`
  - **Description**: Built the `/questions/ask` form, seamlessly integrating the AI Draft Coach for real-time writing feedback, character counting, and formatting helpers.
  - **Reference**: `/post-question/task-post-question.md`

- [x] **Task Name**: Question Detail Page (`T-16` & `T-20`)
  - **Status**: Completed
  - **Implementation**: `src/pages/QuestionDetail/QuestionDetail.jsx`, `src/pages/QuestionDetail/QuestionDetail.module.css`
  - **Description**: Built the `/questions/:questionHash` (and `/question/:id`) page displaying questions with markdown styling, answers timeline, AI Answer Fit evaluator, and similar questions sidebar.
  - **Reference**: `/question-detail/task-question-detail.md`

- [x] **Task Name**: My Questions Page (`T-21`)
  - **Status**: Completed
  - **Implementation**: `src/pages/MyQuestions/MyQuestions.jsx`, `src/pages/MyQuestions/MyQuestions.module.css`
  - **Description**: Built the `/my-questions` page displaying a personalized list of only the authenticated user's authored questions.
  - **Reference**: `/my-questions/task-my-questions.md`

---

## Milestone 3: Knowledge Base (RAG)

_Advanced AI feature allowing users to upload PDFs, perform semantic searches within them, and ask AI-grounded questions._

### Backend Tasks

- [x] **Task Name**: Upload & Process RAG Document (`T-22`)
  - **Status**: Completed
  - **Implementation**: `src/api/rag/config/rag.upload.config.js`, `src/api/rag/service/rag.service.js`
  - **Description**: Implemented `POST /api/rag/documents` to securely upload PDFs, extract text via `pdf-parse`, chunk text with sliding overlap, and generate vector embeddings.
  - **Reference**: `/rag/create-document.md`

- [x] **Task Name**: Semantic Search in RAG Document (`T-23`)
  - **Status**: Completed
  - **Implementation**: `src/api/rag/service/rag.service.js` (`searchDocumentChunks`)
  - **Description**: Implemented `GET /api/rag/documents/:documentId/search` to find and return the top-K relevant text excerpts with similarity scores.
  - **Reference**: `/rag/search-document.md`

- [x] **Task Name**: AI Query Grounded in RAG Document (`T-23`)
  - **Status**: Completed
  - **Implementation**: `src/api/rag/service/rag.service.js` (`queryDocument`)
  - **Description**: Implemented `POST /api/rag/documents/:documentId/query` to generate accurate AI answers based purely on the uploaded PDF's retrieved context with exact chunk citations.
  - **Reference**: `/rag/query-document.md`

- [x] **Task Name**: Get RAG Document Metadata (`T-24`)
  - **Status**: Completed
  - **Implementation**: `src/api/rag/service/rag.service.js` (`getDocumentById`)
  - **Description**: Implemented `GET /api/rag/documents/:documentId` to fetch processing status, total pages, and chunk metadata.
  - **Reference**: `/rag/get-document-meta.md`

- [x] **Task Name**: Stream RAG Document PDF (`T-24`)
  - **Status**: Completed
  - **Implementation**: `src/api/rag/service/rag.service.js` (`getDocumentFilePath`)
  - **Description**: Implemented `GET /api/rag/documents/:documentId/file` streaming the raw PDF for inline browser preview.
  - **Reference**: `/rag/get-document-file.md`

- [x] **Task Name**: List My RAG Documents (`T-24`)
  - **Status**: Completed
  - **Implementation**: `src/api/rag/service/rag.service.js` (`listUserDocuments`)
  - **Description**: Implemented `GET /api/rag/documents` to list all PDFs uploaded by the authenticated user.
  - **Reference**: `/rag/list-documents.md`

- [x] **Task Name**: Delete RAG Document (`T-24`)
  - **Status**: Completed
  - **Implementation**: `src/api/rag/service/rag.service.js` (`deleteDocument`)
  - **Description**: Implemented `DELETE /api/rag/documents/:documentId` to remove PDF files from disk and cascade delete chunks and vectors.
  - **Reference**: `/rag/delete-document.md`

### Frontend Tasks

- [x] **Task Name**: RAG Documents Page (`T-24` & `T-25`)
  - **Status**: Completed
  - **Implementation**: `src/pages/RagDocuments/RagDocuments.jsx`, `src/pages/RagDocuments/RagDocuments.module.css`
  - **Description**: Built the `/rag-documents` page featuring a document management sidebar, drag-and-drop PDF uploader, and tabbed interface for "Ask AI Grounded Q&A", "Semantic Chunk Search", and "Inline PDF Viewer".
  - **Reference**: `/rag-documents/task-rag-documents.md`
