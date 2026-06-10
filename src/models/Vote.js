const mongoose = require('mongoose');

const voteSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    walletId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Wallet',
      required: true,
    },
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campaign',
      required: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    nomineeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Nominee',
      required: true,
    },
    coinsDeducted: {
      type: Number,
      default: 1,
      min: 1,
    },
    status: {
      type: String,
      enum: ['PENDING', 'CONFIRMED', 'FAILED', 'REVERSED'],
      default: 'CONFIRMED',
    },
    ipAddress: {
      type: String,
    },
    userAgent: {
      type: String,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    transactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Transaction',
    },
    reversedAt: {
      type: Date,
    },
    reversedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
voteSchema.index({ userId: 1, campaignId: 1, createdAt: -1 });
voteSchema.index({ nomineeId: 1, createdAt: -1 });
voteSchema.index({ campaignId: 1, status: 1 });
voteSchema.index({ userId: 1, nomineeId: 1 });
voteSchema.index({ createdAt: -1 });
voteSchema.index({ transactionId: 1 });

// Compound index for unique vote prevention (optional)
voteSchema.index({ userId: 1, nomineeId: 1, campaignId: 1, createdAt: -1 });

// Methods
voteSchema.methods.reverse = async function(reversedBy) {
  this.status = 'REVERSED';
  this.reversedAt = new Date();
  this.reversedBy = reversedBy;
  await this.save();
  
  // Decrement nominee vote count
  const Nominee = mongoose.model('Nominee');
  const nominee = await Nominee.findById(this.nomineeId);
  if (nominee) {
    await nominee.decrementVoteCount(this.coinsDeducted);
  }
  
  return this;
};

module.exports = mongoose.model('Vote', voteSchema);