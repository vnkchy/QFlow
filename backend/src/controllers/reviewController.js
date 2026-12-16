const reviewService = require('../services/reviewService');
const { success } = require('../utils/response');

async function listReviews(req, res) {
  const businessId = req.user.role === 'SUPER_ADMIN' ? req.businessId || null : req.user.business_id;
  const data = await reviewService.listReviews(businessId, req.query || {});
  return success(res, data, 'Daftar ulasan');
}

async function publicBusinessReviews(req, res) {
  const data = await reviewService.getPublicBusinessReviews(req.params.id);
  return success(res, data, 'Ulasan usaha');
}

module.exports = { listReviews, publicBusinessReviews };
