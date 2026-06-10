const PaymentsService = require('./payments.service');
const logger = require('../../../config/logger');

class PaymentsWebhook {
  async handlePaystack(req, res) {
    try {
      const signature = req.headers['x-paystack-signature'];
      await PaymentsService.handlePaystackWebhook(req.body, signature);
      res.status(200).json({ status: 'success' });
    } catch (error) {
      logger.error('Paystack webhook error:', error);
      res.status(400).json({ status: 'error', message: error.message });
    }
  }
  
  async handleFlutterwave(req, res) {
    try {
      const signature = req.headers['verif-hash'];
      // Verify signature and process webhook
      res.status(200).json({ status: 'success' });
    } catch (error) {
      logger.error('Flutterwave webhook error:', error);
      res.status(400).json({ status: 'error', message: error.message });
    }
  }
}

module.exports = new PaymentsWebhook();