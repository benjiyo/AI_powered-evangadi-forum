import express from 'express';
import { authenticateUser } from '../../../middleware/authentication.js';
import {
  listChatRoomsController,
  createChatRoomController,
  getRoomMessagesController,
  postRoomMessageController,
} from '../controller/chat.controller.js';

const router = express.Router();

router.use(authenticateUser);

router.get('/rooms', listChatRoomsController);
router.post('/rooms', createChatRoomController);
router.get('/rooms/:roomId/messages', getRoomMessagesController);
router.post('/rooms/:roomId/messages', postRoomMessageController);

export default router;
