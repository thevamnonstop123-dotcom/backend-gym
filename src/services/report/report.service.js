'use strict';

const { Op, col, fn, where: sqlWhere } = require('sequelize');
const { safeId, toCents, fromCents } = require('../../utils/numeric-contract');
const { markSafeApplicationError } = require('../../utils/safe-error-log');

function safeError(status, code, message) {
  return class extends Error {
    constructor() {
      super(message);
      this.status = status;
      this.code = code;
      markSafeApplicationError(this);
    }
  };
}

const FinancialReportUnavailableError = safeError(500, 'FINANCIAL_REPORT_UNAVAILABLE', 'Unable to build the financial report. Please try again later.');
const PaymentReportUnavailableError = safeError(500, 'PAYMENT_REPORT_UNAVAILABLE', 'Unable to build the payment report. Please try again later.');

function getDependencies(overrides) {
  return { models: overrides.models || require('../../models') };
}

function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

function monthsBetween(from, to) {
  const months = [];
  let [year, month] = from.slice(0, 7).split('-').map(Number);
  const [lastYear, lastMonth] = to.slice(0, 7).split('-').map(Number);
  while (year < lastYear || (year === lastYear && month <= lastMonth)) {
    months.push(`${year}-${String(month).padStart(2, '0')}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return months;
}

function groupRows(rows, keyName, labelName) {
  return rows
    .map((row) => ({
      [labelName]: row[keyName],
      total: fromCents(toCents(row.total)),
      count: Number(row.count)
    }))
    .sort((a, b) => b.total - a.total || String(a[labelName]).localeCompare(String(b[labelName])));
}

const SUM_AMOUNT = (table) => [fn('SUM', col(`${table}.amount`)), 'total'];

/**
 * Financial report for a date range.
 * Income = paid payments only, counted once, by the day they were paid (EXP-03/04).
 * Net profit = total income - total expenses.
 */
async function getFinancialReport({ from, to }, overrides = {}) {
  const { models } = getDependencies(overrides);
  const paidWhere = {
    status: 'paid',
    currency: 'MMK',
    [Op.and]: [sqlWhere(fn('DATE', col('Payment.paid_at')), { [Op.between]: [from, to] })]
  };
  const expenseWhere = { expenseDate: { [Op.between]: [from, to] } };
  const countOf = (table, column) => [fn('COUNT', col(`${table}.${column}`)), 'count'];

  try {
    const [byMethod, byType, monthlyIncome, byCategory, monthlyExpenses, missingPaidAtCount, nonMmkPaidCount] = await Promise.all([
      models.Payment.findAll({
        attributes: [[col('Payment.payment_method'), 'paymentMethod'], SUM_AMOUNT('Payment'), countOf('Payment', 'payment_id')],
        where: paidWhere,
        group: ['Payment.payment_method'],
        raw: true
      }),
      models.Payment.findAll({
        attributes: [[col('Payment.payment_type'), 'paymentType'], SUM_AMOUNT('Payment'), countOf('Payment', 'payment_id')],
        where: paidWhere,
        group: ['Payment.payment_type'],
        raw: true
      }),
      models.Payment.findAll({
        attributes: [[fn('DATE_FORMAT', col('Payment.paid_at'), '%Y-%m'), 'month'], SUM_AMOUNT('Payment')],
        where: paidWhere,
        group: ['month'],
        raw: true
      }),
      models.Expense.findAll({
        attributes: ['categoryId', SUM_AMOUNT('Expense'), countOf('Expense', 'expense_id')],
        where: expenseWhere,
        group: ['Expense.category_id'],
        raw: true
      }),
      models.Expense.findAll({
        attributes: [[fn('DATE_FORMAT', col('Expense.expense_date'), '%Y-%m'), 'month'], SUM_AMOUNT('Expense')],
        where: expenseWhere,
        group: ['month'],
        raw: true
      }),
      models.Payment.count({ where: { status: 'paid', paid_at: null } }),
      models.Payment.count({ where: { status: 'paid', currency: { [Op.ne]: 'MMK' } } })
    ]);

    const categories = byCategory.length === 0
      ? []
      : await models.ExpenseCategory.findAll({
        where: { categoryId: byCategory.map((row) => row.categoryId) },
        attributes: ['categoryId', 'name']
      });
    const names = new Map(categories.map((category) => [String(category.categoryId), category.name]));

    const incomeCents = byMethod.reduce((sum, row) => sum + toCents(row.total), 0n);
    const expenseCents = byCategory.reduce((sum, row) => sum + toCents(row.total), 0n);

    const incomeByMonth = new Map(monthlyIncome.map((row) => [row.month, toCents(row.total)]));
    const expensesByMonth = new Map(monthlyExpenses.map((row) => [row.month, toCents(row.total)]));

    return {
      from,
      to,
      historicalExceptions: { missingPaidAtCount, nonMmkPaidCount },
      totalIncome: fromCents(incomeCents),
      totalExpenses: fromCents(expenseCents),
      netProfit: fromCents(incomeCents - expenseCents),
      paymentCount: byMethod.reduce((sum, row) => sum + Number(row.count), 0),
      expenseCount: byCategory.reduce((sum, row) => sum + Number(row.count), 0),
      incomeByMethod: groupRows(byMethod, 'paymentMethod', 'method'),
      incomeByType: groupRows(byType, 'paymentType', 'type'),
      expensesByCategory: byCategory
        .map((row) => ({
          categoryId: safeId(row.categoryId),
          categoryName: names.get(String(row.categoryId)) ?? 'Unknown',
          total: fromCents(toCents(row.total)),
          count: Number(row.count)
        }))
        .sort((a, b) => b.total - a.total || a.categoryName.localeCompare(b.categoryName)),
      monthly: monthsBetween(from, to).map((month) => {
        const income = incomeByMonth.get(month) ?? 0n;
        const expenses = expensesByMonth.get(month) ?? 0n;
        return { month, income: fromCents(income), expenses: fromCents(expenses), net: fromCents(income - expenses) };
      })
    };
  } catch (_error) {
    throw new FinancialReportUnavailableError();
  }
}

function buildPaymentWhere({ from, to, search, method, type, status }) {
  // A payment belongs to the day it was paid; unpaid rows fall back to the day they were created.
  const conditions = [
    { currency: 'MMK' },
    { [Op.or]: [
      { status: 'paid', [Op.and]: [sqlWhere(fn('DATE', col('Payment.paid_at')), { [Op.between]: [from, to] })] },
      { status: { [Op.ne]: 'paid' }, [Op.and]: [sqlWhere(fn('DATE', fn('COALESCE', col('Payment.paid_at'), col('Payment.created_at'))), { [Op.between]: [from, to] })] }
    ] }
  ];
  if (status !== 'all') {
    conditions.push({ status });
  }
  if (type) {
    conditions.push({ payment_type: type });
  }
  if (method) {
    conditions.push({ payment_method: method });
  }
  if (search) {
    const pattern = `%${escapeLikePattern(search)}%`;
    conditions.push({
      [Op.or]: [
        { receipt_no: { [Op.like]: pattern } },
        { '$member.full_name$': { [Op.like]: pattern } },
        { '$member.member_code$': { [Op.like]: pattern } },
        { '$guest.full_name$': { [Op.like]: pattern } }
      ]
    });
  }
  return { [Op.and]: conditions };
}

function safePaymentRow(payment) {
  return {
    paymentId: safeId(payment.paymentId ?? payment.payment_id),
    receiptNo: payment.receiptNo ?? payment.receipt_no,
    paymentType: payment.paymentType ?? payment.payment_type,
    paymentMethod: payment.paymentMethod ?? payment.payment_method,
    amount: Number(payment.amount),
    currency: payment.currency,
    status: payment.status,
    paidAt: payment.paidAt ?? payment.paid_at ?? null,
    createdAt: payment.createdAt ?? payment.created_at ?? null,
    memberId: (payment.memberId ?? payment.member_id) == null ? null : safeId(payment.memberId ?? payment.member_id),
    memberCode: payment.member?.memberCode ?? payment.member?.member_code ?? null,
    payerName: payment.member?.fullName ?? payment.member?.full_name ?? payment.guest?.fullName ?? null,
    subscriptionId: (payment.subscriptionId ?? payment.subscription_id) == null ? null : safeId(payment.subscriptionId ?? payment.subscription_id)
  };
}

/**
 * Payment report: the payments in the chosen period with their total.
 * The summary is aggregated with the same filter as the rows, so the total is
 * always exactly the sum of the matching payment records.
 */
async function getPaymentReport(query, overrides = {}) {
  const { models } = getDependencies(overrides);
  const where = buildPaymentWhere(query);
  const joins = (memberAttributes, guestAttributes) => [
    { model: models.Member, as: 'member', attributes: memberAttributes },
    { model: models.Guest, as: 'guest', attributes: guestAttributes }
  ];

  try {
    const [result, grouped, methods] = await Promise.all([
      models.Payment.findAndCountAll({
        where,
        include: joins(['member_code', 'full_name'], ['fullName']),
        order: [[fn('COALESCE', col('Payment.paid_at'), col('Payment.created_at')), 'DESC'], ['payment_id', 'DESC']],
        limit: query.limit,
        offset: (query.page - 1) * query.limit,
        subQuery: false
      }),
      models.Payment.findAll({
        attributes: [[col('Payment.payment_method'), 'paymentMethod'], SUM_AMOUNT('Payment'), [fn('COUNT', col('Payment.payment_id')), 'count']],
        where,
        include: joins([], []),
        group: ['Payment.payment_method'],
        raw: true
      }),
      models.Payment.findAll({
        attributes: [[fn('DISTINCT', col('Payment.payment_method')), 'method']],
        order: [['payment_method', 'ASC']],
        raw: true
      })
    ]);

    const byMethod = groupRows(grouped, 'paymentMethod', 'method');
    const totalCents = grouped.reduce((sum, row) => sum + toCents(row.total), 0n);

    return {
      payments: result.rows.map(safePaymentRow),
      summary: {
        totalAmount: fromCents(totalCents),
        paymentCount: grouped.reduce((sum, row) => sum + Number(row.count), 0),
        byMethod
      },
      availableMethods: methods.map((row) => row.method),
      pagination: {
        page: query.page,
        limit: query.limit,
        total: result.count,
        totalPages: result.count === 0 ? 0 : Math.ceil(result.count / query.limit)
      }
    };
  } catch (_error) {
    throw new PaymentReportUnavailableError();
  }
}

module.exports = {
  FinancialReportUnavailableError,
  PaymentReportUnavailableError,
  getFinancialReport,
  getPaymentReport,
  monthsBetween
};