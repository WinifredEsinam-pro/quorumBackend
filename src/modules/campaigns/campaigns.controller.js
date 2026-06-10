const CampaignService = require('./campaigns.service');

class CampaignsController {
  async createCampaign(req, res, next) {
    try {
      const campaign = await CampaignService.createCampaign(req.user._id, req.body);
      res.status(201).json({
        success: true,
        message: 'Campaign created successfully',
        data: campaign,
      });
    } catch (error) {
      next(error);
    }
  }
  
  async updateCampaign(req, res, next) {
    try {
      const { campaignId } = req.params;
      const campaign = await CampaignService.updateCampaign(campaignId, req.user._id, req.body);
      res.status(200).json({
        success: true,
        message: 'Campaign updated successfully',
        data: campaign,
      });
    } catch (error) {
      next(error);
    }
  }
  
  async getCampaigns(req, res, next) {
    try {
      const { status } = req.query;
      const campaigns = await CampaignService.getCampaigns(status);
      res.status(200).json({
        success: true,
        data: campaigns,
      });
    } catch (error) {
      next(error);
    }
  }
  
  async getCampaign(req, res, next) {
    try {
      const { identifier } = req.params;
      let campaign;
      
      if (identifier.match(/^[0-9a-fA-F]{24}$/)) {
        campaign = await CampaignService.getCampaignById(identifier);
      } else {
        campaign = await CampaignService.getCampaignBySlug(identifier);
      }
      
      res.status(200).json({
        success: true,
        data: campaign,
      });
    } catch (error) {
      next(error);
    }
  }
  
  async changeStatus(req, res, next) {
    try {
      const { campaignId } = req.params;
      const { status } = req.body;
      
      const campaign = await CampaignService.changeCampaignStatus(campaignId, req.user._id, status);
      res.status(200).json({
        success: true,
        message: `Campaign status changed to ${status}`,
        data: campaign,
      });
    } catch (error) {
      next(error);
    }
  }
  
  async addCategory(req, res, next) {
    try {
      const { campaignId } = req.params;
      const category = await CampaignService.addCategory(campaignId, req.user._id, req.body);
      res.status(201).json({
        success: true,
        message: 'Category added successfully',
        data: category,
      });
    } catch (error) {
      next(error);
    }
  }
  
  async getCategories(req, res, next) {
    try {
      const { campaignId } = req.params;
      const categories = await CampaignService.getCategories(campaignId);
      res.status(200).json({
        success: true,
        data: categories,
      });
    } catch (error) {
      next(error);
    }
  }
  
  async addNominee(req, res, next) {
    try {
      const { categoryId } = req.params;
      const nominee = await CampaignService.addNominee(categoryId, req.user._id, req.body);
      res.status(201).json({
        success: true,
        message: 'Nominee added successfully',
        data: nominee,
      });
    } catch (error) {
      next(error);
    }
  }
  
  async getNominees(req, res, next) {
    try {
      const { categoryId } = req.params;
      const nominees = await CampaignService.getNominees(categoryId);
      res.status(200).json({
        success: true,
        data: nominees,
      });
    } catch (error) {
      next(error);
    }
  }
  
  async getActiveCampaigns(req, res, next) {
    try {
      const campaigns = await CampaignService.getActiveCampaigns();
      res.status(200).json({
        success: true,
        data: campaigns,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new CampaignsController();