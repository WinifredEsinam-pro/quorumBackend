const mongoose = require('mongoose');

const nomineeSchema = new mongoose.Schema(
  {
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    name: {
      type: String,
      required: [true, 'Nominee name is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    imageUrl: {
      type: String,
    },
    biography: {
      type: String,
    },
    socialLinks: {
      twitter: String,
      instagram: String,
      facebook: String,
      website: String,
    },
    voteCount: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    displayOrder: {
      type: Number,
      default: 0,
    },
    achievements: [String],
    videoUrl: String,
  },
  {
    timestamps: true,
  }
);

// Indexes
nomineeSchema.index({ categoryId: 1 });
nomineeSchema.index({ voteCount: -1 });
nomineeSchema.index({ categoryId: 1, voteCount: -1 });
nomineeSchema.index({ name: 'text' });

// Methods
nomineeSchema.methods.incrementVoteCount = async function(amount = 1) {
  this.voteCount += amount;
  await this.save();
  return this.voteCount;
};

nomineeSchema.methods.decrementVoteCount = async function(amount = 1) {
  this.voteCount = Math.max(0, this.voteCount - amount);
  await this.save();
  return this.voteCount;
};

module.exports = mongoose.model('Nominee', nomineeSchema);