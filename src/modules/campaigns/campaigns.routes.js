const express = require('express');
const router = express.Router();
const CampaignsController = require('./campaigns.controller');
const { authMiddleware, restrictTo } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { campaignSchema, categorySchema, nomineeSchema, statusSchema } = require('./campaigns.validator');

// Public routes
router.get('/active', CampaignsController.getActiveCampaigns);
router.get('/', CampaignsController.getCampaigns);
router.get('/:identifier', CampaignsController.getCampaign);

// Protected routes (Organizer or Admin)
router.use(authMiddleware);

// Campaign management
router.post('/', restrictTo('ORGANIZER', 'ADMIN'), validate(campaignSchema), CampaignsController.createCampaign);
router.put('/:campaignId', restrictTo('ORGANIZER', 'ADMIN'), CampaignsController.updateCampaign);
router.patch('/:campaignId/status', restrictTo('ORGANIZER', 'ADMIN'), validate(statusSchema), CampaignsController.changeStatus);

// Category management
router.post('/:campaignId/categories', restrictTo('ORGANIZER', 'ADMIN'), validate(categorySchema), CampaignsController.addCategory);
router.get('/:campaignId/categories', CampaignsController.getCategories);

// Nominee management
router.post('/categories/:categoryId/nominees', restrictTo('ORGANIZER', 'ADMIN'), validate(nomineeSchema), CampaignsController.addNominee);
router.get('/categories/:categoryId/nominees', CampaignsController.getNominees);

module.exports = router;