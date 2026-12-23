'use strict';
const { markSafeApplicationError } = require('../utils/safe-error-log');
const ID_MAX = 4294967295;
function positive(value, label, max = ID_MAX) {
  if (!((typeof value === 'string' && /^[1-9]\d*$/.test(value)) || (typeof value === 'number' && Number.isInteger(value)))) throw new Error(`${label} must be a positive integer.`);
  const number = Number(value); if (!Number.isSafeInteger(number) || number < 1 || number > max) throw new Error(`${label} is out of range.`); return number;
}
function text(value, label, max) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || Array.from(value.trim()).length > max) throw new Error(`${label} is invalid.`);
  return value.trim() || null;
}
function normalizeBody(body, create) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Request body must be an object.');
  const allowed = new Set(create ? ['staffId','specialty','sessionRate','bio','status'] : ['specialty','sessionRate','bio','status']);
  if (Object.keys(body).some(key => !allowed.has(key))) throw new Error('Request body contains unsupported fields.');
  const rate = body.sessionRate;
  if (!((typeof rate === 'number' && Number.isFinite(rate)) || (typeof rate === 'string' && /^\d+(?:\.\d{1,2})?$/.test(rate)))) throw new Error('Session rate is invalid.');
  const numeric = Number(rate);
  if (numeric < 0 || numeric > 9999999999.99 || Math.abs(numeric * 100 - Math.round(numeric * 100)) > 1e-5) throw new Error('Session rate is invalid.');
  if (!['Active','Inactive'].includes(body.status)) throw new Error('Status must be Active or Inactive.');
  return { ...(create ? {staffId:positive(body.staffId,'Staff ID')} : {}), specialty:text(body.specialty,'Specialty',255), sessionRate:numeric, bio:text(body.bio,'Bio',10000), status:body.status };
}
function normalizeQuery(query) {
  if (Object.keys(query).some(key => !['search','status','page','limit'].includes(key))) throw new Error('Unsupported query parameter.');
  const page=query.page === undefined ? 1 : positive(query.page,'Page',1000000);
  const limit=query.limit === undefined ? 10 : positive(query.limit,'Limit',100);
  const search=text(query.search,'Search',150) || '';
  const status=query.status || ''; if (status && !['Active','Inactive'].includes(status)) throw new Error('Status must be Active or Inactive.');
  return {page,limit,search,status};
}
function middleware(fn) { return (req,_res,next) => {try {fn(req);next();} catch (err) {const e=new Error(err.message);e.status=400;e.code='VALIDATION_ERROR';next(markSafeApplicationError(e));}}; }
const validateList=middleware(req=>{req.validated={...req.validated,query:normalizeQuery(req.query)};});
const validateId=middleware(req=>{req.validated={...req.validated,trainerId:positive(req.params.trainerId,'Trainer ID')};});
const validateCreate=middleware(req=>{req.validated={...req.validated,body:normalizeBody(req.body,true)};});
const validateUpdate=middleware(req=>{req.validated={...req.validated,body:normalizeBody(req.body,false)};});
module.exports={normalizeBody,normalizeQuery,validateList,validateId,validateCreate,validateUpdate};
