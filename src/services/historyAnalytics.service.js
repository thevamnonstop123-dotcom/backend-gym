'use strict';

const db = require('../models');
const { Op } = require('sequelize');

const {
  MembershipPlan,
  DailyPass,
  Promotion,
  Subscription,
  Payment,
  Member,
  Guest,
} = db;

// JSON history is not queryable with the approved schema.  Keep that read
// bounded and make any possible truncation visible to callers.
const HISTORY_SOURCE_LIMIT = 1000;

function parseHistory(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function formatDetail(entry) {
  if (!entry || typeof entry !== 'object') return '';
  if (entry.note) return String(entry.note);
  if (entry.previous && entry.current) {
    const keys = Object.keys(entry.current);
    if (keys.length > 0) {
      return keys
        .map((k) => `${k}: ${JSON.stringify(entry.previous[k] ?? null)} → ${JSON.stringify(entry.current[k])}`)
        .join(' | ');
    }
  }
  if (entry.current) {
    return Object.entries(entry.current)
      .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
      .join(' | ');
  }
  return JSON.stringify(entry);
}

function extractLogsFromRows(rows, category, metaBuilder) {
  if (!Array.isArray(rows)) return [];
  const logs = [];
  for (const row of rows) {
    const plain = typeof row.get === 'function' ? row.get({ plain: true }) : row;
    const historyList = parseHistory(plain.history);
    const meta = metaBuilder(plain);
    historyList.forEach((entry, index) => {
      const atValue = entry.at || plain.updated_at || plain.created_at || null;
      logs.push({
        id: entry.id || `${category}_${meta.itemCodeOrId}_${index}`,
        category,
        itemCodeOrId: meta.itemCodeOrId,
        itemName: meta.itemName,
        action: entry.action || 'updated',
        detail: formatDetail(entry),
        effectiveRange: meta.effectiveRange || '—',
        at: atValue,
      });
    });
  }
  return logs;
}

function toDateOnly(value) {
  if (!value) return null;
  const str = String(value).trim();
  return str.length >= 10 ? str.slice(0, 10) : null;
}

function matchesDateRange(dateTimeValue, fromDate, toDate) {
  if (!fromDate && !toDate) return true;
  const onlyDate = toDateOnly(dateTimeValue);
  if (!onlyDate) return false;
  if (fromDate && onlyDate < fromDate) return false;
  if (toDate && onlyDate > toDate) return false;
  return true;
}

// DECIMAL values are kept as strings. This avoids IEEE-754 rounding in reports.
function decimalToCents(value) {
  if (value === null || value === undefined || value === '') return null;
  const text = String(value).trim();
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(text)) return null;
  const negative = text.startsWith('-');
  const [whole, fraction = ''] = (negative ? text.slice(1) : text).split('.');
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  return negative ? -cents : cents;
}

function centsToDecimal(cents) {
  const negative = cents < 0n;
  const absolute = negative ? -cents : cents;
  return `${negative ? '-' : ''}${absolute / 100n}.${String(absolute % 100n).padStart(2, '0')}`;
}

function snapshotDecimal(...values) {
  for (const value of values) {
    const cents = decimalToCents(value);
    if (cents !== null) return centsToDecimal(cents);
  }
  return null;
}

