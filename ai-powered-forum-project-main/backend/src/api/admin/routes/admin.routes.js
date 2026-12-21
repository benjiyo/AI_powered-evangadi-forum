import express from 'express';
import {
  authenticateUser,
  requireAdmin,
} from '../../../middleware/authentication.js';
import {
  getAdminStatsController,
  listAdminUsersController,
  updateAdminUserController,
  deleteAdminUserController,
} from '../controller/admin.controller.js';

const router = express.Router();

router.use(authenticateUser, requireAdmin);

router.get('/stats', getAdminStatsController);
router.get('/users', listAdminUsersController);
router.patch('/users/:userId', updateAdminUserController);
router.delete('/users/:userId', deleteAdminUserController);

export default router;
