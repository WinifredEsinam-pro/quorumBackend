const User = require('../../models/User');
const Campaign = require('../../models/Campaign');
const Vote = require('../../models/Vote');
const Transaction = require('../../models/Transaction');
const AuditLog = require('../../models/AuditLog');
const WalletService = require('../wallet/wallet.service');

class AdminService {
  async getDashboardStats() {
    const [
      totalUsers,
      totalOrganizers,
      totalVoters,
      totalCampaigns,
      activeCampaigns,
      totalVotes,
      totalTransactions,
      totalRevenue,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'ORGANIZER' }),
      User.countDocuments({ role: 'VOTER' }),
      Campaign.countDocuments(),
      Campaign.countDocuments({ status: 'ACTIVE' }),
      Vote.countDocuments({ status: 'CONFIRMED' }),
      Transaction.countDocuments({ type: 'FUNDING', status: 'SUCCESS' }),
      Transaction.aggregate([
        { $match: { type: 'FUNDING', status: 'SUCCESS' } },
        { $group: { _id: null, total: { $sum: '$fiatAmount' } } },
      ]),
    ]);

    return {
      users: { total: totalUsers, organizers: totalOrganizers, voters: totalVoters },
      campaigns: { total: totalCampaigns, active: activeCampaigns },
      votes: { total: totalVotes },
      revenue: totalRevenue[0]?.total || 0,
      transactions: { total: totalTransactions },
    };
  }

  async getUsers(filters = {}, page = 1, limit = 20) {
    const query = {};
    
    if (filters.role) query.role = filters.role;
    if (filters.isActive !== undefined) query.isActive = filters.isActive;
    if (filters.search) {
      query.$or = [
        { email: { $regex: filters.search, $options: 'i' } },
        { firstName: { $regex: filters.search, $options: 'i' } },
        { lastName: { $regex: filters.search, $options: 'i' } },
      ];
    }

    const skip = (page - 1) * limit;
    
    const [users, total] = await Promise.all([
      User.find(query)
        .select('-passwordHash -refreshTokens')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      User.countDocuments(query),
    ]);

    return {
      users,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async getUserDetails(userId) {
    const user = await User.findById(userId).select('-passwordHash -refreshTokens');
    if (!user) {
      throw new Error('User not found');
    }
    
    const wallet = await WalletService.getWallet(userId);
    const transactions = await Transaction.find({ userId }).sort({ createdAt: -1 }).limit(50);
    const votes = await Vote.find({ userId }).populate('campaignId nomineeId').sort({ createdAt: -1 }).limit(50);
    
    return { user, wallet, transactions, votes };
  }

  async updateUserStatus(userId, isActive) {
    const user = await User.findByIdAndUpdate(
      userId,
      { isActive },
      { new: true }
    ).select('-passwordHash -refreshTokens');
    
    if (!user) {
      throw new Error('User not found');
    }
    
    await AuditLog.log({
      userId: userId,
      action: 'ADMIN_ACTION',
      entityType: 'USER',
      entityId: userId,
      oldValues: { isActive: !isActive },
      newValues: { isActive },
      severity: 'WARNING',
    });
    
    return user;
  }

  async getCampaigns(filters = {}, page = 1, limit = 20) {
    const query = {};
    
    if (filters.status) query.status = filters.status;
    if (filters.createdBy) query.createdBy = filters.createdBy;
    if (filters.search) {
      query.title = { $regex: filters.search, $options: 'i' };
    }

    const skip = (page - 1) * limit;
    
    const [campaigns, total] = await Promise.all([
      Campaign.find(query)
        .populate('createdBy', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Campaign.countDocuments(query),
    ]);

    return {
      campaigns,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async getAllTransactions(filters = {}, page = 1, limit = 20) {
    const query = {};
    
    if (filters.type) query.type = filters.type;
    if (filters.status) query.status = filters.status;
    if (filters.userId) query.userId = filters.userId;
    if (filters.startDate) {
      query.createdAt = { $gte: new Date(filters.startDate) };
    }
    if (filters.endDate) {
      query.createdAt = { ...query.createdAt, $lte: new Date(filters.endDate) };
    }

    const skip = (page - 1) * limit;
    
    const [transactions, total] = await Promise.all([
      Transaction.find(query)
        .populate('userId', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Transaction.countDocuments(query),
    ]);

    return {
      transactions,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async getAuditLogs(filters = {}, page = 1, limit = 50) {
    const query = {};
    
    if (filters.userId) query.userId = filters.userId;
    if (filters.action) query.action = filters.action;
    if (filters.severity) query.severity = filters.severity;
    if (filters.startDate) {
      query.createdAt = { $gte: new Date(filters.startDate) };
    }
    if (filters.endDate) {
      query.createdAt = { ...query.createdAt, $lte: new Date(filters.endDate) };
    }

    const skip = (page - 1) * limit;
    
    const [logs, total] = await Promise.all([
      AuditLog.find(query)
        .populate('userId', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      AuditLog.countDocuments(query),
    ]);

    return {
      logs,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async reverseTransaction(transactionId, userId, reason) {
    const result = await WalletService.reverseTransaction(transactionId, userId, reason);
    return result;
  }
}

module.exports = new AdminService();