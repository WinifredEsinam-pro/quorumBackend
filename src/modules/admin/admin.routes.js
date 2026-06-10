const express = require('express');
const router = express.Router();
const AdminController = require('./admin.controller');
const { authMiddleware, restrictTo } = require('../../middleware/auth');

router.use(authMiddleware);
router.use(restrictTo('ADMIN'));

// Dashboard
router.get('/dashboard/stats', AdminController.getDashboardStats);

// User management
router.get('/users', AdminController.getUsers);
router.get('/users/:userId', AdminController.getUserDetails);
router.patch('/users/:userId/status', AdminController.updateUserStatus);

// Campaign management
router.get('/campaigns', AdminController.getCampaigns);

// Transaction management
router.get('/transactions', AdminController.getTransactions);
router.post('/transactions/:transactionId/reverse', AdminController.reverseTransaction);

// Audit logs
router.get('/audit-logs', AdminController.getAuditLogs);

module.exports = router;