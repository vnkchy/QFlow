const crypto = require('crypto');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;
const DAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function normalizeTime(value, field = 'jam') {
  const text = String(value || '').trim();
  const match = text.match(TIME_RE);
  if (!match) throw new ApiError(422, `${field} harus berformat HH:MM atau HH:MM:SS`);
  return `${match[1]}:${match[2]}:${match[3] || '00'}`;
}

function parseOptionalCoordinate(value, field, min, max) {
  if (value === undefined || value === null || String(value).trim() === '') return null;
  if (typeof value === 'boolean' || Array.isArray(value)) {
    throw new ApiError(422, `${field} harus berupa angka antara ${min} dan ${max}`);
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    throw new ApiError(422, `${field} harus antara ${min} dan ${max}`);
  }
  return Math.round(parsed * 1e7) / 1e7;
}

function parseOptionalDailyLimit(value) {
  if (value === undefined || value === null || String(value).trim() === '') return null;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new ApiError(422, 'Batas antrean harian harus berupa angka >= 0');
  }
  if (parsed === 0) return null;
  if (parsed > 10000) throw new ApiError(422, 'Batas antrean harian maksimal 10000');
  return parsed;
}

function parseRadius(value, fallback = 100) {
  if (value === undefined || value === null || String(value).trim() === '') return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100000) {
    throw new ApiError(422, 'Radius lokasi harus berupa angka 1 sampai 100000 meter');
  }
  return parsed;
}

function dayOfWeekInTimezone(date, timeZone) {
  const label = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' }).format(date);
  return DAY_INDEX[label] ?? 0;
}

function timeInTimezone(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date);
  const map = {};
  for (const part of parts) if (part.type !== 'literal') map[part.type] = part.value;
  return `${map.hour}:${map.minute}:${map.second}`;
}

function getOpenStatus(business, hours = [], now = new Date()) {
  const timeZone = business.timezone || env.timezone;
  const fallbackOpen = normalizeTime(business.open_time || '09:00:00', 'Jam buka');
  const fallbackClose = normalizeTime(business.close_time || '21:00:00', 'Jam tutup');
  let openTime = fallbackOpen;
  let closeTime = fallbackClose;
  let reason = null;
  let message = '';

  const day = dayOfWeekInTimezone(now, timeZone);
  const today = (hours || []).find((item) => Number(item.day_of_week) === day);
  if (today) {
    if (Number(today.is_closed)) {
      reason = 'closed_today';
      message = 'Usaha tutup pada hari ini.';
    } else {
      if (today.open_time) openTime = normalizeTime(today.open_time, 'Jam buka');
      if (today.close_time) closeTime = normalizeTime(today.close_time, 'Jam tutup');
    }
  }

  const temporarilyClosed = Boolean(Number(business.is_temporarily_closed));
  if (temporarilyClosed) {
    reason = 'temporarily_closed';
    message = 'Usaha sedang tutup sementara.';
  }

  if (!reason) {
    const current = timeInTimezone(now, timeZone);
    const open = openTime === closeTime || (openTime < closeTime && current >= openTime && current < closeTime);
    const overnight = closeTime < openTime && (current >= openTime || current < closeTime);
    if (open || overnight) {
      return {
        is_open: true,
        status: 'open',
        status_label: 'Buka',
        status_reason: null,
        status_message: `Usaha buka sampai ${closeTime.slice(0, 5)}.`,
        open_time: openTime,
        close_time: closeTime,
        is_temporarily_closed: false
      };
    }
    reason = 'outside_hours';
    message = `Usaha sedang tutup. Jam operasional ${openTime.slice(0, 5)}-${closeTime.slice(0, 5)} (${timeZone}).`;
  }

  return {
    is_open: false,
    status: 'closed',
    status_label: 'Tutup',
    status_reason: reason,
    status_message: message,
    open_time: openTime,
    close_time: closeTime,
    is_temporarily_closed: temporarilyClosed
  };
}

function ensureQrToken(current = null) {
  return current || crypto.randomBytes(18).toString('hex');
}

function makeQrPayload(business) {
  if (!business.qr_token) throw new ApiError(409, 'QR usaha belum dibuat');
  return `qflow://checkin?business_id=${Number(business.id)}&token=${encodeURIComponent(business.qr_token)}`;
}

function extractQrToken(input, expectedBusinessId) {
  const text = String(input || '').trim();
  if (!text) return '';
  if (text.startsWith('qflow:')) {
    try {
      const url = new URL(text);
      const businessId = Number(url.searchParams.get('business_id'));
      if (businessId && expectedBusinessId && businessId !== Number(expectedBusinessId)) {
        throw new ApiError(422, 'QR tidak valid untuk usaha ini');
      }
      return url.searchParams.get('token') || '';
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(422, 'Format QR tidak valid');
    }
  }
  return text;
}

function tokensMatch(expected, provided) {
  if (!expected || !provided) return false;
  const left = Buffer.from(String(expected));
  const right = Buffer.from(String(provided));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function distanceMeters(lat1, lon1, lat2, lon2) {
  const toRad = (value) => (value * Math.PI) / 180;
  const earthRadius = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

module.exports = {
  normalizeTime,
  parseOptionalCoordinate,
  parseOptionalDailyLimit,
  parseRadius,
  dayOfWeekInTimezone,
  timeInTimezone,
  getOpenStatus,
  ensureQrToken,
  makeQrPayload,
  extractQrToken,
  tokensMatch,
  distanceMeters
};
