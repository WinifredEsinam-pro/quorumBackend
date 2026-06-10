const mongoose = require('mongoose');
const logger = require('./logger');

// Import all models
const User = require('../models/User');
const Wallet = require('../models/Wallet');
const Transaction = require('../models/Transaction');
const Campaign = require('../models/Campaign');
const Category = require('../models/Category');
const Nominee = require('../models/Nominee');
const Vote = require('../models/Vote');
const Session = require('../models/Session');
const AuditLog = require('../models/AuditLog');

async function initializeDatabase() {
  try {
    logger.info('Initializing database indexes...');

    // User indexes
    await User.collection.createIndex({ email: 1 }, { unique: true });
    await User.collection.createIndex({ role: 1 });
    await User.collection.createIndex({ createdAt: -1 });
    await User.collection.createIndex({ isActive: 1 });
    
    // Compound index for user search
    await User.collection.createIndex({ 
      firstName: 'text', 
      lastName: 'text', 
      email: 'text' 
    });

    // Wallet indexes
    await Wallet.collection.createIndex({ userId: 1 }, { unique: true });
    await Wallet.collection.createIndex({ balance: 1 });
    await Wallet.collection.createIndex({ isLocked: 1 });

    // Transaction indexes
    await Transaction.collection.createIndex({ reference: 1 }, { unique: true });
    await Transaction.collection.createIndex({ userId: 1 });
    await Transaction.collection.createIndex({ walletId: 1 });
    await Transaction.collection.createIndex({ status: 1 });
    await Transaction.collection.createIndex({ type: 1 });
    await Transaction.collection.createIndex({ createdAt: -1 });
    await Transaction.collection.createIndex({ paymentReference: 1 });
    
    // Compound indexes for transaction queries
    await Transaction.collection.createIndex({ userId: 1, createdAt: -1 });
    await Transaction.collection.createIndex({ status: 1, createdAt: -1 });

    // Campaign indexes
    await Campaign.collection.createIndex({ slug: 1 }, { unique: true });
    await Campaign.collection.createIndex({ status: 1 });
    await Campaign.collection.createIndex({ createdBy: 1 });
    await Campaign.collection.createIndex({ startDate: 1, endDate: 1 });
    await Campaign.collection.createIndex({ isActive: 1 });
    
    // Compound indexes for campaign queries
    await Campaign.collection.createIndex({ status: 1, createdAt: -1 });
    await Campaign.collection.createIndex({ createdBy: 1, status: 1 });

    // Category indexes
    await Category.collection.createIndex({ campaignId: 1, name: 1 }, { unique: true });
    await Category.collection.createIndex({ campaignId: 1, displayOrder: 1 });
    await Category.collection.createIndex({ isActive: 1 });
    
    // Compound index for category queries
    await Category.collection.createIndex({ campaignId: 1, isActive: 1 });

    // Nominee indexes
    await Nominee.collection.createIndex({ categoryId: 1 });
    await Nominee.collection.createIndex({ voteCount: -1 });
    await Nominee.collection.createIndex({ categoryId: 1, voteCount: -1 });
    await Nominee.collection.createIndex({ isActive: 1 });
    
    // Text search index for nominees
    await Nominee.collection.createIndex({ name: 'text', description: 'text' });
    
    // Compound index for nominee queries
    await Nominee.collection.createIndex({ categoryId: 1, displayOrder: 1 });

    // Vote indexes
    await Vote.collection.createIndex({ userId: 1, campaignId: 1 });
    await Vote.collection.createIndex({ nomineeId: 1 });
    await Vote.collection.createIndex({ campaignId: 1, status: 1 });
    await Vote.collection.createIndex({ userId: 1, nomineeId: 1 });
    await Vote.collection.createIndex({ createdAt: -1 });
    await Vote.collection.createIndex({ transactionId: 1 });
    
    // Compound indexes for vote queries
    await Vote.collection.createIndex({ userId: 1, campaignId: 1, createdAt: -1 });
    await Vote.collection.createIndex({ campaignId: 1, nomineeId: 1, status: 1 });
    await Vote.collection.createIndex({ campaignId: 1, createdAt: -1 });

    // Session indexes
    await Session.collection.createIndex({ token: 1 }, { unique: true });
    await Session.collection.createIndex({ userId: 1 });
    await Session.collection.createIndex({ expiresAt: 1 });
    await Session.collection.createIndex({ refreshToken: 1 });
    await Session.collection.createIndex({ isActive: 1 });
    
    // Compound index for session cleanup
    await Session.collection.createIndex({ expiresAt: 1, isActive: 1 });

    // AuditLog indexes
    await AuditLog.collection.createIndex({ userId: 1, createdAt: -1 });
    await AuditLog.collection.createIndex({ action: 1, createdAt: -1 });
    await AuditLog.collection.createIndex({ entityType: 1, entityId: 1 });
    await AuditLog.collection.createIndex({ createdAt: -1 });
    await AuditLog.collection.createIndex({ severity: 1 });
    
    // Compound index for audit log queries
    await AuditLog.collection.createIndex({ userId: 1, action: 1, createdAt: -1 });

    logger.info('Database indexes created successfully');
  } catch (error) {
    logger.error('Error creating database indexes:', error);
    throw error;
  }
}

async function dropAllIndexes() {
  try {
    logger.warn('Dropping all database indexes...');
    
    await User.collection.dropIndexes();
    await Wallet.collection.dropIndexes();
    await Transaction.collection.dropIndexes();
    await Campaign.collection.dropIndexes();
    await Category.collection.dropIndexes();
    await Nominee.collection.dropIndexes();
    await Vote.collection.dropIndexes();
    await Session.collection.dropIndexes();
    await AuditLog.collection.dropIndexes();
    
    logger.info('All indexes dropped');
  } catch (error) {
    logger.error('Error dropping indexes:', error);
  }
}

async function validateDatabase() {
  try {
    logger.info('Validating database connections...');
    
    // Check if all collections exist
    const collections = await mongoose.connection.db.listCollections().toArray();
    const collectionNames = collections.map(c => c.name);
    
    const requiredCollections = ['users', 'wallets', 'transactions', 'campaigns', 'categories', 'nominees', 'votes', 'sessions', 'auditlogs'];
    
    for (const collection of requiredCollections) {
      if (!collectionNames.includes(collection)) {
        logger.warn(`Collection ${collection} does not exist yet - will be created automatically`);
      }
    }
    
    logger.info('Database validation complete');
    return true;
  } catch (error) {
    logger.error('Database validation failed:', error);
    return false;
  }
}

module.exports = {
  initializeDatabase,
  dropAllIndexes,
  validateDatabase,
};