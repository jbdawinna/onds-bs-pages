import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import {
  blackScholes,
  timeToExpiry,
  formatCurrency,
  formatNumber,
  WARRANT_TRANCHES,
  computeQ1PL,
  Q4_WARRANT_LIABILITY,
} from "@/lib/blackScholes";

interface Props {
  stockPrice: number;
  setStockPrice: (v: number) => void;
  volatilities: { vol30: number; vol60: number; vol90: number; vol180: number; vol252: number };
}

export default function BSEngineTab({ stockPrice, setStockPrice, volatilities }: Props) {
  const [volatility, setVolatility] = useState(Math.round((volatilities.vol90 || 1.2) * 100));
  const [riskFreeRate, setRiskFreeRate] = useState(4.2);
  const measurementDate = "2026-03-31";

  const trancheC = WARRANT_TRANCHES.find((t) => t.id === "C")!;
  const trancheE = WARRANT_TRANCHES.find((t) => t.id === "E")!;
  const TC = timeToExpiry(trancheC.expiryDate, measurementDate);
  const TE = timeToExpiry(trancheE.expiryDate, measurementDate);

  const sigma = volatility / 100;
  const r = riskFreeRate / 100;

  const bsC = useMemo(
    () => blackScholes({ S: stockPrice, K: 20, T: TC, r, sigma, q: 0 }),
    [stockPrice, TC, r, sigma]
  );
  const bsE = useMemo(
    () => blackScholes({ S: stockPrice, K: 28, T: TE, r, sigma, q: 0 }),
    [stockPrice, TE, r, sigma]
  );

  const trancheCLiab = bsC.price * trancheC.quantity;
  const trancheELiab = bsE.price * trancheE.quantity;
  const totalLiab = trancheCLiab + trancheELiab;

  // Proper Q1 P&L: uses per-tranche baselines, not naive total comparison
  const q1pl = useMemo(
    () => computeQ1PL(stockPrice, sigma, r, measurementDate),
    [stockPrice, sigma, r]
  );

  const q1OpeningBasis = q1pl.trancheC_baseline + q1pl.trancheE_baseline;

  // Sensitivity grid: volatility rows, price columns
  const volSteps = [0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0];
  const priceSteps = [3, 6, 9, 12, 15, 20, 28, 40];

  const closestPrice = priceSteps.reduce((prev, curr) =>
    Math.abs(curr - stockPrice) < Math.abs(prev - stockPrice) ? curr : prev
  );
  const closestVol = volSteps.reduce((prev, curr) =>
    Math.abs(curr - sigma) < Math.abs(prev - sigma) ? curr : prev
  );

  const sensitivityGrid = useMemo(() => {
    return volSteps.map((vol) => {
      const row: Record<string, number | string> = { vol: `${(vol * 100).toFixed(0)}%` };
      priceSteps.forEach((price) => {
        const c = blackScholes({ S: price, K: 20, T: TC, r, sigma: vol, q: 0 });
        const e = blackScholes({ S: price, K: 28, T: TE, r, sigma: vol, q: 0 });
        const total = c.price * trancheC.quantity + e.price * trancheE.quantity;
        row[`$${price}`] = total;
      });
      return row;
    });
  }, [TC, TE, r]);

  const inputRows = [
    { label: "Stock Price (S)", valueC: `$${stockPrice.toFixed(2)}`, valueE: `$${stockPrice.toFixed(2)}` },
    { label: "Strike Price (K)", valueC: "$20.00", valueE: "$28.00" },
    { label: "Time to Expiry (T)", valueC: `${TC.toFixed(2)} yrs`, valueE: `${TE.toFixed(2)} yrs` },
    { label: "Risk-Free Rate (r)", valueC: `${riskFreeRate.toFixed(1)}%`, valueE: `${riskFreeRate.toFixed(1)}%` },
    { label: "Volatility (σ)", valueC: `${volatility}%`, valueE: `${volatility}%` },
    { label: "Dividend Yield (q)", valueC: "0%", valueE: "0%" },
  ];

  return (
    <div className="space-y-4">
      {/* Input Controls */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Model Inputs</CardTitle>
          <p className="text-xs text-muted-foreground">
            Adjust parameters to see real-time impact on warrant fair values. Measurement date: March 31, 2026.
          </p>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <Label className="text-xs text-muted-foreground">
                Stock Price: <span className="text-foreground font-mono">${stockPrice.toFixed(2)}</span>
              </Label>
              <Slider
                value={[stockPrice]}
                onValueChange={([v]) => setStockPrice(v)}
                min={1}
                max={40}
                step={0.1}
                className="mt-2"
                data-testid="slider-price"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                <span>$1</span>
                <span>$40</span>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">Volatility:</Label>
                <div className="flex items-center gap-0.5">
                  <input
                    type="number"
                    min={30}
                    max={250}
                    step={1}
                    value={volatility}
                    onChange={(e) => {
                      const parsed = parseInt(e.target.value, 10);
                      if (!isNaN(parsed)) setVolatility(parsed);
                    }}
                    onBlur={(e) => {
                      const parsed = parseInt(e.target.value, 10);
                      if (isNaN(parsed)) { setVolatility(30); return; }
                      setVolatility(Math.min(250, Math.max(30, parsed)));
                    }}
                    className="w-12 h-5 text-xs text-right bg-transparent border border-border rounded px-1 font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    data-testid="input-vol"
                  />
                  <span className="text-xs text-muted-foreground font-mono">%</span>
                </div>
              </div>
              <Slider
                value={[volatility]}
                onValueChange={([v]) => setVolatility(v)}
                min={30}
                max={250}
                step={1}
                className="mt-2"
                data-testid="slider-vol"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                <span>30%</span>
                <span>250%</span>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">
                  Risk-Free Rate:
                </Label>
                <div className="flex items-center gap-0.5">
                  <input
                    type="number"
                    value={riskFreeRate.toFixed(1)}
                    onChange={(e) => {
                      const parsed = parseFloat(e.target.value);
                      if (!isNaN(parsed)) setRiskFreeRate(parsed);
                    }}
                    onBlur={(e) => {
                      const parsed = parseFloat(e.target.value);
                      if (isNaN(parsed)) {
                        setRiskFreeRate(1);
                      } else {
                        setRiskFreeRate(Math.min(7, Math.max(1, Math.round(parsed * 10) / 10)));
                      }
                    }}
                    min={1}
                    max={7}
                    step={0.1}
                    className="w-14 h-6 text-xs text-right bg-transparent border border-border rounded px-1 text-foreground font-mono focus:outline-none focus:ring-1 focus:ring-ring [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    data-testid="input-rate"
                  />
                  <span className="text-xs text-foreground font-mono">%</span>
                </div>
              </div>
              <Slider
                value={[riskFreeRate]}
                onValueChange={([v]) => setRiskFreeRate(v)}
                min={1}
                max={7}
                step={0.1}
                className="mt-2"
                data-testid="slider-rate"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                <span>1%</span>
                <span>7%</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Tranche C */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">
              Tranche C — $20 Strike
              <span className="text-muted-foreground font-normal ml-2">(73.9M warrants)</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {inputRows.map((row) => (
                <div key={row.label} className="flex justify-between text-xs">
                  <span className="text-muted-foreground">{row.label}</span>
                  <span className="font-mono tabular-nums">{row.valueC}</span>
                </div>
              ))}
              <div className="border-t border-border pt-2 mt-2">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">d₁</span>
                  <span className="font-mono tabular-nums">{formatNumber(bsC.d1, 4)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">d₂</span>
                  <span className="font-mono tabular-nums">{formatNumber(bsC.d2, 4)}</span>
                </div>
                <div className="flex justify-between text-sm font-medium mt-2">
                  <span>Fair Value / Warrant</span>
                  <span className="font-mono tabular-nums">${bsC.price.toFixed(4)}</span>
                </div>
                <div className="flex justify-between text-sm font-semibold text-primary mt-1">
                  <span>Total Liability</span>
                  <span className="font-mono tabular-nums">{formatCurrency(trancheCLiab, true)}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tranche E */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">
              Tranche E — $28 Strike
              <span className="text-muted-foreground font-normal ml-2">(121.6M warrants)</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {inputRows.map((row) => (
                <div key={row.label} className="flex justify-between text-xs">
                  <span className="text-muted-foreground">{row.label}</span>
                  <span className="font-mono tabular-nums">{row.valueE}</span>
                </div>
              ))}
              <div className="border-t border-border pt-2 mt-2">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">d₁</span>
                  <span className="font-mono tabular-nums">{formatNumber(bsE.d1, 4)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">d₂</span>
                  <span className="font-mono tabular-nums">{formatNumber(bsE.d2, 4)}</span>
                </div>
                <div className="flex justify-between text-sm font-medium mt-2">
                  <span>Fair Value / Warrant</span>
                  <span className="font-mono tabular-nums">${bsE.price.toFixed(4)}</span>
                </div>
                <div className="flex justify-between text-sm font-semibold text-primary mt-1">
                  <span>Total Liability</span>
                  <span className="font-mono tabular-nums">{formatCurrency(trancheELiab, true)}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Combined Result — Correct P&L */}
      <Card className="bg-card border-border border-2 border-primary/30">
        <CardContent className="p-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div>
              <p className="text-xs text-muted-foreground mb-1">Combined Liability (3/31)</p>
              <p className="text-xl font-bold font-mono tabular-nums" data-testid="text-total-liability">
                {formatCurrency(totalLiab, true)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Tranche C P&L</p>
              <p className={`text-lg font-bold font-mono tabular-nums ${q1pl.trancheC_pnl <= 0 ? "text-emerald-500" : "text-destructive"}`}>
                {q1pl.trancheC_pnl <= 0 ? "Gain" : "Loss"} {formatCurrency(Math.abs(q1pl.trancheC_pnl), true)}
              </p>
              <p className="text-[10px] text-muted-foreground">vs 12/31/25 ({formatCurrency(Q4_WARRANT_LIABILITY, true)})</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Tranche E P&L</p>
              <p className={`text-lg font-bold font-mono tabular-nums ${q1pl.trancheE_pnl <= 0 ? "text-emerald-500" : "text-destructive"}`}>
                {q1pl.trancheE_pnl <= 0 ? "Gain" : "Loss"} {formatCurrency(Math.abs(q1pl.trancheE_pnl), true)}
              </p>
              <p className="text-[10px] text-muted-foreground">vs 1/12/26 ({formatCurrency(q1pl.trancheE_baseline, true)})</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Net Q1 P&L Impact</p>
              <p className={`text-xl font-bold font-mono tabular-nums ${q1pl.netPnl <= 0 ? "text-emerald-500" : "text-destructive"}`}>
                {q1pl.netPnl <= 0 ? "Gain" : "Loss"} {formatCurrency(Math.abs(q1pl.netPnl), true)}
              </p>
              <p className="text-[10px] text-muted-foreground">Non-cash, through other income/expense</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sensitivity Heatmap */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">
            Sensitivity Grid: Total Liability ($M) by Price × Volatility
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Risk-free rate held constant at {riskFreeRate.toFixed(1)}%.
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            <span className="font-semibold text-foreground">How to read this grid:</span>{" "}
            Each cell shows the total Black-Scholes liability for both warrant tranches at a given stock price and volatility.
            Cells are colored against the Q1 2026 opening basis ({formatCurrency(q1OpeningBasis, true)} = Oct 12/31/25 value + Jan 1/12/26 issuance value).
            Green means the liability has decreased since the start of Q1, producing a non-cash gain on the income statement.
            Red means it has increased, producing a non-cash charge. The further green, the larger the gain.
          </p>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr>
                  <th className="text-left p-1.5 text-muted-foreground font-medium">Vol \ Price</th>
                  {priceSteps.map((p) => (
                    <th key={p} className="text-right p-1.5 font-mono font-medium">
                      ${p}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sensitivityGrid.map((row, i) => (
                  <tr key={i} className="border-t border-border/50">
                    <td className="p-1.5 font-mono font-medium">{row.vol}</td>
                    {priceSteps.map((p) => {
                      const val = row[`$${p}`] as number;
                      const isAbove = val > q1OpeningBasis;
                      const isCurrentCell = p === closestPrice && volSteps[i] === closestVol;
                      return (
                        <td
                          key={p}
                          className={`text-right p-1.5 font-mono tabular-nums ${
                            isAbove ? "text-destructive bg-destructive/5" : "text-emerald-600 dark:text-emerald-400 bg-emerald-500/5"
                          } ${isCurrentCell ? "ring-2 ring-primary ring-inset" : ""}`}
                        >
                          ${(val / 1e6).toFixed(0)}M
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

      {/* Formula Reference */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Black-Scholes Formula</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="font-mono text-xs bg-muted/50 rounded-lg p-4 leading-relaxed space-y-1">
            <p>C = S·e<sup>-qT</sup>·N(d₁) − K·e<sup>-rT</sup>·N(d₂)</p>
            <p className="mt-2">d₁ = [ln(S/K) + (r − q + σ²/2)·T] / (σ·√T)</p>
            <p>d₂ = d₁ − σ·√T</p>
            <p className="mt-2">Total Liability = Σ (Fair Value per Warrant<sub>i</sub> × Outstanding Warrants<sub>i</sub>)</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
