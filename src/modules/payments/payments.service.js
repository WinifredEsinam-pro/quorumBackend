const axios = require('axios');
const crypto = require('crypto');
const env = require('../../../config/env');
const logger = require('../../../config/logger');
const WalletService = require('../../wallet/wallet.service');
const AuditLog = require('../../../models/AuditLog');

// Coin packages configuration
const COIN_PACKAGES = [
  { amount: 1000, coins: 20, package: 'Basic' },
  { amount: 5000, coins: 100, package: 'Standard' },
  { amount: 10000, coins: 200, package: 'Premium' },
  { amount: 25000, coins: 550, package: 'Pro' },
  { amount: 50000, coins: 1200, package: 'Ultimate' },
];

class PaymentsService {
  getCoinPackage(amount) {
    return COIN_PACKAGES.find(pkg => pkg.amount === amount);
  }

  calculateCoins(amount) {
    const pkg = this.getCoinPackage(amount);
    if (pkg) return pkg.coins;
    // Fallback: 1 coin per 50 NGN
    return Math.floor(amount / 50);
  }

  async initializePaystackPayment(userId, email, amount, metadata = {}) {
    try {
      const pkg = this.getCoinPackage(amount);
      const coins = this.calculateCoins(amount);
      
      const response = await axios.post(
        `${env.PAYSTACK.baseUrl}/transaction/initialize`,
        {
          email,
          amount: amount * 100, // Paystack uses kobo
          metadata: {
            ...metadata,
            userId,
            coins,
            package: pkg?.package || 'Custom',
          },
          callback_url: `${env.FRONTEND_URL}/payment/verify`,
        },
        {
          headers: {
            Authorization: `Bearer ${env.PAYSTACK.secretKey}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (response.data.status) {
        // Store pending transaction
        await WalletService.creditWallet(
          userId,
          coins,
          `Payment initialization: ${response.data.data.reference}`,
          {
            fiatAmount: amount,
            paymentProvider: 'PAYSTACK',
            paymentReference: response.data.data.reference,
            status: 'PENDING',
            package: pkg?.package,
          }
        );

        return {
          authorizationUrl: response.data.data.authorization_url,
          reference: response.data.data.reference,
          coins,
          amount,
        };
      }

      throw new Error('Payment initialization failed');
    } catch (error) {
      logger.error('Paystack initialization error:', error.response?.data || error.message);
      throw new Error('Failed to initialize payment');
    }
  }

  async verifyPaystackPayment(reference) {
    try {
      const response = await axios.get(
        `${env.PAYSTACK.baseUrl}/transaction/verify/${reference}`,
        {
          headers: {
            Authorization: `Bearer ${env.PAYSTACK.secretKey}`,
          },
        }
      );

      if (response.data.status && response.data.data.status === 'success') {
        const { metadata, amount, reference: txRef } = response.data.data;
        
        // Find pending transaction
        const transaction = await WalletService.getTransactionByReference(txRef);
        
        if (transaction && transaction.status !== 'SUCCESS') {
          // Credit wallet with coins
          const coins = metadata.coins || this.calculateCoins(amount / 100);
          
          await WalletService.creditWallet(
            metadata.userId,
            coins,
            `Payment completed: ${txRef}`,
            {
              fiatAmount: amount / 100,
              paymentProvider: 'PAYSTACK',
              paymentReference: txRef,
              status: 'SUCCESS',
              package: metadata.package,
              paystackData: response.data.data,
            }
          );

          await AuditLog.log({
            userId: metadata.userId,
            action: 'PAYMENT_WEBHOOK',
            entityType: 'TRANSACTION',
            entityId: transaction._id,
            newValues: { status: 'SUCCESS', coins },
            metadata: { reference: txRef, amount: amount / 100 },
            severity: 'INFO',
          });
        }

        return {
          success: true,
          amount: amount / 100,
          coins: metadata.coins,
          reference: txRef,
        };
      }

      return { success: false, message: 'Payment verification failed' };
    } catch (error) {
      logger.error('Paystack verification error:', error.response?.data || error.message);
      return { success: false, message: 'Verification failed' };
    }
  }

  async handlePaystackWebhook(payload, signature) {
    // Verify webhook signature
    const hash = crypto
      .createHmac('sha512', env.PAYSTACK.webhookSecret)
      .update(JSON.stringify(payload))
      .digest('hex');

    if (hash !== signature) {
      logger.error('Invalid Paystack webhook signature');
      throw new Error('Invalid webhook signature');
    }

    const { event, data } = payload;

    if (event === 'charge.success') {
      const { reference, metadata, amount } = data;
      
      const transaction = await WalletService.getTransactionByReference(reference);
      
      if (transaction && transaction.status !== 'SUCCESS') {
        const coins = metadata.coins || this.calculateCoins(amount / 100);
        
        await WalletService.creditWallet(
          metadata.userId,
          coins,
          `Payment completed: ${reference}`,
          {
            fiatAmount: amount / 100,
            paymentProvider: 'PAYSTACK',
            paymentReference: reference,
            status: 'SUCCESS',
            package: metadata.package,
            webhookData: data,
          }
        );

        await AuditLog.log({
          userId: metadata.userId,
          action: 'PAYMENT_WEBHOOK',
          entityType: 'TRANSACTION',
          entityId: transaction._id,
          newValues: { status: 'SUCCESS', coins },
          metadata: { reference, amount: amount / 100, event },
          severity: 'INFO',
        });
      }
    }

    return { received: true };
  }

  async initializeFlutterwavePayment(userId, email, amount, metadata = {}) {
    try {
      const coins = this.calculateCoins(amount);
      const pkg = this.getCoinPackage(amount);
      
      const response = await axios.post(
        `${env.FLUTTERWAVE.baseUrl}/payments`,
        {
          tx_ref: `QUORUM_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          amount,
          currency: 'NGN',
          redirect_url: `${env.FRONTEND_URL}/payment/verify`,
          customer: {
            email,
            name: metadata.fullName,
          },
          meta: {
            ...metadata,
            userId,
            coins,
            package: pkg?.package || 'Custom',
          },
          customizations: {
            title: 'QUORUM Voting',
            description: `Purchase ${coins} coins for voting`,
            logo: `${env.FRONTEND_URL}/logo.png`,
          },
        },
        {
          headers: {
            Authorization: `Bearer ${env.FLUTTERWAVE.secretKey}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (response.data.status === 'success') {
        return {
          authorizationUrl: response.data.data.link,
          reference: response.data.data.tx_ref,
          coins,
          amount,
        };
      }

      throw new Error('Payment initialization failed');
    } catch (error) {
      logger.error('Flutterwave initialization error:', error.response?.data || error.message);
      throw new Error('Failed to initialize payment');
    }
  }

  getCoinPackages() {
    return COIN_PACKAGES;
  }
}

module.exports = new PaymentsService();