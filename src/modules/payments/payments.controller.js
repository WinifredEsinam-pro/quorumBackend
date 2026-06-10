const PaymentsService = require('./payments.service');

class PaymentsController {
  async initializePayment(req, res, next) {
    try {
      const { amount, provider = 'PAYSTACK' } = req.body;
      const { email, _id: userId, firstName, lastName } = req.user;
      
      const pkg = PaymentsService.getCoinPackage(amount);
      if (!pkg) {
        return res.status(400).json({
          success: false,
          message: 'Invalid payment amount. Please select a valid coin package.',
        });
      }
      
      let result;
      if (provider === 'PAYSTACK') {
        result = await PaymentsService.initializePaystackPayment(
          userId,
          email,
          amount,
          { fullName: `${firstName} ${lastName}` }
        );
      } else if (provider === 'FLUTTERWAVE') {
        result = await PaymentsService.initializeFlutterwavePayment(
          userId,
          email,
          amount,
          { fullName: `${firstName} ${lastName}` }
        );
      } else {
        return res.status(400).json({
          success: false,
          message: 'Invalid payment provider',
        });
      }
      
      res.status(200).json({
        success: true,
        message: 'Payment initialized successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
  
  async verifyPayment(req, res, next) {
    try {
      const { reference, provider = 'PAYSTACK' } = req.query;
      
      let result;
      if (provider === 'PAYSTACK') {
        result = await PaymentsService.verifyPaystackPayment(reference);
      } else {
        result = await PaymentsService.verifyFlutterwavePayment(reference);
      }
      
      if (result.success) {
        res.status(200).json({
          success: true,
          message: 'Payment verified successfully',
          data: result,
        });
      } else {
        res.status(400).json({
          success: false,
          message: result.message,
        });
      }
    } catch (error) {
      next(error);
    }
  }
  
  async getCoinPackages(req, res, next) {
    try {
      const packages = PaymentsService.getCoinPackages();
      res.status(200).json({
        success: true,
        data: packages,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new PaymentsController();