const historyAnalyticsService = {
  async getOverview(filters = {}) {
    const category = String(filters.category || 'all').trim().toLowerCase();
    const search = String(filters.search || '').trim().toLowerCase();
    const fromDate = toDateOnly(filters.fromDate || filters.from_date);
    const toDate = toDateOnly(filters.toDate || filters.to_date);
    const limit = Number.isSafeInteger(filters.limit) ? filters.limit : 100;
    const paymentWhere = { status: 'paid' };
    if (fromDate || toDate) {
      paymentWhere.paid_at = {
        [Op.between]: [
          fromDate ? `${fromDate}T00:00:00.000Z` : '1000-01-01T00:00:00.000Z',
          toDate ? `${toDate}T23:59:59.999Z` : '9999-12-31T23:59:59.999Z',
        ],
      };
    }

    const [plans, passes, promos, payments] = await Promise.all([
      MembershipPlan ? MembershipPlan.findAll({ limit: HISTORY_SOURCE_LIMIT, order: [['plan_id', 'DESC']] }) : [],
      DailyPass ? DailyPass.findAll({ limit: HISTORY_SOURCE_LIMIT, order: [['daily_pass_id', 'DESC']] }) : [],
      Promotion ? Promotion.findAll({ limit: HISTORY_SOURCE_LIMIT, order: [['promotion_id', 'DESC']] }) : [],
      Payment
        ? Payment.findAll({
            // Revenue reports must never include pending, failed, or refunded
            // payment attempts.  Historical snapshots belong to each settled
            // payment, not to its subscription.
            where: paymentWhere,
            include: [
              { model: Member, as: 'member', attributes: ['member_id', 'full_name'] },
              { model: Guest, as: 'guest', attributes: ['guestId', 'fullName'] },
              { model: Subscription, as: 'subscription' },
              { model: DailyPass, as: 'dailyPass' },
            ],
            order: [['payment_id', 'DESC']],
          })
        : [],
    ]);

    const planLogs = extractLogsFromRows(plans, 'plans', (p) => {
      const id = p.plan_id ?? p.planId ?? p.id;
      const effFrom = p.effective_from ?? p.effectiveFrom ?? '—';
      const effTo = p.effective_to ?? p.effectiveTo ?? 'Open';
      return { itemCodeOrId: `PLAN-${id}`, itemName: p.name, effectiveRange: `${effFrom} → ${effTo}` };
    });
    const passLogs = extractLogsFromRows(passes, 'daily_passes', (d) => {
      const id = d.daily_pass_id ?? d.dailyPassId ?? d.id;
      const effFrom = d.effective_from ?? d.effectiveFrom ?? '—';
      const effTo = d.effective_to ?? d.effectiveTo ?? 'Open';
      return { itemCodeOrId: `PASS-${id}`, itemName: d.tier, effectiveRange: `${effFrom} → ${effTo}` };
    });
    const promoLogs = extractLogsFromRows(promos, 'promotions', (pr) => {
      const id = pr.promotion_id ?? pr.promotionId ?? pr.id;
      const startDate = pr.start_date ?? pr.startDate ?? '—';
      const endDate = pr.end_date ?? pr.endDate ?? '—';
      return { itemCodeOrId: pr.code || `PROMO-${id}`, itemName: pr.title, effectiveRange: `${startDate} → ${endDate}` };
    });

    let changeLogs = [...planLogs, ...passLogs, ...promoLogs].sort((a, b) =>
      String(b.at || '').localeCompare(String(a.at || ''))
    );
    let salesSnapshots = payments.map((pay) => {
      const p = typeof pay.get === 'function' ? pay.get({ plain: true }) : pay;
      const memberName = p.member?.full_name || p.member?.fullName ||
        (p.guest?.fullName || p.guest?.full_name ? `Guest - ${p.guest.fullName || p.guest.full_name}` :
          p.member_id || p.memberId ? `Member #${p.member_id || p.memberId}` : 'Walk-in');
      const base = snapshotDecimal(p.baseAmountSnapshot ?? p.base_amount_snapshot);
      const discount = snapshotDecimal(p.discountAmountSnapshot ?? p.discount_amount_snapshot);
      const final = snapshotDecimal(p.paidAmountSnapshot ?? p.paid_amount_snapshot);
      const promoCode = p.promoCodeSnapshot ?? p.promo_code_snapshot ?? null;
      const resolvedCategory = p.daily_pass_id || p.dailyPassId ? 'daily_passes' : promoCode ? 'promotions' : 'plans';
      return {
        id: p.payment_id ?? p.paymentId ?? p.id,
        receipt_no: p.receipt_no ?? p.receiptNo ?? null,
        category: resolvedCategory,
        member_name: memberName,
        plan_name_snapshot: p.itemNameSnapshot ?? p.item_name_snapshot ?? null,
        base_price_snapshot: base,
        promo_code_snapshot: promoCode,
        discount_amount_snapshot: discount,
        final_amount_snapshot: final,
        historical_data_available: base !== null && discount !== null && final !== null,
        currency: p.currency || 'MMK',
        paid_at: p.paid_at ?? p.paidAt ?? p.created_at ?? p.createdAt ?? null,
      };
    });

    if (category && category !== 'all') {
      changeLogs = changeLogs.filter((l) => l.category === category);
      salesSnapshots = salesSnapshots.filter((s) => category === 'promotions' ? Boolean(s.promo_code_snapshot) : s.category === category);
    }
    if (fromDate || toDate) {
      changeLogs = changeLogs.filter((l) => matchesDateRange(l.at, fromDate, toDate));
      salesSnapshots = salesSnapshots.filter((s) => matchesDateRange(s.paid_at, fromDate, toDate));
    }
    if (search) {
      changeLogs = changeLogs.filter((l) => [l.itemCodeOrId, l.itemName, l.action, l.detail].some((v) => String(v || '').toLowerCase().includes(search)));
      salesSnapshots = salesSnapshots.filter((s) => [s.receipt_no, s.member_name, s.plan_name_snapshot, s.promo_code_snapshot].some((v) => String(v || '').toLowerCase().includes(search)));
    }

    const currencyTotals = new Map();
    let promoRedemptions = 0;
    let missingHistoricalDataCount = 0;
    for (const row of salesSnapshots) {
      if (!row.historical_data_available) {
        missingHistoricalDataCount += 1;
        continue;
      }
      const currency = row.currency || 'MMK';
      const totals = currencyTotals.get(currency) || { grossAmount: 0n, totalDiscount: 0n, netRevenue: 0n };
      totals.grossAmount += decimalToCents(row.base_price_snapshot);
      totals.totalDiscount += decimalToCents(row.discount_amount_snapshot);
      totals.netRevenue += decimalToCents(row.final_amount_snapshot);
      currencyTotals.set(currency, totals);
      if (row.promo_code_snapshot) promoRedemptions += 1;
    }
    const currencySummaries = Object.fromEntries([...currencyTotals.entries()].map(([currency, totals]) => [currency, {
      grossAmount: centsToDecimal(totals.grossAmount),
      totalDiscount: centsToDecimal(totals.totalDiscount),
      netRevenue: centsToDecimal(totals.netRevenue),
    }]));
    const onlyCurrency = currencyTotals.size === 1 ? [...currencyTotals.values()][0] : null;
    return {
      summary: {
        changeCount: changeLogs.length,
        transactionCount: salesSnapshots.length,
        historicalTransactionCount: salesSnapshots.length - missingHistoricalDataCount,
        missingHistoricalDataCount,
        promoRedemptions,
        grossAmount: onlyCurrency ? centsToDecimal(onlyCurrency.grossAmount) : null,
        totalDiscount: onlyCurrency ? centsToDecimal(onlyCurrency.totalDiscount) : null,
        netRevenue: onlyCurrency ? centsToDecimal(onlyCurrency.netRevenue) : null,
        currencySummaries,
      },
      // Detail paging is deliberately applied after all supported filters and
      // after the financial summary has been calculated.
      changeLogs: changeLogs.slice(0, limit),
      salesSnapshots: salesSnapshots.slice(0, limit),
      historyScope: {
        sourceRowLimit: HISTORY_SOURCE_LIMIT,
        truncated: plans.length === HISTORY_SOURCE_LIMIT || passes.length === HISTORY_SOURCE_LIMIT || promos.length === HISTORY_SOURCE_LIMIT,
      },
    };
  },
};

module.exports = historyAnalyticsService;
