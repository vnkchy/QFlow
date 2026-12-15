const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { authenticate, authorize } = require('../middleware/auth');
const customerController = require('../controllers/customerController');

const router = express.Router();

router.use(authenticate, authorize('SUPER_ADMIN', 'BUSINESS_ADMIN'));

router.get('/', asyncHandler(customerController.listCustomers));
router.put('/:id', asyncHandler(customerController.updateCustomer));

module.exports = router;
