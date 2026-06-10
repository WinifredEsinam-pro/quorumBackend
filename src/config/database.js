const mongoose = require('mongoose');
const logger = require('./logger');
const env = require('./env');
const { initializeDatabase, validateDatabase } = require('./initDb');

class Database {
  constructor() {
    this.isConnected = false;
  }

  async connect() {
    if (this.isConnected) {
      logger.info('Database already connected');
      return;
    }

    try {
      const options = {
        autoIndex: true, // Build indexes automatically
        autoCreate: true, // Auto create collections
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
        family: 4,
      };

      await mongoose.connect(env.MONGODB_URI, options);
      
      this.isConnected = true;
      logger.info(`MongoDB connected successfully to ${env.NODE_ENV} database`);

      // Initialize database indexes and validation
      await initializeDatabase();
      await validateDatabase();

      mongoose.connection.on('error', (error) => {
        logger.error('MongoDB connection error:', error);
        this.isConnected = false;
      });

      mongoose.connection.on('disconnected', () => {
        logger.warn('MongoDB disconnected');
        this.isConnected = false;
      });

      // Handle application termination
      process.on('SIGINT', async () => {
        await this.disconnect();
        process.exit(0);
      });

    } catch (error) {
      logger.error('MongoDB connection failed:', error);
      throw error;
    }
  }

  async disconnect() {
    if (!this.isConnected) {
      return;
    }

    try {
      await mongoose.disconnect();
      this.isConnected = false;
      logger.info('MongoDB disconnected');
    } catch (error) {
      logger.error('Error disconnecting MongoDB:', error);
      throw error;
    }
  }

  getConnection() {
    return mongoose.connection;
  }

  async clearDatabase() {
    if (env.NODE_ENV !== 'test') {
      throw new Error('Clear database only allowed in test environment');
    }
    
    const collections = mongoose.connection.collections;
    for (const key in collections) {
      await collections[key].deleteMany();
    }
  }
}

module.exports = new Database();