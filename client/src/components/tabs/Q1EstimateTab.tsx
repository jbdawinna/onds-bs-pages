import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";
import {
  runScenarioMatrix,
  runMonteCarlo,
  computeQ1PL,
  computeQ1OpeningBasis,
  formatCurrency,
  formatPercent,
  HISTORICAL_PRICES,
  type ScenarioResult,
} from "@/lib/blackScholes";

interface Props {
  stockPrice: number;
  volatilities: { vol30: number; vol60: number; vol90: number; vol180: number; vol252: number };
}

export default function Q1EstimateTab({ stockPrice, volatilities }: Props) {
  const measurementDate = "2026-03-31";
  const sigma = volatilities.vol90 || 1.2;
  const r = 0.042;

  const q1OpeningBasis = useMemo(
    () => computeQ1OpeningBasis(sigma, r),
    [sigma, r]
  );

  const stockPrices = [3, 6, 9, 12, 15];
  const vols = [0.8, 1.2, 1.6, 2.0];

  const scenarios = useMemo(
    () => runScenarioMatrix(stockPrices, vols, r, measurementDate, q1OpeningBasis),
    [r, q1OpeningBasis]
  );

  // Base case P&L using proper per-tranche baselines
  const basePL = useMemo(
    () => computeQ1PL(9, 1.2, r, measurementDate),
    [r]
  );

  // Current P&L
  const currentPL = useMemo(
    () => computeQ1PL(stockPrice, sigma, r, measurementDate),
    [stockPrice, sigma, r]
  );

  // Compute P&L for each scenario row at base vol
  const scenarioPLs = useMemo(
    () => stockPrices.map(p => computeQ1PL(p, 1.2, r, measurementDate)),
    [r]
  );

  // Group by stock price for the chart
  const scenariosByPrice: Record<number, ScenarioResult[]> = {};
  scenarios.forEach((s) => {
    if (!scenariosByPrice[s.stockPrice]) scenariosByPrice[s.stockPrice] = [];
    scenariosByPrice[s.stockPrice].push(s);
  });

  // Monte Carlo
  const mc = useMemo(() => {
    return runMonteCarlo(stockPrice, r, sigma, 4 / 365, 5000, 10, r, measurementDate, q1OpeningBasis);
  }, [stockPrice, sigma, r, q1OpeningBasis]);

  // Histogram bins for MC
  const histBins = useMemo(() => {
    if (!mc.liabilityDistribution.length) return [];
    const min = Math.min(...mc.liabilityDistribution);
    const max = Math.max(...mc.liabilityDistribution);
    const numBins = 30;
    const binWidth = (max - min) / numBins;
    const bins: { range: string; count: number; midpoint: number }[] = [];

    for (let i = 0; i < numBins; i++) {
      const lo = min + i * binWidth;
      const hi = lo + binWidth;
      const count = mc.liabilityDistribution.filter((v) => v >= lo && v < hi).length;
      bins.push({
        range: `$${(lo / 1e6).toFixed(0)}M`,
        count,
        midpoint: (lo + hi) / 2,
      });
    }
    return bins;
  }, [mc]);

  // Scenario labels
  const scenarioLabels: Record<number, string> = {
    3: "Deep Bear",
    6: "Bear",
    9: "Base",
    12: "Mod Bull",
    15: "Bull",
  };

  const volLabels: Record<number, string> = {
    0.8: "Low",
    1.2: "Base",
    1.6: "High",
    2.0: "Extreme",
  };

  return (
    <div className="space-y-4">
      {/* Summary Cards — using correct P&L */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <Card className="bg-card border-border">
          <CardContent className="p-3">
            <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Base Case Liability</p>
            <p className="text-lg font-bold font-mono tabular-nums">
              {formatCurrency(basePL.totalLiability, true)}
            </p>
            <p className="text-[10px] text-muted-foreground">$9 stock, 120% vol at 3/31/26</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-3">
            <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Net Q1 P&L (Base)</p>
            <p className={`text-lg font-bold font-mono tabular-nums ${
              basePL.netPnl <= 0 ? "text-emerald-500" : "text-destructive"
            }`}>
              {basePL.netPnl <= 0 ? "Gain" : "Loss"} {formatCurrency(Math.abs(basePL.netPnl), true)}
            </p>
            <p className="text-[10px] text-muted-foreground">Non-cash, per-tranche baselines</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-3">
            <p className="text-[11px] text-muted-foreground uppercase tracking-wider">MC Expected</p>
            <p className="text-lg font-bold font-mono tabular-nums">
              {formatCurrency(mc.expectedLiability, true)}
            </p>
            <p className="text-[10px] text-muted-foreground">5,000 paths</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-3">
            <p className="text-[11px] text-muted-foreground uppercase tracking-wider">P(Increase)</p>
            <p className={`text-lg font-bold font-mono tabular-nums ${
              mc.probabilityIncrease < 0.5 ? "text-emerald-500" : "text-destructive"
            }`}>
              {(mc.probabilityIncrease * 100).toFixed(1)}%
            </p>
            <p className="text-[10px] text-muted-foreground">vs Q1 opening basis ({formatCurrency(q1OpeningBasis, true)})</p>
          </CardContent>
        </Card>
      </div>

      {/* Q1 P&L Breakdown — Issuance-Date Baseline Table */}
      <Card className="bg-card border-border border-2 border-primary/30">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">
            Q1 2026 P&L Breakdown by Tranche
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Each tranche's P&L is measured from its proper baseline. Initial recognition of warrant liability is a balance sheet entry
            (cash / warrant liability) — only subsequent fair value changes hit P&L. Liability decrease = gain.
          </p>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr>
                  <th className="text-left p-2 text-muted-foreground font-medium">Tranche</th>
                  <th className="text-right p-2 text-muted-foreground font-medium">Baseline Date</th>
                  <th className="text-right p-2 text-muted-foreground font-medium">Stock @ Baseline</th>
                  <th className="text-right p-2 text-muted-foreground font-medium">Baseline FV</th>
                  <th className="text-right p-2 text-muted-foreground font-medium">Current FV (3/31)</th>
                  <th className="text-right p-2 text-muted-foreground font-medium">P&L Impact</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-border/50">
                  <td className="p-2 font-medium">C — Oct $20</td>
                  <td className="p-2 text-right font-mono">12/31/2025</td>
                  <td className="p-2 text-right font-mono">${HISTORICAL_PRICES.Q4_2025_END.toFixed(2)}</td>
                  <td className="p-2 text-right font-mono">{formatCurrency(currentPL.trancheC_baseline, true)}</td>
                  <td className="p-2 text-right font-mono">{formatCurrency(currentPL.trancheC_current, true)}</td>
                  <td className={`p-2 text-right font-mono font-semibold ${currentPL.trancheC_pnl <= 0 ? "text-emerald-500" : "text-destructive"}`}>
                    {currentPL.trancheC_pnl <= 0 ? "Gain" : "Loss"} {formatCurrency(Math.abs(currentPL.trancheC_pnl), true)}
                  </td>
                </tr>
                <tr className="border-t border-border/50">
                  <td className="p-2 font-medium">E — Jan $28</td>
                  <td className="p-2 text-right font-mono">01/12/2026</td>
                  <td className="p-2 text-right font-mono">${HISTORICAL_PRICES.TRANCHE_E_ISSUANCE.toFixed(2)}</td>
                  <td className="p-2 text-right font-mono">{formatCurrency(currentPL.trancheE_baseline, true)}</td>
                  <td className="p-2 text-right font-mono">{formatCurrency(currentPL.trancheE_current, true)}</td>
                  <td className={`p-2 text-right font-mono font-semibold ${currentPL.trancheE_pnl <= 0 ? "text-emerald-500" : "text-destructive"}`}>
                    {currentPL.trancheE_pnl <= 0 ? "Gain" : "Loss"} {formatCurrency(Math.abs(currentPL.trancheE_pnl), true)}
                  </td>
                </tr>
                <tr className="border-t-2 border-primary/30 font-bold">
                  <td className="p-2" colSpan={4}>Net Q1 2026 Income Statement Impact</td>
                  <td className="p-2 text-right font-mono">{formatCurrency(currentPL.totalLiability, true)}</td>
                  <td className={`p-2 text-right font-mono ${currentPL.netPnl <= 0 ? "text-emerald-500" : "text-destructive"}`}>
                    {currentPL.netPnl <= 0 ? "Gain" : "Loss"} {formatCurrency(Math.abs(currentPL.netPnl), true)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="mt-3 p-3 bg-muted/30 rounded-lg">
            <p className="text-[10px] text-muted-foreground leading-relaxed">
              <span className="font-semibold text-foreground">Source notes:</span>{" "}
              Tranche C baseline ($489.4M) from Ondas 8-K balance sheet (Mar 23, 2026) — represents BS fair value
              of Oct 2025 warrants at 12/31/25. Includes $82.2M non-cash charge recognized in FY2025 from issuance
              through year-end. Tranche E baseline computed via BS model at S=${HISTORICAL_PRICES.TRANCHE_E_ISSUANCE},
              the closing price on the Jan 12, 2026 offering close date. Company's actual vol assumption at each
              measurement date may differ — actual P&L will depend on management's BS inputs in the 10-Q.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Scenario Matrix */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">
            Scenario Matrix: Total Liability by Price × Volatility
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr>
                  <th className="text-left p-2 text-muted-foreground">Scenario</th>
                  <th className="text-left p-2 text-muted-foreground">Price</th>
                  {vols.map((v) => (
                    <th key={v} className="text-right p-2 font-medium">
                      {(v * 100).toFixed(0)}% vol
                      <br />
                      <span className="text-muted-foreground font-normal">{volLabels[v]}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stockPrices.map((price) => (
                  <tr key={price} className={`border-t border-border/50 ${price === 9 ? "bg-primary/5" : ""}`}>
                    <td className="p-2 font-medium">
                      {scenarioLabels[price]}
                      {price === 9 && (
                        <Badge variant="outline" className="ml-1 text-[9px] px-1 py-0">
                          BASE
                        </Badge>
                      )}
                    </td>
                    <td className="p-2 font-mono">${price}</td>
                    {vols.map((vol) => {
                      const s = scenarios.find(
                        (x) => x.stockPrice === price && x.volatility === vol
                      );
                      if (!s) return <td key={vol} />;
                      const isBelow = s.totalLiability < q1OpeningBasis;
                      return (
                        <td
                          key={vol}
                          className={`text-right p-2 font-mono tabular-nums ${
                            isBelow ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"
                          }`}
                        >
                          {formatCurrency(s.totalLiability, true)}
                          <br />
                          <span className="text-[10px]">{formatPercent(s.pctChange)}</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* MC Histogram */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Monte Carlo — Liability Distribution</CardTitle>
            <p className="text-xs text-muted-foreground">
              5,000 simulated paths from current price. Red line = Q1 opening basis ({formatCurrency(q1OpeningBasis, true)}).
            </p>
          </CardHeader>
          <CardContent>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={histBins}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="range"
                    tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 11,
                    }}
                  />
                  <Bar dataKey="count" radius={[2, 2, 0, 0]}>
                    {histBins.map((entry, i) => (
                      <Cell
                        key={i}
                        fill={
                          entry.midpoint > q1OpeningBasis
                            ? "hsl(var(--destructive))"
                            : "hsl(var(--primary))"
                        }
                        opacity={0.7}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* MC Percentiles */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Monte Carlo — Price Percentiles</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {Object.entries(mc.percentiles).map(([pct, price]) => (
                <div key={pct} className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-12">{pct}</span>
                  <div className="flex-1 bg-muted/30 rounded-full h-2.5 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.min((price / 20) * 100, 100)}%` }}
                    />
                  </div>
                  <span className="text-xs font-mono tabular-nums w-16 text-right">${price.toFixed(2)}</span>
                </div>
              ))}
            </div>

            <div className="mt-6 pt-4 border-t border-border space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Expected Liability</span>
                <span className="font-mono font-medium tabular-nums">
                  {formatCurrency(mc.expectedLiability, true)}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">P(Liability &gt; {formatCurrency(q1OpeningBasis, true)})</span>
                <span className={`font-mono font-medium tabular-nums ${
                  mc.probabilityIncrease < 0.5 ? "text-emerald-500" : "text-destructive"
                }`}>
                  {(mc.probabilityIncrease * 100).toFixed(1)}%
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pro Forma Impact — with correct P&L */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Pro Forma Q1 2026 Income Statement Impact</CardTitle>
          <p className="text-xs text-muted-foreground">
            P&L computed using per-tranche baselines. A liability decrease from baseline = non-cash gain.
          </p>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr>
                  <th className="text-left p-2 text-muted-foreground">Line Item</th>
                  {stockPrices.map((p) => (
                    <th key={p} className="text-right p-2 font-medium">${p} Stock</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-border/50">
                  <td className="p-2">Revenue (Guidance)</td>
                  {stockPrices.map((p) => (
                    <td key={p} className="text-right p-2 font-mono tabular-nums">$39M</td>
                  ))}
                </tr>
                <tr className="border-t border-border/50">
                  <td className="p-2">Warrant Gain/(Loss)</td>
                  {stockPrices.map((price, idx) => {
                    const pl = scenarioPLs[idx];
                    // Negate: liability decrease = gain for display
                    const gain = -pl.netPnl;
                    return (
                      <td
                        key={price}
                        className={`text-right p-2 font-mono tabular-nums ${
                          gain >= 0 ? "text-emerald-500" : "text-destructive"
                        }`}
                      >
                        {gain >= 0 ? "+" : ""}{formatCurrency(gain, true)}
                      </td>
                    );
                  })}
                </tr>
                <tr className="border-t border-border font-medium">
                  <td className="p-2">Est. Net Income Impact</td>
                  {stockPrices.map((price, idx) => {
                    const pl = scenarioPLs[idx];
                    const netImpact = -15_000_000 + (-pl.netPnl); // -$15M opex + warrant gain
                    return (
                      <td
                        key={price}
                        className={`text-right p-2 font-mono tabular-nums ${
                          netImpact > 0 ? "text-emerald-500" : "text-destructive"
                        }`}
                      >
                        {formatCurrency(netImpact, true)}
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[10px] text-muted-foreground mt-2">
            * Assumes ~$15M operating loss before warrant adjustment. Base case volatility = 120%.
            Warrant P&L uses per-tranche baselines: Tranche C from 12/31/25 (8-K), Tranche E from 1/12/26 issuance date.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}


