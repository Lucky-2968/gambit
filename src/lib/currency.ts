import { CurrencyCode } from '../types';

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  locale: string;
  label: string;
  step: number;
  quickDeposit: number;
  defaultStake: number;
  maxDefaultCap: number;
}

export const CURRENCY_META_MAP: Record<CurrencyCode, CurrencyMeta> = {
  INR: {
    code: 'INR',
    symbol: '₹',
    locale: 'en-IN',
    label: 'INR (₹) — India',
    step: 50,
    quickDeposit: 500,
    defaultStake: 100,
    maxDefaultCap: 500,
  },
  USD: {
    code: 'USD',
    symbol: '$',
    locale: 'en-US',
    label: 'USD ($) — United States',
    step: 5,
    quickDeposit: 25,
    defaultStake: 10,
    maxDefaultCap: 100,
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    locale: 'de-DE',
    label: 'EUR (€) — Eurozone',
    step: 5,
    quickDeposit: 25,
    defaultStake: 10,
    maxDefaultCap: 100,
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    locale: 'en-GB',
    label: 'GBP (£) — United Kingdom',
    step: 5,
    quickDeposit: 20,
    defaultStake: 10,
    maxDefaultCap: 100,
  },
  JPY: {
    code: 'JPY',
    symbol: '¥',
    locale: 'ja-JP',
    label: 'JPY (¥) — Japan',
    step: 500,
    quickDeposit: 2000,
    defaultStake: 1000,
    maxDefaultCap: 10000,
  },
};

export const CURRENCY_OPTIONS: CurrencyMeta[] = Object.values(CURRENCY_META_MAP);

export function normalizeCurrencyCode(raw?: string | null): CurrencyCode {
  const upper = (raw || '').trim().toUpperCase();
  if (upper === 'INR' || upper === 'USD' || upper === 'EUR' || upper === 'GBP' || upper === 'JPY') {
    return upper;
  }
  return detectDefaultCurrencyCode();
}

export function detectDefaultCurrencyCode(): CurrencyCode {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const lang = (typeof navigator !== 'undefined' ? navigator.language : '') || '';
    const upperLang = lang.toUpperCase();

    if (tz.includes('Kolkata') || tz.includes('Calcutta') || upperLang.endsWith('-IN') || upperLang === 'HI') {
      return 'INR';
    }
    if (tz === 'Europe/London' || upperLang === 'EN-GB') {
      return 'GBP';
    }
    if (tz === 'Asia/Tokyo' || upperLang.startsWith('JA')) {
      return 'JPY';
    }
    if (
      tz.startsWith('Europe/') ||
      upperLang.startsWith('DE') ||
      upperLang.startsWith('FR') ||
      upperLang.startsWith('ES-ES') ||
      upperLang.startsWith('IT') ||
      upperLang.startsWith('NL')
    ) {
      return 'EUR';
    }
    if (tz.startsWith('America/') || upperLang === 'EN-US' || upperLang.endsWith('-US')) {
      return 'USD';
    }
  } catch {
    // Fallback below if Intl/navigator unavailable
  }
  return 'USD';
}

export function getCurrencyMeta(code?: CurrencyCode | string | null): CurrencyMeta {
  if (code && code in CURRENCY_META_MAP) {
    return CURRENCY_META_MAP[code as CurrencyCode];
  }
  return CURRENCY_META_MAP[detectDefaultCurrencyCode()];
}

export function formatCurrency(
  amount: number,
  currencyCode?: CurrencyCode | string | null,
  options?: { signed?: boolean }
): string {
  const meta = getCurrencyMeta(currencyCode);
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  const absFormatted = Math.abs(rounded).toLocaleString(meta.locale);
  if (options?.signed) {
    if (rounded > 0) return `+${meta.symbol}${absFormatted}`;
    if (rounded < 0) return `-${meta.symbol}${absFormatted}`;
  } else if (rounded < 0) {
    return `-${meta.symbol}${absFormatted}`;
  }
  return `${meta.symbol}${absFormatted}`;
}
