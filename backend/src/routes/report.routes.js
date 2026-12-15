const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { authenticate, authorize } = require('../middleware/auth');
const reportController = require('../controllers/reportController');

const router = express.Router();

router.use(authenticate);

router.get(
  '/dashboard',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN', 'STAFF'),
  asyncHandler(reportController.dashboard)
);
router.get(
  '/daily',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN'),
  asyncHandler(reportController.daily)
);
router.get(
  '/monthly',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN'),
  asyncHandler(reportController.monthly)
);
router.get(
  '/services',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN'),
  asyncHandler(reportController.services)
);

module.exports = router;
