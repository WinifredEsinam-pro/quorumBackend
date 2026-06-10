const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      required: true,
      enum: [
        'LOGIN',
        'LOGOUT',
        'WALLET_FUNDING',
        'VOTE_SUBMISSION',
        'VOTE_REVERSAL',
        'CAMPAIGN_CREATE',
        'CAMPAIGN_UPDATE',
        'CAMPAIGN_DELETE',
        'CAMPAIGN_STATUS_CHANGE',
        'NOMINEE_CREATE',
        'NOMINEE_UPDATE',
        'NOMINEE_DELETE',
        'ADMIN_ACTION',
        'PAYMENT_WEBHOOK',
        'TRANSACTION_REVERSAL',
      ],
    },
    entityType: {
      type: String,
      enum: ['USER', 'WALLET', 'TRANSACTION', 'CAMPAIGN', 'CATEGORY', 'NOMINEE', 'VOTE', 'PAYMENT'],
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
    },
    oldValues: {
      type: mongoose.Schema.Types.Mixed,
    },
    newValues: {
      type: mongoose.Schema.Types.Mixed,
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
    severity: {
      type: String,
      enum: ['INFO', 'WARNING', 'ERROR', 'CRITICAL'],
      default: 'INFO',
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
auditLogSchema.index({ userId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1 });
auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ severity: 1 });

// Static methods
auditLogSchema.statics.log = async function(data) {
  return await this.create(data);
};

module.exports = mongoose.model('AuditLog', auditLogSchema);