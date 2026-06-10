const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
const cors = require('cors');
const helmet = require('helmet');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ============ MONGODB SCHEMAS ============

// User Schema
const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  phoneNumber: { type: String },
  role: { type: String, enum: ['VOTER', 'ORGANIZER', 'ADMIN'], default: 'VOTER' },
  isActive: { type: Boolean, default: true },
  lastLoginAt: { type: Date },
}, { timestamps: true });

userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.passwordHash);
};

userSchema.methods.toJSON = function() {
  const obj = this.toObject();
  delete obj.passwordHash;
  return obj;
};

// Wallet Schema
const walletSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  balance: { type: Number, default: 0 },
  totalFunded: { type: Number, default: 0 },
  totalSpent: { type: Number, default: 0 },
}, { timestamps: true });

// Campaign Schema
const campaignSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String },
  slug: { type: String, required: true, unique: true },
  status: { type: String, enum: ['DRAFT', 'ACTIVE', 'CLOSED'], default: 'DRAFT' },
  startDate: { type: Date },
  endDate: { type: Date },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  coinPerVote: { type: Number, default: 1 },
}, { timestamps: true });

// Category Schema
const categorySchema = new mongoose.Schema({
  campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', required: true },
  name: { type: String, required: true },
  description: { type: String },
}, { timestamps: true });

// Nominee Schema
const nomineeSchema = new mongoose.Schema({
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
  name: { type: String, required: true },
  description: { type: String },
  imageUrl: { type: String },
  voteCount: { type: Number, default: 0 },
}, { timestamps: true });

// Vote Schema
const voteSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', required: true },
  nomineeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Nominee', required: true },
  coinsUsed: { type: Number, default: 1 },
}, { timestamps: true });

// Transaction Schema
const transactionSchema = new mongoose.Schema({
  reference: { type: String, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['CREDIT', 'DEBIT'], required: true },
  amount: { type: Number, required: true },
  description: { type: String },
  status: { type: String, enum: ['PENDING', 'SUCCESS', 'FAILED'], default: 'SUCCESS' },
}, { timestamps: true });

// Create models
const User = mongoose.model('User', userSchema);
const Wallet = mongoose.model('Wallet', walletSchema);
const Campaign = mongoose.model('Campaign', campaignSchema);
const Category = mongoose.model('Category', categorySchema);
const Nominee = mongoose.model('Nominee', nomineeSchema);
const Vote = mongoose.model('Vote', voteSchema);
const Transaction = mongoose.model('Transaction', transactionSchema);

// ============ AUTH MIDDLEWARE ============
const authMiddleware = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'quorum2024');
    const user = await User.findById(decoded.id).select('-passwordHash');
    
    if (!user) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }
    
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
};

// ============ AUTH ROUTES ============

