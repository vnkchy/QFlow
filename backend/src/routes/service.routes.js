const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { authenticate, authorize } = require('../middleware/auth');
const serviceController = require('../controllers/serviceController');

const router = express.Router();

router.use(authenticate);

router.get('/', asyncHandler(serviceController.listServices));
router.post(
  '/',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN'),
  asyncHandler(serviceController.createService)
);
router.put(
  '/:id',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN'),
  asyncHandler(serviceController.updateService)
);
router.delete(
  '/:id',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN'),
  asyncHandler(serviceController.deleteService)
);

module.exports = router;
