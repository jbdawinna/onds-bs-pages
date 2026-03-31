// Black-Scholes-Merton Option Pricing Engine for ONDS Warrant Valuation

/** Cumulative standard normal distribution (Abramowitz & Stegun approximation) */
function cdf(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x) / Math.sqrt(2);
  const t = 1.0 / (1.0 + p * x);
  const y = 1.0 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return 0.5 * (1.0 + sign * y);
}

/** Standard normal PDF */
function pdf(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

export interface BSInputs {
  S: number;   // Stock price
  K: number;   // Strike price
  T: number;   // Time to expiry (years)
  r: number;   // Risk-free rate (decimal)
  sigma: number; // Volatility (decimal)
  q: number;   // Dividend yield (decimal, 0 for ONDS)
}

export interface BSResult {
  price: number;
  d1: number;
  d2: number;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  rho: number;
}

/** Compute Black-Scholes call price and Greeks */
export function blackScholes(inputs: BSInputs): BSResult {
  const { S, K, T, r, sigma, q } = inputs;

  if (T <= 0 || sigma <= 0 || S <= 0) {
    return { price: Math.max(S - K, 0), d1: 0, d2: 0, delta: S > K ? 1 : 0, gamma: 0, theta: 0, vega: 0, rho: 0 };
  }

  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(S / K) + (r - q + 0.5 * sigma * sigma) * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;

  const Nd1 = cdf(d1);
  const Nd2 = cdf(d2);
  const nd1 = pdf(d1);

  const eqT = Math.exp(-q * T);
  const erT = Math.exp(-r * T);

  // Call price
  const price = S * eqT * Nd1 - K * erT * Nd2;

  // Delta
  const delta = eqT * Nd1;

  // Gamma
  const gamma = eqT * nd1 / (S * sigma * sqrtT);

  // Theta (per year, divide by 365 for daily)
  const theta = -(S * eqT * nd1 * sigma / (2 * sqrtT))
    - r * K * erT * Nd2
    + q * S * eqT * Nd1;

  // Vega (per 1% = 0.01 change in vol)
  const vega = S * eqT * sqrtT * nd1 * 0.01;

  // Rho (per 1% = 0.01 change in rate)
  const rho = K * T * erT * Nd2 * 0.01;

  return { price, d1, d2, delta, gamma, theta, vega, rho };
}

// Warrant Tranches
export interface WarrantTranche {
  id: string;
  name: string;
  source: string;
  type: string;
  strikePrice: number;
  quantity: number;
  issuanceDate: string;
  expiryDate: string;
  classification: "liability" | "equity";
  exercisable: boolean;
  notes: string;
}

export const WARRANT_TRANCHES: WarrantTranche[] = [
  {
    id: "A",
    name: "Legacy / Pre-2025",
    source: "Various earlier offerings (2023-2024)",
    type: "Common stock warrants",
    strikePrice: 0.89,
    quantity: 3875692,
    issuanceDate: "2023-2024",
    expiryDate: "Per original terms",
    classification: "equity",
    exercisable: true,
    notes: "6,324,308 already exercised as of Aug 15, 2025. Remaining: 3,875,692. Likely equity-classified."
  },
  {
    id: "B",
    name: "Jun 2025 Pre-Funded",
    source: "June 2025 offering (424B5)",
    type: "Pre-funded warrants",
    strikePrice: 0.0001,
    quantity: 0,
    issuanceDate: "Jun 2025",
    expiryDate: "N/A (exercised)",
    classification: "equity",
    exercisable: false,
    notes: "Fully exercised. ~$0.0001 strike. Not relevant to liability calculation."
  },
  {
    id: "C",
    name: "Oct 2025 Common",
    source: "October 2025 offering (424B5)",
    type: "Common stock warrants",
    strikePrice: 20.00,
    quantity: 73920000,
    issuanceDate: "2025-10-07",
    expiryDate: "2032-10-07",
    classification: "liability",
    exercisable: false,
    notes: "Required stockholder approval for authorized share increase. $20 strike. 7-year term. LIABILITY-CLASSIFIED."
  },
  {
    id: "D",
    name: "Oct 2025 Pre-Funded",
    source: "October 2025 offering",
    type: "Pre-funded warrants",
    strikePrice: 0.0001,
    quantity: 0,
    issuanceDate: "Oct 2025",
    expiryDate: "N/A",
    classification: "equity",
    exercisable: true,
    notes: "Pre-funded at ~$0.0001 strike. Equity-classified."
  },
  {
    id: "E",
    name: "Jan 2026 Common",
    source: "January 2026 offering (424B5)",
    type: "Common stock warrants",
    strikePrice: 28.00,
    quantity: 121580548,
    issuanceDate: "2026-01-12",
    expiryDate: "2033-01-12",
    classification: "liability",
    exercisable: true,
    notes: "121,580,548 warrants at $28 strike. 7-year term. Part of $1B offering. LIABILITY-CLASSIFIED."
  },
  {
    id: "F",
    name: "Jan 2026 Pre-Funded",
    source: "January 2026 offering",
    type: "Pre-funded warrants",
    strikePrice: 0.0001,
    quantity: 0,
    issuanceDate: "Jan 2026",
    expiryDate: "N/A (exercised)",
    classification: "equity",
    exercisable: false,
    notes: "41,790,274 pre-funded warrants — fully exercised per earnings call."
  },
];

export const LIABILITY_TRANCHES = WARRANT_TRANCHES.filter(t => t.classification === "liability");
export const TOTAL_LIABILITY_WARRANTS = LIABILITY_TRANCHES.reduce((sum, t) => sum + t.quantity, 0);

// ─── Key Historical Data (sourced from SEC filings) ───────────────────

/** ONDS stock prices on key measurement dates */
export const HISTORICAL_PRICES = {
  /** Oct 7, 2025 — Tranche C issuance close (Yahoo Finance) */
  TRANCHE_C_ISSUANCE: 11.00,
  /** Dec 31, 2025 — Q4 2025 end (StatMuse / Yahoo) */
  Q4_2025_END: 9.76,
  /** Jan 12, 2026 — Tranche E issuance close (Seeking Alpha) */
  TRANCHE_E_ISSUANCE: 13.19,
  /** Mar 27, 2026 — latest close */
  CURRENT: 8.80,
} as const;

/**
 * Q4 2025 warrant liability from 8-K balance sheet (Mar 23, 2026).
 * $489,434K = $489.434M. This is ONLY Tranche C — Tranche E was not
 * issued until Jan 12, 2026 and is not on the 12/31/25 balance sheet.
 *
 * Source: Ondas Inc. 8-K filed Mar 23, 2026, Consolidated Balance Sheet.
 * The $82.2M non-cash charge represents the change in fair value of
 * Tranche C warrants from Oct 7, 2025 issuance through Dec 31, 2025.
 */
export const Q4_WARRANT_LIABILITY = 489_434_000;  // Tranche C only at 12/31/25

/**
 * Compute the Q1 2026 P&L impact from warrant liability changes.
 *
 * Key accounting principle: Only changes in fair value AFTER recognition
 * hit the income statement. Initial recognition is a balance sheet entry.
 *
 * - Tranche C baseline: 12/31/2025 fair value ($489.4M from 8-K)
 * - Tranche E baseline: 1/12/2026 issuance-date fair value (computed via BS)
 *
 * A liability DECREASE = GAIN (credit to P&L)
 * A liability INCREASE = LOSS (charge to P&L)
 */
export interface Q1PLResult {
  /** Tranche C liability at 12/31/2025 (from 8-K) */
  trancheC_baseline: number;
  /** Tranche C liability at 3/31/2026 (BS model) */
  trancheC_current: number;
  /** Tranche C P&L: negative = gain, positive = loss */
  trancheC_pnl: number;
  /** Tranche E liability at issuance 1/12/2026 (BS model) */
  trancheE_baseline: number;
  /** Tranche E liability at 3/31/2026 (BS model) */
  trancheE_current: number;
  /** Tranche E P&L: negative = gain, positive = loss */
  trancheE_pnl: number;
  /** Net Q1 P&L: negative = net gain, positive = net loss */
  netPnl: number;
  /** Total liability at 3/31/2026 */
  totalLiability: number;
}

export function computeQ1PL(
  currentPrice: number,
  sigma: number,
  r: number,
  measurementDate: string = "2026-03-31",
): Q1PLResult {
  const trancheC = WARRANT_TRANCHES.find(t => t.id === "C")!;
  const trancheE = WARRANT_TRANCHES.find(t => t.id === "E")!;

  // Tranche C: baseline is the reported 12/31/25 liability from 8-K
  const trancheC_baseline = Q4_WARRANT_LIABILITY;
  const TC_current = timeToExpiry(trancheC.expiryDate, measurementDate);
  const bsC_current = blackScholes({ S: currentPrice, K: trancheC.strikePrice, T: TC_current, r, sigma, q: 0 });
  const trancheC_current = bsC_current.price * trancheC.quantity;
  const trancheC_pnl = trancheC_current - trancheC_baseline;

  // Tranche E: baseline is issuance-date fair value (S=$13.19, 1/12/2026)
  const TE_issuance = timeToExpiry(trancheE.expiryDate, "2026-01-12");
  const bsE_issuance = blackScholes({
    S: HISTORICAL_PRICES.TRANCHE_E_ISSUANCE,
    K: trancheE.strikePrice,
    T: TE_issuance,
    r,
    sigma,
    q: 0,
  });
  const trancheE_baseline = bsE_issuance.price * trancheE.quantity;

  const TE_current = timeToExpiry(trancheE.expiryDate, measurementDate);
  const bsE_current = blackScholes({ S: currentPrice, K: trancheE.strikePrice, T: TE_current, r, sigma, q: 0 });
  const trancheE_current = bsE_current.price * trancheE.quantity;
  const trancheE_pnl = trancheE_current - trancheE_baseline;

  const netPnl = trancheC_pnl + trancheE_pnl;
  const totalLiability = trancheC_current + trancheE_current;

  return {
    trancheC_baseline,
    trancheC_current,
    trancheC_pnl,
    trancheE_baseline,
    trancheE_current,
    trancheE_pnl,
    netPnl,
    totalLiability,
  };
}

/**
 * Compute the combined Q1 2026 opening basis for both liability tranches.
 * = Tranche C at 12/31/25 ($489.4M from 8-K)
 * + Tranche E issuance-date fair value (BS model at S=$13.19, 1/12/2026)
 */
export function computeQ1OpeningBasis(sigma: number, r: number): number {
  const trancheE = WARRANT_TRANCHES.find(t => t.id === "E")!;
  const TE_issuance = timeToExpiry(trancheE.expiryDate, "2026-01-12");
  const bsE_issuance = blackScholes({
    S: HISTORICAL_PRICES.TRANCHE_E_ISSUANCE,
    K: trancheE.strikePrice,
    T: TE_issuance,
    r,
    sigma,
    q: 0,
  });
  return Q4_WARRANT_LIABILITY + bsE_issuance.price * trancheE.quantity;
}

/** Compute time to expiry in years from a measurement date */
export function timeToExpiry(expiryDate: string, measurementDate: string): number {
  const expiry = new Date(expiryDate);
  const measurement = new Date(measurementDate);
  const diffMs = expiry.getTime() - measurement.getTime();
  return diffMs / (365.25 * 24 * 60 * 60 * 1000);
}

/** Compute historical volatility from daily closing prices */
export function computeHistoricalVolatility(prices: number[], window?: number): number {
  const data = window ? prices.slice(-window) : prices;
  if (data.length < 2) return 0;

  const logReturns: number[] = [];
  for (let i = 1; i < data.length; i++) {
    if (data[i] > 0 && data[i - 1] > 0) {
      logReturns.push(Math.log(data[i] / data[i - 1]));
    }
  }

  if (logReturns.length < 2) return 0;

  const mean = logReturns.reduce((a, b) => a + b, 0) / logReturns.length;
  const variance = logReturns.reduce((sum, r) => sum + (r - mean) ** 2, 0) / (logReturns.length - 1);
  return Math.sqrt(variance * 252); // Annualized
}

/** Run full scenario matrix */
export interface ScenarioResult {
  stockPrice: number;
  volatility: number;
  trancheCPrice: number;
  trancheEPrice: number;
  trancheCLiability: number;
  trancheELiability: number;
  totalLiability: number;
  changeFromQ4: number;
  pctChange: number;
}

export function runScenarioMatrix(
  stockPrices: number[],
  volatilities: number[],
  riskFreeRate: number,
  measurementDate: string,
  q4Liability: number = Q4_WARRANT_LIABILITY,
): ScenarioResult[] {
  const results: ScenarioResult[] = [];
  const trancheC = WARRANT_TRANCHES.find(t => t.id === "C")!;
  const trancheE = WARRANT_TRANCHES.find(t => t.id === "E")!;
  const TC = timeToExpiry(trancheC.expiryDate, measurementDate);
  const TE = timeToExpiry(trancheE.expiryDate, measurementDate);

  for (const S of stockPrices) {
    for (const vol of volatilities) {
      const bsC = blackScholes({ S, K: trancheC.strikePrice, T: TC, r: riskFreeRate, sigma: vol, q: 0 });
      const bsE = blackScholes({ S, K: trancheE.strikePrice, T: TE, r: riskFreeRate, sigma: vol, q: 0 });

      const trancheCLiability = bsC.price * trancheC.quantity;
      const trancheELiability = bsE.price * trancheE.quantity;
      const totalLiability = trancheCLiability + trancheELiability;
      const changeFromQ4 = totalLiability - q4Liability;

      results.push({
        stockPrice: S,
        volatility: vol,
        trancheCPrice: bsC.price,
        trancheEPrice: bsE.price,
        trancheCLiability,
        trancheELiability,
        totalLiability,
        changeFromQ4,
        pctChange: (changeFromQ4 / q4Liability) * 100,
      });
    }
  }

  return results;
}

/** Run Monte Carlo simulation for stock price */
export interface MonteCarloResult {
  percentiles: Record<string, number>;
  paths: number[][];
  liabilityDistribution: number[];
  probabilityIncrease: number;
  expectedLiability: number;
}

export function runMonteCarlo(
  S0: number,
  mu: number,
  sigma: number,
  T: number,
  numPaths: number,
  numSteps: number,
  riskFreeRate: number,
  measurementDate: string,
  comparisonBaseline?: number,
): MonteCarloResult {
  const dt = T / numSteps;
  const sqrtDt = Math.sqrt(dt);
  const paths: number[][] = [];
  const finalPrices: number[] = [];

  for (let p = 0; p < numPaths; p++) {
    const path = [S0];
    let S = S0;
    for (let s = 0; s < numSteps; s++) {
      const z = gaussianRandom();
      S = S * Math.exp((mu - 0.5 * sigma * sigma) * dt + sigma * sqrtDt * z);
      path.push(S);
    }
    paths.push(path);
    finalPrices.push(S);
  }

  finalPrices.sort((a, b) => a - b);
  const percentiles: Record<string, number> = {
    "5th": finalPrices[Math.floor(0.05 * numPaths)],
    "25th": finalPrices[Math.floor(0.25 * numPaths)],
    "50th": finalPrices[Math.floor(0.5 * numPaths)],
    "75th": finalPrices[Math.floor(0.75 * numPaths)],
    "95th": finalPrices[Math.floor(0.95 * numPaths)],
  };

  // Compute liability for each final price
  const trancheC = WARRANT_TRANCHES.find(t => t.id === "C")!;
  const trancheE = WARRANT_TRANCHES.find(t => t.id === "E")!;
  const TC = timeToExpiry(trancheC.expiryDate, measurementDate);
  const TE = timeToExpiry(trancheE.expiryDate, measurementDate);

  const liabilityDistribution = finalPrices.map(price => {
    const bsC = blackScholes({ S: price, K: trancheC.strikePrice, T: TC, r: riskFreeRate, sigma, q: 0 });
    const bsE = blackScholes({ S: price, K: trancheE.strikePrice, T: TE, r: riskFreeRate, sigma, q: 0 });
    return bsC.price * trancheC.quantity + bsE.price * trancheE.quantity;
  });

  const baseline = comparisonBaseline ?? Q4_WARRANT_LIABILITY;
  const probabilityIncrease = liabilityDistribution.filter(l => l > baseline).length / numPaths;
  const expectedLiability = liabilityDistribution.reduce((a, b) => a + b, 0) / numPaths;

  return { percentiles, paths: paths.slice(0, 50), liabilityDistribution, probabilityIncrease, expectedLiability };
}

function gaussianRandom(): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

/** Format numbers as currency */
export function formatCurrency(val: number, compact = false): string {
  if (compact) {
    if (Math.abs(val) >= 1e9) return `$${(val / 1e9).toFixed(1)}B`;
    if (Math.abs(val) >= 1e6) return `$${(val / 1e6).toFixed(1)}M`;
    if (Math.abs(val) >= 1e3) return `$${(val / 1e3).toFixed(1)}K`;
  }
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(val);
}

export function formatPercent(val: number, decimals = 1): string {
  return `${val >= 0 ? '+' : ''}${val.toFixed(decimals)}%`;
}

export function formatNumber(val: number, decimals = 2): string {
  return new Intl.NumberFormat('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(val);
}

export function formatLargeNumber(val: number): string {
  if (Math.abs(val) >= 1e9) return `${(val / 1e9).toFixed(2)}B`;
  if (Math.abs(val) >= 1e6) return `${(val / 1e6).toFixed(2)}M`;
  if (Math.abs(val) >= 1e3) return `${(val / 1e3).toFixed(1)}K`;
  return val.toFixed(0);
}
