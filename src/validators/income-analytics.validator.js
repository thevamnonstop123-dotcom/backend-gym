'use strict';

function validateIncomeYear(req, _res, next) {
  const query = req.query || {};
  if (Object.keys(query).some((key) => key !== 'year')) {
    return next(Object.assign(new Error('Query contains unsupported fields.'), { status: 400 }));
  }

  const rawYear = query.year === undefined ? String(new Date().getUTCFullYear()) : query.year;
  if (typeof rawYear !== 'string' || !/^\d{4}$/.test(rawYear)) {
    return next(Object.assign(new Error('Year must use YYYY format.'), { status: 400 }));
  }

  const year = Number(rawYear);
  if (year < 2000 || year > 2100) {
    return next(Object.assign(new Error('Year must be between 2000 and 2100.'), { status: 400 }));
  }

  req.validated = { ...(req.validated || {}), query: { year } };
  return next();
}

module.exports = { validateIncomeYear };
