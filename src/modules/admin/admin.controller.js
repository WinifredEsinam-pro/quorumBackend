const AdminService = require('./admin.service');

class AdminController {
  async getDashboardStats(req, res, next) {
    try {
      const stats = await AdminService.getDashboardStats();
      res.status(200).json({
        success: true,
        data: stats,
      });
    } catch (error) {
      next(error);
    }
  }

  async getUsers(req, res, next) {
    try {
      const { role, isActive, search, page = 1, limit = 20 } = req.query;
      const filters = { role, isActive: isActive === 'true' ? true : isActive === 'false' ? false : undefined, search };
      
      const result = await AdminService.getUsers(filters, parseInt(page), parseInt(limit));
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async getUserDetails(req, res, next) {
    try {
      const { userId } = req.params;
      const result = await AdminService.getUserDetails(userId);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateUserStatus(req, res, next) {
    try {
      const { userId } = req.params;
      const { isActive } = req.body;
      
      const user = await AdminService.updateUserStatus(userId, isActive);
      res.status(200).json({
        success: true,
        message: `User ${isActive ? 'activated' : 'deactivated'} successfully`,
        data: user,
      });
    } catch (error) {
      next(error);
    }
  }

  async getCampaigns(req, res, next) {
    try {
      const { status, createdBy, search, page = 1, limit = 20 } = req.query;
      const filters = { status, createdBy, search };
      
      const result = await AdminService.getCampaigns(filters, parseInt(page), parseInt(limit));
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async getTransactions(req, res, next) {
    try {
      const { type, status, userId, startDate, endDate, page = 1, limit = 20 } = req.query;
      const filters = { type, status, userId, startDate, endDate };
      
      const result = await AdminService.getAllTransactions(filters, parseInt(page), parseInt(limit));
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async getAuditLogs(req, res, next) {
    try {
      const { userId, action, severity, startDate, endDate, page = 1, limit = 50 } = req.query;
      const filters = { userId, action, severity, startDate, endDate };
      
      const result = await AdminService.getAuditLogs(filters, parseInt(page), parseInt(limit));
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async reverseTransaction(req, res, next) {
    try {
      const { transactionId } = req.params;
      const { reason } = req.body;
      
      const result = await AdminService.reverseTransaction(transactionId, req.user._id, reason);
      res.status(200).json({
        success: true,
        message: 'Transaction reversed successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AdminController();