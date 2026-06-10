const mongoose = require('mongoose');

const walletSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    balance: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalFunded: {
      type: Number,
      default: 0,
    },
    totalSpent: {
      type: Number,
      default: 0,
    },
    isLocked: {
      type: Boolean,
      default: false,
    },
    lockedUntil: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
walletSchema.index({ userId: 1 });
walletSchema.index({ balance: 1 });

// Methods
walletSchema.methods.hasSufficientBalance = function (coinsRequired) {
  return this.balance >= coinsRequired && !this.isLocked;
};

walletSchema.methods.deductCoins = async function (coins, transactionId) {
  if (!this.hasSufficientBalance(coins)) {
    throw new Error('Insufficient balance');
  }
  
  this.balance -= coins;
  this.totalSpent += coins;
  await this.save();
  
  return true;
};

walletSchema.methods.addCoins = async function (coins, transactionId) {
  this.balance += coins;
  this.totalFunded += coins;
  await this.save();
  
  return true;
};

module.exports = mongoose.model('Wallet', walletSchema);