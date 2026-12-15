const ApiError = require('../utils/ApiError');
const { success } = require('../utils/response');
const reportService = require('../services/reportService');

function businessId(req) {
  const id = req.businessId || req.query.business_id;
  if (!id) throw new ApiError(400, 'business_id wajib ditentukan');
  return Number(id);
}

async function dashboard(req, res) {
  const data = await reportService.dashboardStats(businessId(req));
  return success(res, data, 'Statistik dashboard');
}

async function daily(req, res) {
  const data = await reportService.dailyReport(businessId(req), {
    from: req.query.from,
    to: req.query.to,
    service_id: req.query.service_id
  });
  return success(res, data, 'Laporan harian');
}

async function monthly(req, res) {
  const data = await reportService.monthlyReport(businessId(req), {
    month: req.query.month,
    service_id: req.query.service_id
  });
  return success(res, data, 'Laporan bulanan');
}

async function services(req, res) {
  const data = await reportService.serviceReport(businessId(req), {
    from: req.query.from,
    to: req.query.to
  });
  return success(res, data, 'Laporan per layanan');
}

module.exports = { dashboard, daily, monthly, services };
