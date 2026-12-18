import { Router } from 'express';
import {
  register,
  login,
  getMe,
  updateMe,
  changePassword,
  forgotPassword,
  resetPassword,
  deleteMe,
} from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { authLimiter, passwordResetLimiter } from '../middleware/rateLimiters.js';
import { schemas, validateBody } from '../utils/validators.js';

const router = Router();

router.post('/register', authLimiter, validateBody(schemas.register), register);
router.post('/login', authLimiter, validateBody(schemas.login), login);
router.post('/forgot-password', passwordResetLimiter, validateBody(schemas.forgotPassword), forgotPassword);
router.post('/reset-password', authLimiter, validateBody(schemas.resetPassword), resetPassword);

router.get('/me', protect, getMe);
router.patch('/me', protect, validateBody(schemas.updateProfile), updateMe);
router.put('/password', protect, authLimiter, validateBody(schemas.changePassword), changePassword);
router.delete('/me', protect, authLimiter, validateBody(schemas.deleteAccount), deleteMe);

export default router;
