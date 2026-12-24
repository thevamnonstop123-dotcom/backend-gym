'use strict';

// The existing API exposes numbers. Reject values it cannot represent instead of rounding IDs or cents.
function safeId(value) {
  const text = String(value);
  if (!/^\d+$/.test(text)) throw new RangeError('Invalid identifier.');
  const number = Number(text);
  if (!Number.isSafeInteger(number)) throw new RangeError('Identifier exceeds the numeric API range.');
  return number;
}

function toCents(value) {
  const text = String(value ?? '0');
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) throw new RangeError('Invalid monetary value.');
  const cents = BigInt(match[2]) * 100n + BigInt((match[3] || '').padEnd(2, '0'));
  return match[1] ? -cents : cents;
}

function fromCents(cents) {
  if (cents > BigInt(Number.MAX_SAFE_INTEGER) || cents < -BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError('Amount exceeds the numeric API range.');
  }
  const number = Number(cents) / 100;
  if (toCents(number.toFixed(2)) !== cents) throw new RangeError('Amount cannot be represented by the numeric API.');
  return number;
}

module.exports = { safeId, toCents, fromCents };
