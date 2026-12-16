const ApiError = require('../utils/ApiError');
const { success, created } = require('../utils/response');
const queueService = require('../services/queueService');
const reviewService = require('../services/reviewService');

function queueId(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(422, 'ID antrean tidak valid');
  return id;
}

async function listQueues(req, res) {
  const result = await queueService.listQueues(req.user, {
    ...req.query,
    business_id: req.businessId || req.query.business_id
  });
  return success(res, result, 'Daftar antrean');
}

async function createQueue(req, res) {
  const data = await queueService.createQueue(req.user, {
    ...req.body,
    business_id: req.businessId || req.body?.business_id,
    ip_address: req.ip
  });
  return created(res, data, `Nomor antrean ${data.queue_code} berhasil dibuat`);
}

async function getQueue(req, res) {
  const data = await queueService.getQueueDetail(queueId(req), req.user);
  return success(res, data, 'Detail antrean');
}

async function getQueueStatus(req, res) {
  const data = await queueService.getQueueDetail(queueId(req), req.user);
  return success(res, {
    id: data.id,
    queue_code: data.queue_code,
    status: data.status,
    position: data.position,
    estimated_wait_minutes: data.estimated_wait_minutes,
    is_call_expired: data.is_call_expired,
    service: { id: data.service_id, name: data.service_name },
    counter_name: data.counter_name,
    queue_date: data.queue_date,
    called_at: data.called_at,
    serving_at: data.serving_at,
    completed_at: data.completed_at
  }, 'Status antrean');
}

async function callQueue(req, res) {
  const data = await queueService.callQueue(queueId(req), req.user, req.body || {});
  return success(res, data, `Antrean ${data.queue_code} dipanggil`);
}

async function callNext(req, res) {
  const data = await queueService.callNext(req.user, {
    business_id: req.businessId || req.body?.business_id,
    service_id: req.body?.service_id,
    counter_id: req.body?.counter_id
  });
  return success(res, data, `Antrean ${data.queue_code} dipanggil`);
}

async function recallQueue(req, res) {
  const data = await queueService.recallQueue(queueId(req), req.user);
  return success(res, data, 'Pemanggilan ulang berhasil');
}

async function startQueue(req, res) {
  const data = await queueService.startQueue(queueId(req), req.user);
  return success(res, data, 'Pelayanan dimulai');
}

async function completeQueue(req, res) {
  const data = await queueService.completeQueue(queueId(req), req.user);
  return success(res, data, 'Pelayanan selesai');
}

async function skipQueue(req, res) {
  const data = await queueService.skipQueue(queueId(req), req.user);
  return success(res, data, 'Antrean dilewati');
}

async function requeueQueue(req, res) {
  const data = await queueService.requeueQueue(queueId(req), req.user, req.body || {});
  return success(res, data, 'Antrean terlewat dipanggil kembali');
}

async function cancelQueue(req, res) {
  const data = await queueService.cancelQueue(queueId(req), req.user, req.body?.reason || null);
  return success(res, data, 'Antrean dibatalkan');
}

async function createReview(req, res) {
  const data = await reviewService.createReview(req.user, queueId(req), req.body || {}, req.ip);
  return success(res, data, 'Ulasan berhasil dikirim');
}

async function estimate(req, res) {
  const businessId = req.businessId || req.query.business_id;
  if (!businessId) throw new ApiError(400, 'business_id wajib ditentukan');
  const serviceId = Number(req.query.service_id);
  if (!serviceId) throw new ApiError(422, 'service_id wajib ditentukan');
  const data = await queueService.getServiceEstimate(Number(businessId), serviceId);
  return success(res, data, 'Estimasi waktu tunggu');
}

module.exports = {
  listQueues,
  createQueue,
  getQueue,
  getQueueStatus,
  callQueue,
  callNext,
  recallQueue,
  startQueue,
  completeQueue,
  skipQueue,
  requeueQueue,
  cancelQueue,
  createReview,
  estimate
};
