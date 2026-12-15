const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { authenticate, authorize } = require('../middleware/auth');
const counterController = require('../controllers/counterController');

const router = express.Router();

router.use(authenticate);

router.get('/', asyncHandler(counterController.listCounters));
router.post(
  '/',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN'),
  asyncHandler(counterController.createCounter)
);
router.put(
  '/:id',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN'),
  asyncHandler(counterController.updateCounter)
);
router.delete(
  '/:id',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN'),
  asyncHandler(counterController.deleteCounter)
);

module.exports = router;
