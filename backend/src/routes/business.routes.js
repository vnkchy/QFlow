const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { authenticate, authorize } = require('../middleware/auth');
const businessController = require('../controllers/businessController');

const router = express.Router();

router.use(authenticate);

router.get('/', asyncHandler(businessController.listBusinesses));
router.get('/:id/operating-hours', asyncHandler(businessController.getOperatingHours));
router.put(
  '/:id/operating-hours',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN'),
  asyncHandler(businessController.updateOperatingHours)
);
router.get(
  '/:id/qr',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN'),
  asyncHandler(businessController.getBusinessQr)
);
router.post(
  '/:id/qr',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN'),
  asyncHandler(businessController.regenerateBusinessQr)
);
router.get('/:id', asyncHandler(businessController.getBusiness));
router.post('/', authorize('SUPER_ADMIN'), asyncHandler(businessController.createBusiness));
router.put(
  '/:id',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN'),
  asyncHandler(businessController.updateBusiness)
);

module.exports = router;
