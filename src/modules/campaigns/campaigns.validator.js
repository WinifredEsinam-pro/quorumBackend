const Joi = require('joi');

const campaignSchema = Joi.object({
  title: Joi.string().min(3).max(100).required(),
  description: Joi.string().max(1000),
  startDate: Joi.date(),
  endDate: Joi.date(),
  coinPerVote: Joi.number().min(1).default(1),
  resultsPublic: Joi.boolean().default(false),
  coverImage: Joi.string().uri(),
  bannerImage: Joi.string().uri(),
  settings: Joi.object({
    maxVotesPerUser: Joi.number(),
    allowSelfVoting: Joi.boolean().default(false),
    requireEmailVerification: Joi.boolean().default(false),
  }),
});

const categorySchema = Joi.object({
  name: Joi.string().min(2).max(50).required(),
  description: Joi.string().max(500),
  displayOrder: Joi.number().default(0),
  icon: Joi.string(),
});

const nomineeSchema = Joi.object({
  name: Joi.string().min(2).max(100).required(),
  description: Joi.string().max(500),
  imageUrl: Joi.string().uri(),
  biography: Joi.string().max(2000),
  socialLinks: Joi.object({
    twitter: Joi.string().uri(),
    instagram: Joi.string().uri(),
    facebook: Joi.string().uri(),
    website: Joi.string().uri(),
  }),
  displayOrder: Joi.number().default(0),
  achievements: Joi.array().items(Joi.string()),
  videoUrl: Joi.string().uri(),
});

const statusSchema = Joi.object({
  status: Joi.string().valid('DRAFT', 'PUBLISHED', 'ACTIVE', 'PAUSED', 'CLOSED').required(),
});

module.exports = {
  campaignSchema,
  categorySchema,
  nomineeSchema,
  statusSchema,
};