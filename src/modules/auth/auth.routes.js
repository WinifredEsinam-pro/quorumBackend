const express = require('express');
const router = express.Router();
const AuthController = require('./auth.controller');
const { validate } = require('../../middleware/validate');
const { authMiddleware } = require('../../middleware/auth');
const { authLimiter } = require('../../middleware/rateLimit');
const {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} = require('./auth.validator');

// Public routes
router.post('/register', authLimiter, validate(registerSchema), AuthController.register);
router.post('/login', authLimiter, validate(loginSchema), AuthController.login);
router.post('/refresh-token', validate(refreshTokenSchema), AuthController.refreshToken);
router.post('/forgot-password', validate(forgotPasswordSchema), AuthController.forgotPassword);
router.post('/reset-password', validate(resetPasswordSchema), AuthController.resetPassword);

// Protected routes
router.use(authMiddleware);
router.post('/logout', AuthController.logout);
router.get('/profile', AuthController.getProfile);
router.post('/change-password', validate(changePasswordSchema), AuthController.changePassword);

module.exports = router;