'use strict';

const { runValidation, text } = require('./plan.validation');

const CATEGORIES = new Set(['all', 'plans', 'daily_passes', 'promotions']);

function date(value, name) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new RangeError(`${name} must use YYYY-MM-DD.`);
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new RangeError(`${name} must use YYYY-MM-DD.`);
  return value;
}

function validateHistoryAnalyticsQuery(req, _res, next) {
  return runValidation(req, next, () => {
    const query = req.query || {};
    const allowed = new Set(['category', 'search', 'fromDate', 'from_date', 'toDate', 'to_date', 'limit']);
    if (Object.keys(query).some((key) => !allowed.has(key))) throw new RangeError('Query contains unsupported fields.');
    if (query.fromDate !== undefined && query.from_date !== undefined && query.fromDate !== query.from_date) throw new RangeError('Date aliases must agree.');
    if (query.toDate !== undefined && query.to_date !== undefined && query.toDate !== query.to_date) throw new RangeError('Date aliases must agree.');
    const category = query.category === undefined ? 'all' : String(query.category).trim().toLowerCase();
    if (!CATEGORIES.has(category)) throw new RangeError('Category is not supported.');
    const fromDate = query.fromDate ?? query.from_date;
    const toDate = query.toDate ?? query.to_date;
    const normalizedFrom = fromDate === undefined ? undefined : date(fromDate, 'From date');
    const normalizedTo = toDate === undefined ? undefined : date(toDate, 'To date');
    if (normalizedFrom && normalizedTo && normalizedTo < normalizedFrom) throw new RangeError('To date must not precede from date.');
    let limit = 100;
    if (query.limit !== undefined) {
      if (typeof query.limit !== 'string' || !/^[1-9]\d*$/.test(query.limit)) throw new RangeError('Limit must be a positive integer.');
      limit = Number(query.limit);
      if (!Number.isSafeInteger(limit) || limit > 100) throw new RangeError('Limit must be no more than 100.');
    }
    req.validated = { ...(req.validated || {}), query: {
      category,
      search: query.search === undefined ? '' : text(query.search, 'Search', 100),
      fromDate: normalizedFrom,
      toDate: normalizedTo,
      limit,
    } };
  });
}

module.exports = { validateHistoryAnalyticsQuery };
