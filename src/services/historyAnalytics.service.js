'use strict';

const db = require('../models');

const {
  MembershipPlan,
  DailyPass,
  Promotion,
  Subscription,
  Payment,
  Member,
  Guest,
} = db;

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
        .map(
          (k) =>
            `${k}: ${JSON.stringify(entry.previous[k] ?? null)} → ${JSON.stringify(
              entry.current[k]
            )}`
        )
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

const historyAnalyticsService = {
  async getOverview(filters = {}) {
    const category = String(filters.category || 'all').trim().toLowerCase();
    const search = String(filters.search || '').trim().toLowerCase();
    const fromDate = toDateOnly(filters.fromDate || filters.from_date);
    const toDate = toDateOnly(filters.toDate || filters.to_date);

    const [plans, passes, promos, payments] = await Promise.all([
      MembershipPlan ? MembershipPlan.findAll() : [],
      DailyPass ? DailyPass.findAll() : [],
      Promotion ? Promotion.findAll() : [],
      Payment
        ? Payment.findAll({
            include: [
              { model: Member, as: 'member', attributes: ['member_id', 'full_name'] },
              { model: Guest, as: 'guest', attributes: ['guest_id', 'full_name'] },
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
      return {
        itemCodeOrId: `PLAN-${id}`,
        itemName: p.name,
        effectiveRange: `${effFrom} → ${effTo}`,
      };
    });

    const passLogs = extractLogsFromRows(passes, 'daily_passes', (d) => {
      const id = d.daily_pass_id ?? d.dailyPassId ?? d.id;
      const effFrom = d.effective_from ?? d.effectiveFrom ?? '—';
      const effTo = d.effective_to ?? d.effectiveTo ?? 'Open';
      return {
        itemCodeOrId: `PASS-${id}`,
        itemName: d.tier,
        effectiveRange: `${effFrom} → ${effTo}`,
      };
    });

    const promoLogs = extractLogsFromRows(promos, 'promotions', (pr) => {
      const id = pr.promotion_id ?? pr.promotionId ?? pr.id;
      const startDate = pr.start_date ?? pr.startDate ?? '—';
      const endDate = pr.end_date ?? pr.endDate ?? '—';
      return {
        itemCodeOrId: pr.code || `PROMO-${id}`,
        itemName: pr.title,
        effectiveRange: `${startDate} → ${endDate}`,
      };
    });

    let changeLogs = [...planLogs, ...passLogs, ...promoLogs].sort((a, b) =>
      String(b.at || '').localeCompare(String(a.at || ''))
    );

    let salesSnapshots = payments.map((pay) => {
      const p = typeof pay.get === 'function' ? pay.get({ plain: true }) : pay;
      const sub = p.subscription || {};

      const memberName =
        p.member?.full_name ||
        (p.guest?.full_name
          ? `Guest - ${p.guest.full_name}`
          : p.member_id
          ? `Member #${p.member_id}`
          : 'Walk-in');

      const resolvedCategory = p.daily_pass_id
        ? 'daily_passes'
        : p.promo_code_snapshot || sub.promo_code_snapshot
        ? 'promotions'
        : 'plans';

      return {
        id: p.payment_id ?? p.id,
        receipt_no: p.receipt_no || null,
        category: resolvedCategory,
        member_name: memberName,
        plan_name_snapshot:
          p.item_name_snapshot || sub.plan_name_snapshot || p.dailyPass?.tier || '—',
        base_price_snapshot: Number(
          p.base_amount_snapshot ?? sub.base_price_snapshot ?? p.amount ?? 0
        ),
        promo_code_snapshot:
          p.promo_code_snapshot ?? sub.promo_code_snapshot ?? null,
        discount_amount_snapshot: Number(
          p.discount_amount_snapshot ?? sub.discount_amount_snapshot ?? 0
        ),
        final_amount_snapshot: Number(
          p.paid_amount_snapshot ?? sub.final_amount_snapshot ?? p.amount ?? 0
        ),
        currency: p.currency || 'MMK',
        paid_at: p.paid_at || p.created_at || null,
      };
    });

    if (category && category !== 'all') {
      changeLogs = changeLogs.filter((l) => l.category === category);
      salesSnapshots = salesSnapshots.filter((s) => {
        if (category === 'promotions') return Boolean(s.promo_code_snapshot);
        return s.category === category;
      });
    }

    if (fromDate || toDate) {
      changeLogs = changeLogs.filter((l) => matchesDateRange(l.at, fromDate, toDate));
      salesSnapshots = salesSnapshots.filter((s) =>
        matchesDateRange(s.paid_at, fromDate, toDate)
      );
    }

    if (search) {
      changeLogs = changeLogs.filter(
        (l) =>
          String(l.itemCodeOrId || '').toLowerCase().includes(search) ||
          String(l.itemName || '').toLowerCase().includes(search) ||
          String(l.action || '').toLowerCase().includes(search) ||
          String(l.detail || '').toLowerCase().includes(search)
      );

      salesSnapshots = salesSnapshots.filter(
        (s) =>
          String(s.receipt_no || '').toLowerCase().includes(search) ||
          String(s.member_name || '').toLowerCase().includes(search) ||
          String(s.plan_name_snapshot || '').toLowerCase().includes(search) ||
          String(s.promo_code_snapshot || '').toLowerCase().includes(search)
      );
    }

    let grossAmount = 0;
    let totalDiscount = 0;
    let netRevenue = 0;
    let promoRedemptions = 0;

    for (const row of salesSnapshots) {
      grossAmount += Number(row.base_price_snapshot || 0);
      totalDiscount += Number(row.discount_amount_snapshot || 0);
      netRevenue += Number(row.final_amount_snapshot || 0);
      if (row.promo_code_snapshot) promoRedemptions += 1;
    }

    return {
      summary: {
        changeCount: changeLogs.length,
        transactionCount: salesSnapshots.length,
        promoRedemptions,
        grossAmount,
        totalDiscount,
        netRevenue,
      },
      changeLogs,
      salesSnapshots,
    };
  },
};

module.exports = historyAnalyticsService;