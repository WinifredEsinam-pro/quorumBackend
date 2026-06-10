const Wallet = require('../../models/Wallet');
const Transaction = require('../../models/Transaction');
const AuditLog = require('../../models/AuditLog');

class WalletService {
  async getWallet(userId) {
    let wallet = await Wallet.findOne({ userId });
    
    if (!wallet) {
      wallet = await Wallet.create({
        userId,
        balance: 0,
        totalFunded: 0,
        totalSpent: 0,
      });
    }
    
    return wallet;
  }

  async getBalance(userId) {
    const wallet = await this.getWallet(userId);
    return {
      balance: wallet.balance,
      totalFunded: wallet.totalFunded,
      totalSpent: wallet.totalSpent,
    };
  }

  async getTransactionHistory(userId, page = 1, limit = 20) {
    const wallet = await this.getWallet(userId);
    const skip = (page - 1) * limit;

    const [transactions, total] = await Promise.all([
      Transaction.find({ walletId: wallet._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Transaction.countDocuments({ walletId: wallet._id }),
    ]);

    return {
      transactions,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  async getTransactionByReference(reference) {
    return await Transaction.findOne({ reference });
  }

  async creditWallet(userId, amount, description, metadata = {}) {
    const wallet = await this.getWallet(userId);
    
    // Create transaction record
    const transaction = await Transaction.create({
      reference: `TX_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      userId,
      walletId: wallet._id,
      type: 'FUNDING',
      amount,
      fiatAmount: metadata.fiatAmount,
      status: 'SUCCESS',
      description,
      metadata,
      paymentProvider: metadata.paymentProvider,
      paymentReference: metadata.paymentReference,
      completedAt: new Date(),
    });

    // Credit wallet
    await wallet.addCoins(amount, transaction._id);

    // Update transaction with wallet reference
    transaction.metadata = { ...metadata, walletUpdatedAt: new Date() };
    await transaction.save();

    // Log audit
    await AuditLog.log({
      userId,
      action: 'WALLET_FUNDING',
      entityType: 'WALLET',
      entityId: wallet._id,
      newValues: { amount, newBalance: wallet.balance },
      metadata: { transactionId: transaction._id, ...metadata },
      severity: 'INFO',
    });

    return transaction;
  }

  async debitWallet(userId, amount, description, metadata = {}) {
    const wallet = await this.getWallet(userId);
    
    if (!wallet.hasSufficientBalance(amount)) {
      const error = new Error('Insufficient balance');
      error.statusCode = 400;
      throw error;
    }

    // Create transaction record
    const transaction = await Transaction.create({
      reference: `TX_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      userId,
      walletId: wallet._id,
      type: 'VOTE_DEDUCTION',
      amount: -amount,
      status: 'PENDING',
      description,
      metadata,
    });

    try {
      // Debit wallet
      await wallet.deductCoins(amount, transaction._id);
      
      // Mark transaction as success
      transaction.status = 'SUCCESS';
      transaction.completedAt = new Date();
      await transaction.save();

      // Log audit
      await AuditLog.log({
        userId,
        action: 'VOTE_DEDUCTION',
        entityType: 'WALLET',
        entityId: wallet._id,
        newValues: { amount, newBalance: wallet.balance },
        metadata: { transactionId: transaction._id, ...metadata },
        severity: 'INFO',
      });

      return transaction;
    } catch (error) {
      transaction.status = 'FAILED';
      await transaction.save();
      throw error;
    }
  }

  async reverseTransaction(transactionId, userId, reason) {
    const transaction = await Transaction.findById(transactionId);
    if (!transaction) {
      const error = new Error('Transaction not found');
      error.statusCode = 404;
      throw error;
    }

    if (transaction.status !== 'SUCCESS') {
      const error = new Error('Cannot reverse a non-successful transaction');
      error.statusCode = 400;
      throw error;
    }

    if (transaction.reversedAt) {
      const error = new Error('Transaction already reversed');
      error.statusCode = 400;
      throw error;
    }

    const wallet = await Wallet.findById(transaction.walletId);
    
    // Reverse the transaction
    const reversalAmount = Math.abs(transaction.amount);
    const reversalType = transaction.type === 'VOTE_DEDUCTION' ? 'REVERSAL' : 'REFUND';
    
    // Create reversal transaction
    const reversal = await Transaction.create({
      reference: `REV_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      userId: transaction.userId,
      walletId: wallet._id,
      type: reversalType,
      amount: reversalAmount,
      status: 'SUCCESS',
      description: `Reversal: ${reason || 'Admin reversal'} - Original: ${transaction.reference}`,
      metadata: { originalTransactionId: transaction._id, reversedBy: userId, reason },
      completedAt: new Date(),
    });

    // Update wallet balance
    if (transaction.type === 'VOTE_DEDUCTION') {
      wallet.balance += reversalAmount;
      wallet.totalSpent -= reversalAmount;
    } else {
      wallet.balance -= reversalAmount;
      wallet.totalFunded -= reversalAmount;
    }
    await wallet.save();

    // Mark original as reversed
    transaction.reversedAt = new Date();
    transaction.reversedBy = userId;
    transaction.status = 'REVERSED';
    await transaction.save();

    // Log audit
    await AuditLog.log({
      userId,
      action: 'TRANSACTION_REVERSAL',
      entityType: 'TRANSACTION',
      entityId: transaction._id,
      oldValues: { status: transaction.status },
      newValues: { status: 'REVERSED', reversalId: reversal._id },
      metadata: { reason },
      severity: 'WARNING',
    });

    return { reversal, original: transaction };
  }
}

module.exports = new WalletService();