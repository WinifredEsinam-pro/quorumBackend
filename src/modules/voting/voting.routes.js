const express = require('express');
const router = express.Router();
const VotingController = require('./voting.controller');
const { authMiddleware, restrictTo } = require('../../middleware/auth');
const { votingLimiter } = require('../../middleware/rateLimit');
const { validate } = require('../../middleware/validate');
const { multipleVotesSchema } = require('./voting.validator');

router.use(authMiddleware);

// Vote routes
router.post('/campaigns/:campaignId/nominees/:nomineeId/vote', votingLimiter, VotingController.castVote);
router.post('/campaigns/:campaignId/votes/batch', votingLimiter, validate(multipleVotesSchema), VotingController.castMultipleVotes);

// History and stats
router.get('/votes/history', VotingController.getVoteHistory);
router.get('/campaigns/:campaignId/votes/history', VotingController.getVoteHistory);
router.get('/campaigns/:campaignId/leaderboard', VotingController.getLeaderboard);
router.get('/campaigns/:campaignId/stats', VotingController.getCampaignStats);
router.get('/nominees/:nomineeId/votes', VotingController.getNomineeVotes);

module.exports = router;