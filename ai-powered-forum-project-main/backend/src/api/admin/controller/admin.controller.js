import { StatusCodes } from 'http-status-codes';
import {
  getAdminStatsService,
  listAdminUsersService,
  updateAdminUserService,
  deleteAdminUserService,
} from '../service/admin.service.js';

export const getAdminStatsController = async (req, res, next) => {
  try {
    const stats = await getAdminStatsService();
    res.status(StatusCodes.OK).json({ success: true, data: stats });
  } catch (error) {
    next(error);
  }
};

export const listAdminUsersController = async (req, res, next) => {
  try {
    const { search } = req.query;
    const users = await listAdminUsersService({ search });
    res.status(StatusCodes.OK).json({ success: true, data: users });
  } catch (error) {
    next(error);
  }
};

export const updateAdminUserController = async (req, res, next) => {
  try {
    const targetUserId = Number(req.params.userId);
    const { role, isActive } = req.body;
    const user = await updateAdminUserService({
      targetUserId,
      actingAdminId: req.user.id,
      role,
      isActive,
    });
    res.status(StatusCodes.OK).json({
      success: true,
      message: 'User updated successfully.',
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteAdminUserController = async (req, res, next) => {
  try {
    const targetUserId = Number(req.params.userId);
    const result = await deleteAdminUserService({
      targetUserId,
      actingAdminId: req.user.id,
    });
    res.status(StatusCodes.OK).json({
      success: true,
      message: 'User deleted successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
