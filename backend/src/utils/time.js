const env = require('../config/env');

function dateInTimezone(date = new Date(), timeZone = env.timezone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function timeInTimezone(date = new Date(), timeZone = env.timezone) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).format(date);
}

function currentMonth(timeZone = env.timezone) {
  return dateInTimezone(new Date(), timeZone).slice(0, 7);
}

function isDateString(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isMonthString(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}$/.test(value);
}

module.exports = { dateInTimezone, timeInTimezone, currentMonth, isDateString, isMonthString };
