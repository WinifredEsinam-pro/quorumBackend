const WalletService = require('./wallet.service');

class WalletController {
  async getWallet(req, res, next) {
    try {
      const wallet = await WalletService.getWallet(req.user._id);
      res.status(200).json({
        success: true,
        data: wallet,
      });
    } catch (error) {
      next(error);
    }
  }

  async getBalance(req, res, next) {
    try {
      const balance = await WalletService.getBalance(req.user._id);
      res.status(200).json({
        success: true,
        data: balance,
      });
    } catch (error) {
      next(error);
    }
  }

  async getTransactionHistory(req, res, next) {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 20;
      
      const history = await WalletService.getTransactionHistory(req.user._id, page, limit);
      res.status(200).json({
        success: true,
        data: history,
      });
    } catch (error) {
      next(error);
    }
  }

  async getTransaction(req, res, next) {
    try {
      const { reference } = req.params;
      const transaction = await WalletService.getTransactionByReference(reference);
      
      if (!transaction) {
        return res.status(404).json({
          success: false,
          message: 'Transaction not found',
        });
      }
      
      // Check if transaction belongs to user
      if (transaction.userId.toString() !== req.user._id.toString() && req.user.role !== 'ADMIN') {
        return res.status(403).json({
          success: false,
          message: 'Access denied',
        });
      }
      
      res.status(200).json({
        success: true,
        data: transaction,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new WalletController();