const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { authenticate, authorize } = require('../middleware/auth');
const queueController = require('../controllers/queueController');

const router = express.Router();

router.use(authenticate);

router.get('/estimate', asyncHandler(queueController.estimate));
router.get('/', asyncHandler(queueController.listQueues));
router.post('/', asyncHandler(queueController.createQueue));
router.post(
  '/call-next',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN', 'STAFF'),
  asyncHandler(queueController.callNext)
);

router.get('/:id/status', asyncHandler(queueController.getQueueStatus));
router.get('/:id', asyncHandler(queueController.getQueue));

router.post(
  '/:id/call',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN', 'STAFF'),
  asyncHandler(queueController.callQueue)
);
router.post(
  '/:id/recall',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN', 'STAFF'),
  asyncHandler(queueController.recallQueue)
);
router.post(
  '/:id/start',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN', 'STAFF'),
  asyncHandler(queueController.startQueue)
);
router.post(
  '/:id/complete',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN', 'STAFF'),
  asyncHandler(queueController.completeQueue)
);
router.post(
  '/:id/skip',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN', 'STAFF'),
  asyncHandler(queueController.skipQueue)
);
router.post(
  '/:id/requeue',
  authorize('SUPER_ADMIN', 'BUSINESS_ADMIN', 'STAFF'),
  asyncHandler(queueController.requeueQueue)
);
router.post('/:id/cancel', asyncHandler(queueController.cancelQueue));
router.post('/:id/review', authorize('CUSTOMER'), asyncHandler(queueController.createReview));

module.exports = router;
