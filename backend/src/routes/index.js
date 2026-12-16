const express = require('express');

const router = express.Router();

router.use('/auth', require('./auth.routes'));
router.use('/businesses', require('./business.routes'));
router.use('/services', require('./service.routes'));
router.use('/users', require('./user.routes'));
router.use('/customers', require('./customer.routes'));
router.use('/counters', require('./counter.routes'));
router.use('/queues', require('./queue.routes'));
router.use('/reports', require('./report.routes'));
router.use('/reviews', require('./review.routes'));
router.use('/public', require('./public.routes'));

module.exports = router;
