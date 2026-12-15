const ApiError = require('../utils/ApiError');

function notFound(req, res) {
  res.status(404).json({ success: false, message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(error, req, res, next) {
  if (error instanceof ApiError) {
    const body = { success: false, message: error.message };
    if (error.errors) body.errors = error.errors;
    return res.status(error.status).json(body);
  }

  if (error && error.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Format JSON tidak valid' });
  }

  if (error && error.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      success: false,
      message: 'Data sudah ada. Gunakan nilai yang berbeda.'
    });
  }

  if (error && error.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(400).json({
      success: false,
      message: 'Data referensi tidak ditemukan.'
    });
  }

  if (error && error.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(409).json({
      success: false,
      message: 'Data masih digunakan oleh data lain.'
    });
  }

  console.error('[ERROR]', error);
  return res.status(500).json({
    success: false,
    message: 'Terjadi kesalahan pada server'
  });
}

module.exports = { notFound, errorHandler };