// Register
app.post('/api/v1/auth/register', async (req, res) => {
  try {
    const { email, password, firstName, lastName } = req.body;
    
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'User already exists' });
    }
    
    const passwordHash = await bcrypt.hash(password, 10);
    
    const user = await User.create({
      email,
      passwordHash,
      firstName,
      lastName,
      role: 'VOTER',
    });
    
    await Wallet.create({
      userId: user._id,
      balance: 0,
    });
    
    const token = jwt.sign(
      { id: user._id, email: user.email },
      process.env.JWT_SECRET || 'quorum2024',
      { expiresIn: '7d' }
    );
    
    res.status(201).json({
      success: true,
      message: 'Registration successful',
      data: { user: user.toJSON(), token },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Login
app.post('/api/v1/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    
    const isValid = await user.comparePassword(password);
    if (!isValid) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    
    user.lastLoginAt = new Date();
    await user.save();
    
    const token = jwt.sign(
      { id: user._id, email: user.email },
      process.env.JWT_SECRET || 'quorum2024',
      { expiresIn: '7d' }
    );
    
    const wallet = await Wallet.findOne({ userId: user._id });
    
    res.json({
      success: true,
      message: 'Login successful',
      data: { user: user.toJSON(), wallet, token },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get profile
app.get('/api/v1/auth/profile', authMiddleware, async (req, res) => {
  const wallet = await Wallet.findOne({ userId: req.user._id });
  res.json({ success: true, data: { user: req.user, wallet } });
});

// ============ WALLET ROUTES ============

// Get balance
app.get('/api/v1/wallet/balance', authMiddleware, async (req, res) => {
  const wallet = await Wallet.findOne({ userId: req.user._id });
  res.json({ success: true, data: { balance: wallet?.balance || 0 } });
});

// Add coins (for testing/payment webhook)
app.post('/api/v1/wallet/add-coins', authMiddleware, async (req, res) => {
  const { amount, reference } = req.body;
  
  const wallet = await Wallet.findOne({ userId: req.user._id });
  wallet.balance += amount;
  wallet.totalFunded += amount;
  await wallet.save();
  
  await Transaction.create({
    reference: reference || `TX_${Date.now()}`,
    userId: req.user._id,
    type: 'CREDIT',
    amount,
    description: `Added ${amount} coins`,
  });
  
  res.json({ success: true, data: { newBalance: wallet.balance } });
});

// ============ CAMPAIGN ROUTES ============

// Get all active campaigns
app.get('/api/v1/campaigns', async (req, res) => {
  const campaigns = await Campaign.find({ status: 'ACTIVE' }).sort({ createdAt: -1 });
  res.json({ success: true, data: campaigns });
});

// Get single campaign with categories and nominees
app.get('/api/v1/campaigns/:id', async (req, res) => {
  const campaign = await Campaign.findById(req.params.id);
  if (!campaign) {
    return res.status(404).json({ success: false, message: 'Campaign not found' });
  }
  
  const categories = await Category.find({ campaignId: campaign._id });
  const nomineesByCategory = {};
  
  for (const category of categories) {
    const nominees = await Nominee.find({ categoryId: category._id });
    nomineesByCategory[category._id] = nominees;
  }
  
  res.json({ success: true, data: { campaign, categories, nomineesByCategory } });
});

// Create campaign (Organizer/Admin)
app.post('/api/v1/campaigns', authMiddleware, async (req, res) => {
  if (req.user.role !== 'ADMIN' && req.user.role !== 'ORGANIZER') {
    return res.status(403).json({ success: false, message: 'Permission denied' });
  }
  
  const { title, description, startDate, endDate, coinPerVote } = req.body;
  const slug = title.toLowerCase().replace(/ /g, '-');
  
  const campaign = await Campaign.create({
    title,
    description,
    slug,
    startDate,
    endDate,
    createdBy: req.user._id,
    coinPerVote: coinPerVote || 1,
    status: 'ACTIVE',
  });
  
  res.status(201).json({ success: true, data: campaign });
});

// ============ VOTING ROUTES ============

// Cast vote
app.post('/api/v1/vote', authMiddleware, async (req, res) => {
  const { campaignId, nomineeId } = req.body;
  
  // Check campaign exists and is active
  const campaign = await Campaign.findById(campaignId);
  if (!campaign || campaign.status !== 'ACTIVE') {
    return res.status(400).json({ success: false, message: 'Campaign not active' });
  }
  
  // Check nominee exists
  const nominee = await Nominee.findById(nomineeId);
  if (!nominee) {
    return res.status(404).json({ success: false, message: 'Nominee not found' });
  }
  
  // Check wallet balance
  const wallet = await Wallet.findOne({ userId: req.user._id });
  if (!wallet || wallet.balance < campaign.coinPerVote) {
    return res.status(400).json({ success: false, message: 'Insufficient coins' });
  }
  
  // Deduct coins
  wallet.balance -= campaign.coinPerVote;
  wallet.totalSpent += campaign.coinPerVote;
  await wallet.save();
  
  // Record vote
  await Vote.create({
    userId: req.user._id,
    campaignId,
    nomineeId,
    coinsUsed: campaign.coinPerVote,
  });
  
  // Update nominee vote count
  nominee.voteCount += 1;
  await nominee.save();
  
  // Record transaction
  const transaction = await Transaction.create({
    reference: `VOTE_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
    userId: req.user._id,
    type: 'DEBIT',
    amount: campaign.coinPerVote,
    description: `Voted for ${nominee.name}`,
  });
  
  res.json({
    success: true,
    message: 'Vote cast successfully',
    data: { newBalance: wallet.balance, transaction },
  });
});

// Get leaderboard
app.get('/api/v1/leaderboard/:campaignId', async (req, res) => {
  const nominees = await Nominee.find()
    .populate('categoryId')
    .sort({ voteCount: -1 })
    .limit(20);
  
  res.json({ success: true, data: nominees });
});

// ============ ADMIN ROUTES ============

// Dashboard stats
app.get('/api/v1/admin/stats', authMiddleware, async (req, res) => {
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({ success: false, message: 'Admin access required' });
  }
  
  const totalUsers = await User.countDocuments();
  const totalVotes = await Vote.countDocuments();
  const totalCampaigns = await Campaign.countDocuments();
  const totalTransactions = await Transaction.countDocuments();
  
  res.json({
    success: true,
    data: {
      users: totalUsers,
      votes: totalVotes,
      campaigns: totalCampaigns,
      transactions: totalTransactions,
    },
  });
});

// Get all users
app.get('/api/v1/admin/users', authMiddleware, async (req, res) => {
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({ success: false, message: 'Admin access required' });
  }
  
  const users = await User.find().select('-passwordHash');
  res.json({ success: true, data: users });
});

// ============ HEALTH CHECK ============

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  });
});

app.get('/', (req, res) => {
  res.json({
    name: 'QUORUM API',
    version: '1.0.0',
    endpoints: {
      register: 'POST /api/v1/auth/register',
      login: 'POST /api/v1/auth/login',
      campaigns: 'GET /api/v1/campaigns',
      vote: 'POST /api/v1/vote',
      balance: 'GET /api/v1/wallet/balance',
    },
  });
});

// ============ START SERVER ============

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://YOUR_USERNAME:YOUR_PASSWORD@YOUR_CLUSTER.mongodb.net/quorum_db';

mongoose.connect(MONGODB_URI)
  .then(async () => {
    console.log('✅ MongoDB Atlas connected successfully');
    
    // Create admin if not exists
    const adminExists = await User.findOne({ email: 'admin@quorum.com' });
    if (!adminExists) {
      const adminPassword = await bcrypt.hash('Admin12345', 10);
      const admin = await User.create({
        email: 'admin@quorum.com',
        passwordHash: adminPassword,
        firstName: 'Admin',
        lastName: 'User',
        role: 'ADMIN',
      });
      await Wallet.create({ userId: admin._id, balance: 0 });
      console.log('✅ Admin created: admin@quorum.com / Admin12345');
    }
    
    app.listen(PORT, () => {
      console.log(`
╔══════════════════════════════════════════════════════╗
║     🚀 QUORUM BACKEND RUNNING                       ║
╠══════════════════════════════════════════════════════╣
║  Server: http://localhost:${PORT}                    ║
║  Health: http://localhost:${PORT}/health            ║
║  DB: MongoDB Atlas Connected ✅                      ║
╚══════════════════════════════════════════════════════╝
      `);
    });
  })
  .catch(err => {
    console.error('❌ MongoDB connection error:', err.message);
    console.log('\n⚠️  Update MONGODB_URI in .env file with your Atlas connection string\n');
  });