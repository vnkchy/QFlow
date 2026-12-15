const ApiError = require('./ApiError');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function assert(condition, message, status = 422) {
  if (!condition) throw new ApiError(status, message);
}

function requireFields(body, fields) {
  const missing = fields.filter((field) => {
    const value = body ? body[field] : undefined;
    return value === undefined || value === null || String(value).trim() === '';
  });
  if (missing.length > 0) {
    throw new ApiError(422, `Field wajib diisi: ${missing.join(', ')}`);
  }
}

function email(value, field = 'email') {
  const normalized = String(value || '').trim().toLowerCase();
  assert(EMAIL_RE.test(normalized), `${field} tidak valid`);
  return normalized;
}

function password(value, field = 'password') {
  assert(typeof value === 'string' && value.length >= 8, `${field} minimal 8 karakter`);
  return value;
}

function positiveInt(value, field) {
  const parsed = Number.parseInt(value, 10);
  assert(Number.isInteger(parsed) && parsed > 0, `${field} harus berupa angka positif`);
  return parsed;
}

function nonNegativeInt(value, field) {
  const parsed = Number.parseInt(value, 10);
  assert(Number.isInteger(parsed) && parsed >= 0, `${field} harus berupa angka >= 0`);
  return parsed;
}

function nonNegativeNumber(value, field) {
  const parsed = Number(value);
  assert(Number.isFinite(parsed) && parsed >= 0, `${field} harus berupa angka >= 0`);
  return Math.round(parsed * 100) / 100;
}

function oneOf(value, allowed, field) {
  assert(allowed.includes(value), `${field} harus salah satu dari: ${allowed.join(', ')}`);
  return value;
}

function optionalString(value, max = 255) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  if (!text) return null;
  return text.slice(0, max);
}

function booleanFlag(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'boolean') return value;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

function idParam(value, field = 'id') {
  const parsed = Number.parseInt(value, 10);
  assert(Number.isInteger(parsed) && parsed > 0, `${field} tidak valid`);
  return parsed;
}

module.exports = {
  assert,
  requireFields,
  email,
  password,
  positiveInt,
  nonNegativeInt,
  nonNegativeNumber,
  oneOf,
  optionalString,
  booleanFlag,
  idParam
};
