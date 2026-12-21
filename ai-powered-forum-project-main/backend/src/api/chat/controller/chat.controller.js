import { StatusCodes } from 'http-status-codes';
import {
  listChatRoomsService,
  createChatRoomService,
  getRoomMessagesService,
  postRoomMessageService,
} from '../service/chat.service.js';

export const listChatRoomsController = async (req, res, next) => {
  try {
    const rooms = await listChatRoomsService();
    res.status(StatusCodes.OK).json({ success: true, data: rooms });
  } catch (error) {
    next(error);
  }
};

export const createChatRoomController = async (req, res, next) => {
  try {
    const { name, description } = req.body;
    const room = await createChatRoomService({
      name,
      description,
      userId: req.user.id,
    });
    res.status(StatusCodes.CREATED).json({
      success: true,
      message: 'Topic room created.',
      data: room,
    });
  } catch (error) {
    next(error);
  }
};

export const getRoomMessagesController = async (req, res, next) => {
  try {
    const roomId = Number(req.params.roomId);
    const result = await getRoomMessagesService(roomId);
    res.status(StatusCodes.OK).json({
      success: true,
      room: result.room,
      data: result.messages,
    });
  } catch (error) {
    next(error);
  }
};

export const postRoomMessageController = async (req, res, next) => {
  try {
    const roomId = Number(req.params.roomId);
    const { content } = req.body;
    const message = await postRoomMessageService({
      roomId,
      userId: req.user.id,
      content,
    });
    res.status(StatusCodes.CREATED).json({
      success: true,
      data: message,
    });
  } catch (error) {
    next(error);
  }
};
