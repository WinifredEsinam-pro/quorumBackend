const mongoose = require('mongoose');
const Campaign = require('../../models/Campaign');
const Nominee = require('../../models/Nominee');
const Vote = require('../../models/Vote');
const WalletService = require('../wallet/wallet.service');
const AuditLog = require('../../models/AuditLog');
const redis = require('../../config/redis');
const logger = require('../../config/logger');

class VotingService {
  async castVote(userId, campaignId, nomineeId, ipAddress, userAgent, metadata = {}) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // Get campaign
      const campaign = await Campaign.findById(campaignId).session(session);
      if (!campaign) {
        throw new Error('Campaign not found');
      }

      // Check if campaign can accept votes
      if (!campaign.canAcceptVotes()) {
        throw new Error('Campaign is not accepting votes at this time');
      }

      // Get nominee and verify it belongs to campaign
      const nominee = await Nominee.findById(nomineeId)
        .populate('categoryId')
        .session(session);
      
      if (!nominee || !nominee.isActive) {
        throw new Error('Nominee not found or inactive');
      }

      if (nominee.categoryId.campaignId.toString() !== campaignId) {
        throw new Error('Nominee does not belong to this campaign');
      }

      // Check if user has enough coins
      const wallet = await WalletService.getWallet(userId);
      const coinsRequired = campaign.coinPerVote;
      
      if (!wallet.hasSufficientBalance(coinsRequired)) {
        throw new Error(`Insufficient balance. Need ${coinsRequired} coins`);
      }

      // Check for duplicate rapid voting (rate limiting)
      const recentVote = await Vote.findOne({
        userId,
        campaignId,
        createdAt: { $gt: new Date(Date.now() - 1000) }, // Last second
      }).session(session);

      if (recentVote) {
        throw new Error('Please wait before casting another vote');
      }

      // Check campaign settings for self-voting
      if (!campaign.settings?.allowSelfVoting) {
        // Logic to check if user is voting for themselves would go here
        // Based on user account linkage to nominee
      }

      // Create vote record
      const vote = await Vote.create([{
        userId,
        walletId: wallet._id,
        campaignId,
        categoryId: nominee.categoryId._id,
        nomineeId,
        coinsDeducted: coinsRequired,
        status: 'PENDING',
        ipAddress,
        userAgent,
        metadata,
      }], { session });

      // Debit wallet
      const transaction = await WalletService.debitWallet(
        userId,
        coinsRequired,
        `Vote for ${nominee.name} in ${campaign.title}`,
        {
          campaignId,
          nomineeId,
          voteId: vote[0]._id,
        }
      );

      // Update vote with transaction ID
      vote[0].transactionId = transaction._id;
      vote[0].status = 'CONFIRMED';
      await vote[0].save({ session });

      // Increment nominee vote count
      await nominee.incrementVoteCount(coinsRequired);

      // Update leaderboard in Redis
      await this.updateLeaderboard(campaignId, nomineeId, nominee.voteCount);

      // Log audit
      await AuditLog.log({
        userId,
        action: 'VOTE_SUBMISSION',
        entityType: 'VOTE',
        entityId: vote[0]._id,
        newValues: { nomineeId, campaignId, coins: coinsRequired },
        metadata: { ipAddress, userAgent, transactionId: transaction._id },
        severity: 'INFO',
      });

      await session.commitTransaction();

      return {
        vote: vote[0],
        transaction,
        newBalance: wallet.balance - coinsRequired,
      };
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  async castMultipleVotes(userId, campaignId, votes, ipAddress, userAgent) {
    const results = [];
    const errors = [];

    for (const vote of votes) {
      try {
        const result = await this.castVote(
          userId,
          campaignId,
          vote.nomineeId,
          ipAddress,
          userAgent,
          { batch: true, ...vote.metadata }
        );
        results.push(result);
      } catch (error) {
        errors.push({
          nomineeId: vote.nomineeId,
          error: error.message,
        });
      }
    }

    return { results, errors, successCount: results.length, failureCount: errors.length };
  }

  async getVoteHistory(userId, campaignId = null, page = 1, limit = 20) {
    const query = { userId };
    if (campaignId) {
      query.campaignId = campaignId;
    }

    const skip = (page - 1) * limit;

    const [votes, total] = await Promise.all([
      Vote.find(query)
        .populate('campaignId', 'title slug')
        .populate('nomineeId', 'name imageUrl')
        .populate('categoryId', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Vote.countDocuments(query),
    ]);

    return {
      votes,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  async getLeaderboard(campaignId, categoryId = null) {
    const redisClient = redis.getClient();
    const cacheKey = `leaderboard:${campaignId}:${categoryId || 'all'}`;
    
    // Try to get from cache
    if (redisClient) {
      const cached = await redisClient.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
    }

    // Build query
    const match = { campaignId: mongoose.Types.ObjectId(campaignId) };
    if (categoryId) {
      match.categoryId = mongoose.Types.ObjectId(categoryId);
    }

    const leaderboard = await Nominee.aggregate([
      { $match: match },
      { $lookup: {
          from: 'categories',
          localField: 'categoryId',
          foreignField: '_id',
          as: 'category',
        }},
      { $unwind: '$category' },
      { $project: {
          _id: 1,
          name: 1,
          imageUrl: 1,
          voteCount: 1,
          categoryName: '$category.name',
          categoryId: '$category._id',
        }},
      { $sort: { voteCount: -1 } },
    ]);

    // Cache for 30 seconds
    if (redisClient) {
      await redisClient.setex(cacheKey, 30, JSON.stringify(leaderboard));
    }

    return leaderboard;
  }

  async updateLeaderboard(campaignId, nomineeId, voteCount) {
    const redisClient = redis.getClient();
    if (!redisClient) return;

    const patterns = [
      `leaderboard:${campaignId}:*`,
      `leaderboard:${campaignId}`,
    ];

    for (const pattern of patterns) {
      const keys = await redisClient.keys(pattern);
      if (keys.length) {
        await redisClient.del(...keys);
      }
    }
  }

  async getCampaignStats(campaignId) {
    const [totalVotes, uniqueVoters, topNominees] = await Promise.all([
      Vote.countDocuments({ campaignId, status: 'CONFIRMED' }),
      Vote.distinct('userId', { campaignId, status: 'CONFIRMED' }).then(users => users.length),
      Nominee.find({ isActive: true })
        .sort({ voteCount: -1 })
        .limit(10)
        .select('name voteCount imageUrl'),
    ]);

    return {
      totalVotes,
      uniqueVoters,
      topNominees,
    };
  }

  async getNomineeVotes(nomineeId) {
    const nominee = await Nominee.findById(nomineeId);
    if (!nominee) {
      throw new Error('Nominee not found');
    }

    return {
      nomineeId: nominee._id,
      name: nominee.name,
      voteCount: nominee.voteCount,
    };
  }
}

module.exports = new VotingService();