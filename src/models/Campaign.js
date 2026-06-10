const mongoose = require('mongoose');

const campaignSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Campaign title is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['DRAFT', 'PUBLISHED', 'ACTIVE', 'PAUSED', 'CLOSED'],
      default: 'DRAFT',
    },
    startDate: {
      type: Date,
    },
    endDate: {
      type: Date,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    coinPerVote: {
      type: Number,
      default: 1,
      min: 1,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    resultsPublic: {
      type: Boolean,
      default: false,
    },
    coverImage: {
      type: String,
    },
    bannerImage: {
      type: String,
    },
    settings: {
      maxVotesPerUser: Number,
      allowSelfVoting: { type: Boolean, default: false },
      requireEmailVerification: { type: Boolean, default: false },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtuals
campaignSchema.virtual('isVotingOpen').get(function() {
  const now = new Date();
  return this.status === 'ACTIVE' && 
         (!this.startDate || now >= this.startDate) &&
         (!this.endDate || now <= this.endDate);
});

campaignSchema.virtual('totalVotes').get(function() {
  return this._totalVotes || 0;
});

// Indexes
campaignSchema.index({ slug: 1 });
campaignSchema.index({ status: 1 });
campaignSchema.index({ createdBy: 1 });
campaignSchema.index({ startDate: 1, endDate: 1 });

// Methods
campaignSchema.methods.canAcceptVotes = function() {
  const now = new Date();
  return this.status === 'ACTIVE' && 
         (!this.endDate || now <= this.endDate);
};

campaignSchema.methods.publish = async function() {
  if (this.status === 'DRAFT') {
    this.status = 'PUBLISHED';
    await this.save();
  }
  return this;
};

campaignSchema.methods.activate = async function() {
  if (this.status === 'PUBLISHED' || this.status === 'PAUSED') {
    this.status = 'ACTIVE';
    await this.save();
  }
  return this;
};

campaignSchema.methods.pause = async function() {
  if (this.status === 'ACTIVE') {
    this.status = 'PAUSED';
    await this.save();
  }
  return this;
};

campaignSchema.methods.close = async function() {
  this.status = 'CLOSED';
  await this.save();
  return this;
};

module.exports = mongoose.model('Campaign', campaignSchema);