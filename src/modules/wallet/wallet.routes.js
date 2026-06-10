const express = require('express');
const router = express.Router();
const WalletController = require('./wallet.controller');
const { authMiddleware } = require('../../middleware/auth');

router.use(authMiddleware);

router.get('/', WalletController.getWallet);
router.get('/balance', WalletController.getBalance);
router.get('/transactions', WalletController.getTransactionHistory);
router.get('/transactions/:reference', WalletController.getTransaction);

module.exports = router;