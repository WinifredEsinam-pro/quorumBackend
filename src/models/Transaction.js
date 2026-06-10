const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    reference: {
      type: String,
      required: true,
      unique: true,
    },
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
    type: {
      type: String,
      enum: ['FUNDING', 'VOTE_DEDUCTION', 'REVERSAL', 'ADMIN_ADJUSTMENT', 'REFUND'],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    fiatAmount: {
      type: Number,
    },
    status: {
      type: String,
      enum: ['PENDING', 'SUCCESS', 'FAILED', 'CANCELLED'],
      default: 'PENDING',
    },
    description: {
      type: String,
      required: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    paymentProvider: {
      type: String,
      enum: ['PAYSTACK', 'FLUTTERWAVE'],
    },
    paymentReference: {
      type: String,
    },
    completedAt: {
      type: Date,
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
transactionSchema.index({ reference: 1 });
transactionSchema.index({ userId: 1 });
transactionSchema.index({ walletId: 1 });
transactionSchema.index({ status: 1 });
transactionSchema.index({ type: 1 });
transactionSchema.index({ createdAt: -1 });
transactionSchema.index({ paymentReference: 1 });

// Methods
transactionSchema.methods.markAsSuccess = async function() {
  this.status = 'SUCCESS';
  this.completedAt = new Date();
  await this.save();
};

transactionSchema.methods.markAsFailed = async function() {
  this.status = 'FAILED';
  await this.save();
};

module.exports = mongoose.model('Transaction', transactionSchema);