const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { authenticate, authorize } = require('../middleware/auth');
const reviewController = require('../controllers/reviewController');

const router = express.Router();

router.use(authenticate, authorize('SUPER_ADMIN', 'BUSINESS_ADMIN'));

router.get('/', asyncHandler(reviewController.listReviews));

module.exports = router;
