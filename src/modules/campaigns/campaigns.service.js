const Campaign = require('../../models/Campaign');
const Category = require('../../models/Category');
const Nominee = require('../../models/Nominee');
const AuditLog = require('../../models/AuditLog');

class CampaignService {
  async createCampaign(userId, data) {
    // Generate slug from title
    const slug = data.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    
    // Check if slug exists
    const existing = await Campaign.findOne({ slug });
    if (existing) {
      const error = new Error('A campaign with a similar title already exists');
      error.statusCode = 400;
      throw error;
    }
    
    const campaign = await Campaign.create({
      ...data,
      slug,
      createdBy: userId,
      status: 'DRAFT',
    });
    
    await AuditLog.log({
      userId,
      action: 'CAMPAIGN_CREATE',
      entityType: 'CAMPAIGN',
      entityId: campaign._id,
      newValues: { title: campaign.title, slug: campaign.slug },
      severity: 'INFO',
    });
    
    return campaign;
  }
  
  async updateCampaign(campaignId, userId, data) {
    const campaign = await Campaign.findById(campaignId);
    if (!campaign) {
      throw new Error('Campaign not found');
    }
    
    const oldValues = { ...campaign.toObject() };
    Object.assign(campaign, data);
    await campaign.save();
    
    await AuditLog.log({
      userId,
      action: 'CAMPAIGN_UPDATE',
      entityType: 'CAMPAIGN',
      entityId: campaign._id,
      oldValues: { status: oldValues.status, title: oldValues.title },
      newValues: { status: campaign.status, title: campaign.title },
      severity: 'INFO',
    });
    
    return campaign;
  }
  
  async getCampaigns(status = null, isActive = true) {
    const query = { isActive };
    if (status) query.status = status;
    
    return await Campaign.find(query)
      .sort({ createdAt: -1 })
      .select('-__v');
  }
  
  async getCampaignBySlug(slug) {
    const campaign = await Campaign.findOne({ slug, isActive: true });
    if (!campaign) {
      throw new Error('Campaign not found');
    }
    return campaign;
  }
  
  async getCampaignById(id) {
    const campaign = await Campaign.findById(id);
    if (!campaign) {
      throw new Error('Campaign not found');
    }
    return campaign;
  }
  
  async changeCampaignStatus(campaignId, userId, status) {
    const campaign = await Campaign.findById(campaignId);
    if (!campaign) {
      throw new Error('Campaign not found');
    }
    
    const oldStatus = campaign.status;
    campaign.status = status;
    
    if (status === 'ACTIVE' && !campaign.startDate) {
      campaign.startDate = new Date();
    }
    
    if (status === 'CLOSED' && !campaign.endDate) {
      campaign.endDate = new Date();
    }
    
    await campaign.save();
    
    await AuditLog.log({
      userId,
      action: 'CAMPAIGN_STATUS_CHANGE',
      entityType: 'CAMPAIGN',
      entityId: campaign._id,
      oldValues: { status: oldStatus },
      newValues: { status },
      severity: 'WARNING',
    });
    
    return campaign;
  }
  
  async addCategory(campaignId, userId, data) {
    const campaign = await Campaign.findById(campaignId);
    if (!campaign) {
      throw new Error('Campaign not found');
    }
    
    const category = await Category.create({
      campaignId,
      ...data,
    });
    
    await AuditLog.log({
      userId,
      action: 'CATEGORY_CREATE',
      entityType: 'CATEGORY',
      entityId: category._id,
      newValues: { name: category.name, campaignId },
      severity: 'INFO',
    });
    
    return category;
  }
  
  async getCategories(campaignId) {
    return await Category.find({ campaignId, isActive: true })
      .sort({ displayOrder: 1 })
      .populate('nominees');
  }
  
  async addNominee(categoryId, userId, data) {
    const category = await Category.findById(categoryId);
    if (!category) {
      throw new Error('Category not found');
    }
    
    const nominee = await Nominee.create({
      categoryId,
      ...data,
    });
    
    await AuditLog.log({
      userId,
      action: 'NOMINEE_CREATE',
      entityType: 'NOMINEE',
      entityId: nominee._id,
      newValues: { name: nominee.name, categoryId },
      severity: 'INFO',
    });
    
    return nominee;
  }
  
  async getNominees(categoryId) {
    return await Nominee.find({ categoryId, isActive: true })
      .sort({ displayOrder: 1, voteCount: -1 });
  }
  
  async getActiveCampaigns() {
    const now = new Date();
    return await Campaign.find({
      status: 'ACTIVE',
      isActive: true,
      startDate: { $lte: now },
      endDate: { $gte: now },
    }).sort({ createdAt: -1 });
  }
}

module.exports = new CampaignService();