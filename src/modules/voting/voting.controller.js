const VotingService = require('./voting.service');
const Campaign = require('../../models/Campaign');
const Nominee = require('../../models/Nominee');

class VotingController {
  async castVote(req, res, next) {
    try {
      const { campaignId, nomineeId } = req.params;
      const ipAddress = req.ip || req.connection.remoteAddress;
      const userAgent = req.headers['user-agent'];
      
      const result = await VotingService.castVote(
        req.user._id,
        campaignId,
        nomineeId,
        ipAddress,
        userAgent,
        req.body.metadata || {}
      );
      
      res.status(200).json({
        success: true,
        message: 'Vote cast successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
  
  async castMultipleVotes(req, res, next) {
    try {
      const { campaignId } = req.params;
      const { votes } = req.body;
      const ipAddress = req.ip || req.connection.remoteAddress;
      const userAgent = req.headers['user-agent'];
      
      const result = await VotingService.castMultipleVotes(
        req.user._id,
        campaignId,
        votes,
        ipAddress,
        userAgent
      );
      
      res.status(200).json({
        success: true,
        message: `${result.successCount} votes cast successfully`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
  
  async getVoteHistory(req, res, next) {
    try {
      const { campaignId } = req.params;
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 20;
      
      const history = await VotingService.getVoteHistory(
        req.user._id,
        campaignId,
        page,
        limit
      );
      
      res.status(200).json({
        success: true,
        data: history,
      });
    } catch (error) {
      next(error);
    }
  }
  
  async getLeaderboard(req, res, next) {
    try {
      const { campaignId } = req.params;
      const { categoryId } = req.query;
      
      const leaderboard = await VotingService.getLeaderboard(campaignId, categoryId);
      
      // Mask exact vote counts for public if campaign doesn't allow
      const campaign = await Campaign.findById(campaignId);
      if (campaign && !campaign.resultsPublic && req.user.role !== 'ADMIN') {
        const maskedLeaderboard = leaderboard.map(n => ({
          ...n,
          voteCount: n.voteCount > 0 ? '🔒' : 0,
        }));
        return res.status(200).json({
          success: true,
          data: maskedLeaderboard,
        });
      }
      
      res.status(200).json({
        success: true,
        data: leaderboard,
      });
    } catch (error) {
      next(error);
    }
  }
  
  async getCampaignStats(req, res, next) {
    try {
      const { campaignId } = req.params;
      const stats = await VotingService.getCampaignStats(campaignId);
      
      res.status(200).json({
        success: true,
        data: stats,
      });
    } catch (error) {
      next(error);
    }
  }
  
  async getNomineeVotes(req, res, next) {
    try {
      const { nomineeId } = req.params;
      const votes = await VotingService.getNomineeVotes(nomineeId);
      
      res.status(200).json({
        success: true,
        data: votes,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new VotingController();