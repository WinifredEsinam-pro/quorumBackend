# QUORUM Backend - Event Award Nominee Voting System

A secure, transparent, and scalable voting platform with wallet-based coin system for award events and competitions.

## Features

### Core Features
- 🔐 **Authentication**: JWT-based authentication with refresh tokens
- 💰 **Wallet System**: Virtual wallet with coin balance tracking
- 🎯 **Voting Engine**: Secure vote casting with atomic transactions
- 📊 **Leaderboard**: Real-time leaderboard with Redis caching
- 🏆 **Campaign Management**: Create and manage voting campaigns
- 💳 **Payment Integration**: Paystack & Flutterwave support
- 👑 **Admin Dashboard**: Comprehensive admin controls and monitoring
- 📝 **Audit Logging**: Complete audit trail for all actions

### Security Features
- Rate limiting per endpoint
- Idempotency keys for payments
- Webhook signature verification
- Session management
- Password hashing with bcrypt
- Input validation with Joi
- Helmet.js for security headers
- CORS configuration

## Tech Stack

- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Caching**: Redis (for rate limiting and leaderboards)
- **Authentication**: JWT
- **Payments**: Paystack, Flutterwave
- **Logging**: Winston
- **Testing**: Vitest
- **Container**: Docker

## API Documentation

### Base URL