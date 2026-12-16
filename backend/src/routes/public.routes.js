const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const publicController = require('../controllers/publicController');
const reviewController = require('../controllers/reviewController');

const router = express.Router();

router.get('/businesses', asyncHandler(publicController.listBusinesses));
router.get('/businesses/:id/services', asyncHandler(publicController.getServices));
router.get('/businesses/:id/estimate', asyncHandler(publicController.getEstimate));
router.get('/businesses/:id/reviews', asyncHandler(reviewController.publicBusinessReviews));
router.get('/businesses/:id', asyncHandler(publicController.getBusiness));
router.get('/queues/:id/status', asyncHandler(publicController.getQueueStatus));

module.exports = router;
