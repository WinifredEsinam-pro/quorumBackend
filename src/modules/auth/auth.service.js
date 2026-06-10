const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../../models/User');
const Wallet = require('../../models/Wallet');
const Session = require('../../models/Session');
const AuditLog = require('../../models/AuditLog');
const env = require('../../config/env');
const logger = require('../../config/logger');
const { sendEmail } = require('../../utils/email');

class AuthService {
  async register(userData) {
    const { email, password, firstName, lastName, phoneNumber } = userData;

    // Check if user exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      const error = new Error('User with this email already exists');
      error.statusCode = 400;
      throw error;
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Create user
    const user = await User.create({
      email: email.toLowerCase(),
      passwordHash,
      firstName,
      lastName,
      phoneNumber,
      role: 'VOTER',
    });

    // Create wallet for user
    const wallet = await Wallet.create({
      userId: user._id,
      balance: 0,
      totalFunded: 0,
      totalSpent: 0,
    });

    // Generate tokens
    const tokens = await this.generateTokens(user);

    // Log audit
    await AuditLog.log({
      userId: user._id,
      action: 'REGISTER',
      entityType: 'USER',
      entityId: user._id,
      newValues: { email: user.email },
      severity: 'INFO',
    });

    return {
      user,
      wallet,
      ...tokens,
    };
  }

  async login(email, password, ipAddress, userAgent) {
    // Find user
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      const error = new Error('Invalid email or password');
      error.statusCode = 401;
      throw error;
    }

    // Check if user is active
    if (!user.isActive) {
      const error = new Error('Your account has been deactivated');
      error.statusCode = 401;
      throw error;
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      const error = new Error('Invalid email or password');
      error.statusCode = 401;
      throw error;
    }

    // Update last login
    user.lastLoginAt = new Date();
    await user.save();

    // Generate tokens
    const tokens = await this.generateTokens(user, ipAddress, userAgent);

    // Log audit
    await AuditLog.log({
      userId: user._id,
      action: 'LOGIN',
      entityType: 'USER',
      entityId: user._id,
      metadata: { ipAddress, userAgent },
      severity: 'INFO',
    });

    // Get wallet
    const wallet = await Wallet.findOne({ userId: user._id });

    return {
      user,
      wallet,
      ...tokens,
    };
  }

  async generateTokens(user, ipAddress = null, userAgent = null) {
    // Generate access token
    const accessToken = jwt.sign(
      { id: user._id, email: user.email, role: user.role },
      env.JWT.secret,
      { expiresIn: env.JWT.expiresIn }
    );

    // Generate refresh token
    const refreshToken = jwt.sign(
      { id: user._id },
      env.JWT.refreshSecret,
      { expiresIn: env.JWT.refreshExpiresIn }
    );

    // Calculate expiry dates
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

    const refreshExpiresAt = new Date();
    refreshExpiresAt.setDate(refreshExpiresAt.getDate() + 30); // 30 days

    // Create session
    const session = await Session.create({
      userId: user._id,
      token: accessToken,
      refreshToken,
      expiresAt,
      refreshExpiresAt,
      ipAddress,
      userAgent,
    });

    return {
      accessToken,
      refreshToken,
      expiresAt,
      sessionId: session._id,
    };
  }

  async refreshTokens(refreshToken) {
    // Verify refresh token
    let decoded;
    try {
      decoded = jwt.verify(refreshToken, env.JWT.refreshSecret);
    } catch (error) {
      const err = new Error('Invalid or expired refresh token');
      err.statusCode = 401;
      throw err;
    }

    // Find session
    const session = await Session.findOne({
      refreshToken,
      isActive: true,
      refreshExpiresAt: { $gt: new Date() },
    });

    if (!session) {
      const error = new Error('Invalid or expired refresh token');
      error.statusCode = 401;
      throw error;
    }

    // Get user
    const user = await User.findById(decoded.id);
    if (!user || !user.isActive) {
      const error = new Error('User not found or inactive');
      error.statusCode = 401;
      throw error;
    }

    // Revoke old session
    await session.revoke();

    // Generate new tokens
    const newTokens = await this.generateTokens(user, session.ipAddress, session.userAgent);

    return newTokens;
  }

  async logout(accessToken, userId) {
    // Find and revoke session
    const session = await Session.findOneAndUpdate(
      { token: accessToken, userId },
      { revokedAt: new Date(), isActive: false },
      { new: true }
    );

    if (session) {
      await AuditLog.log({
        userId,
        action: 'LOGOUT',
        entityType: 'USER',
        entityId: userId,
        severity: 'INFO',
      });
    }

    return true;
  }

  async changePassword(userId, currentPassword, newPassword) {
    const user = await User.findById(userId);
    if (!user) {
      const error = new Error('User not found');
      error.statusCode = 404;
      throw error;
    }

    // Verify current password
    const isPasswordValid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isPasswordValid) {
      const error = new Error('Current password is incorrect');
      error.statusCode = 401;
      throw error;
    }

    // Hash new password
    const newPasswordHash = await bcrypt.hash(newPassword, 12);
    user.passwordHash = newPasswordHash;
    await user.save();

    // Revoke all sessions except current
    await Session.updateMany(
      { userId, isActive: true },
      { revokedAt: new Date(), isActive: false }
    );

    await AuditLog.log({
      userId,
      action: 'CHANGE_PASSWORD',
      entityType: 'USER',
      entityId: userId,
      severity: 'WARNING',
    });

    return true;
  }

  async forgotPassword(email) {
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      // Don't reveal that user doesn't exist for security
      return true;
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpires = new Date();
    resetTokenExpires.setHours(resetTokenExpires.getHours() + 1);

    // Store reset token (add to user document)
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = resetTokenExpires;
    await user.save();

    // Send email
    const resetUrl = `${env.FRONTEND_URL}/reset-password?token=${resetToken}`;
    await sendEmail({
      to: user.email,
      subject: 'Password Reset Request - QUORUM',
      html: `
        <h1>Password Reset Request</h1>
        <p>You requested to reset your password. Click the link below to proceed:</p>
        <a href="${resetUrl}">Reset Password</a>
        <p>This link expires in 1 hour.</p>
        <p>If you didn't request this, please ignore this email.</p>
      `,
    });

    await AuditLog.log({
      userId: user._id,
      action: 'FORGOT_PASSWORD',
      entityType: 'USER',
      entityId: user._id,
      severity: 'INFO',
    });

    return true;
  }

  async resetPassword(token, newPassword) {
    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
      const error = new Error('Invalid or expired reset token');
      error.statusCode = 400;
      throw error;
    }

    // Hash new password
    const passwordHash = await bcrypt.hash(newPassword, 12);
    user.passwordHash = passwordHash;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    // Revoke all sessions
    await Session.updateMany(
      { userId: user._id, isActive: true },
      { revokedAt: new Date(), isActive: false }
    );

    await AuditLog.log({
      userId: user._id,
      action: 'RESET_PASSWORD',
      entityType: 'USER',
      entityId: user._id,
      severity: 'WARNING',
    });

    return true;
  }
}

module.exports = new AuthService();