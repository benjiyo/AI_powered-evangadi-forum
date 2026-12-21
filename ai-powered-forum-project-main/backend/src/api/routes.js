import express from 'express';
import authRoutes from './auth/routes/auth.routes.js';
import questionRoutes from './question/routes/question.routes.js';
import answerRoutes from './answer/routes/answer.routes.js';
import ragRoutes from './rag/routes/rag.routes.js';
import chatRoutes from './chat/routes/chat.routes.js';
import adminRoutes from './admin/routes/admin.routes.js';

export const mainRouter = express.Router();

// Authentication routes
mainRouter.use('/auth', authRoutes);

// Question routes
mainRouter.use('/questions', questionRoutes);

// Answer routes
mainRouter.use('/answers', answerRoutes);

// RAG routes
mainRouter.use('/rag', ragRoutes);

// Topic chat routes
mainRouter.use('/chat', chatRoutes);

// Admin routes
mainRouter.use('/admin', adminRoutes);
