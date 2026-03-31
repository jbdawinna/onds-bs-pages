import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  blackScholes,
  timeToExpiry,
  formatCurrency,
  formatNumber,
  WARRANT_TRANCHES,
  TOTAL_LIABILITY_WARRANTS,
} from "@/lib/blackScholes";
import { AlertTriangle, TrendingDown, TrendingUp, Clock, Zap } from "lucide-react";

interface Props {
  stockPrice: number;
  volatilities: { vol30: number; vol60: number; vol90: number; vol180: number; vol252: number };
}

export default function RiskTab({ stockPrice, volatilities }: Props) {
  const measurementDate = "2026-03-31";
  const sigma = volatilities.vol90 || 1.2;
  const r = 0.042;

  const trancheC = WARRANT_TRANCHES.find((t) => t.id === "C")!;
  const trancheE = WARRANT_TRANCHES.find((t) => t.id === "E")!;
  const TC = timeToExpiry(trancheC.expiryDate, measurementDate);
  const TE = timeToExpiry(trancheE.expiryDate, measurementDate);

  const bsC = blackScholes({ S: stockPrice, K: 20, T: TC, r, sigma, q: 0 });
  const bsE = blackScholes({ S: stockPrice, K: 28, T: TE, r, sigma, q: 0 });

  const portfolioDelta = bsC.delta * trancheC.quantity + bsE.delta * trancheE.quantity;
  const portfolioVega = bsC.vega * trancheC.quantity + bsE.vega * trancheE.quantity;
  const portfolioRho = bsC.rho * trancheC.quantity + bsE.rho * trancheE.quantity;
  const dailyTheta = (bsC.theta * trancheC.quantity + bsE.theta * trancheE.quantity) / 365;
  const quarterlyTheta = dailyTheta * 63;

  // Term structure: liability over time at constant stock price
  const termStructure = useMemo(() => {
    const data: { date: string; liability: number; trancheC: number; trancheE: number }[] = [];
    const startDate = new Date("2026-03-31");

    for (let q = 0; q <= 26; q++) {
      const date = new Date(startDate);
      date.setMonth(date.getMonth() + q * 3);
      const dateStr = date.toISOString().slice(0, 10);

      const tcRemaining = timeToExpiry(trancheC.expiryDate, dateStr);
      const teRemaining = timeToExpiry(trancheE.expiryDate, dateStr);

      if (tcRemaining <= 0 && teRemaining <= 0) break;

      const c = tcRemaining > 0
        ? blackScholes({ S: stockPrice, K: 20, T: tcRemaining, r, sigma, q: 0 })
        : { price: 0 };
      const e = teRemaining > 0
        ? blackScholes({ S: stockPrice, K: 28, T: teRemaining, r, sigma, q: 0 })
        : { price: 0 };

      data.push({
        date: `Q${Math.floor((date.getMonth() / 3) + 1)} ${date.getFullYear()}`,
        trancheC: (c.price * trancheC.quantity) / 1e6,
        trancheE: (e.price * trancheE.quantity) / 1e6,
        liability: (c.price * trancheC.quantity + e.price * trancheE.quantity) / 1e6,
      });
    }
    return data;
  }, [stockPrice, sigma, r, TC, TE]);

  // Stress tests
  const stressTests = [
    {
      scenario: "Stock drops to $5",
      liability: (() => {
        const c = blackScholes({ S: 5, K: 20, T: TC, r, sigma, q: 0 });
        const e = blackScholes({ S: 5, K: 28, T: TE, r, sigma, q: 0 });
        return c.price * trancheC.quantity + e.price * trancheE.quantity;
      })(),
    },
    {
      scenario: "Stock rallies to $20 (ATM C)",
      liability: (() => {
        const c = blackScholes({ S: 20, K: 20, T: TC, r, sigma, q: 0 });
        const e = blackScholes({ S: 20, K: 28, T: TE, r, sigma, q: 0 });
        return c.price * trancheC.quantity + e.price * trancheE.quantity;
      })(),
    },
    {
      scenario: "Stock rallies to $28 (ATM E)",
      liability: (() => {
        const c = blackScholes({ S: 28, K: 20, T: TC, r, sigma, q: 0 });
        const e = blackScholes({ S: 28, K: 28, T: TE, r, sigma, q: 0 });
        return c.price * trancheC.quantity + e.price * trancheE.quantity;
      })(),
    },
    {
      scenario: "Vol spikes to 200%",
      liability: (() => {
        const c = blackScholes({ S: stockPrice, K: 20, T: TC, r, sigma: 2.0, q: 0 });
        const e = blackScholes({ S: stockPrice, K: 28, T: TE, r, sigma: 2.0, q: 0 });
        return c.price * trancheC.quantity + e.price * trancheE.quantity;
      })(),
    },
    {
      scenario: "Vol drops to 60%",
      liability: (() => {
        const c = blackScholes({ S: stockPrice, K: 20, T: TC, r, sigma: 0.6, q: 0 });
        const e = blackScholes({ S: stockPrice, K: 28, T: TE, r, sigma: 0.6, q: 0 });
        return c.price * trancheC.quantity + e.price * trancheE.quantity;
      })(),
    },
    {
      scenario: "Rates rise to 6%",
      liability: (() => {
        const c = blackScholes({ S: stockPrice, K: 20, T: TC, r: 0.06, sigma, q: 0 });
        const e = blackScholes({ S: stockPrice, K: 28, T: TE, r: 0.06, sigma, q: 0 });
        return c.price * trancheC.quantity + e.price * trancheE.quantity;
      })(),
    },
  ];

  // Full exercise analysis
  const fullExerciseCash = 73_920_000 * 20 + 121_580_548 * 28;
  const additionalShares = TOTAL_LIABILITY_WARRANTS;

  return (
    <div className="space-y-4">
      {/* Sensitivity Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="bg-card border-border">
          <CardContent className="p-3">
            <div className="flex items-center gap-1.5 mb-1">
              <TrendingUp className="w-3.5 h-3.5 text-primary" />
              <p className="text-[11px] text-muted-foreground uppercase">Delta Exposure</p>
            </div>
            <p className="text-lg font-bold font-mono tabular-nums">
              {formatCurrency(portfolioDelta, true)}
            </p>
            <p className="text-[10px] text-muted-foreground">per $1 stock move</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-3">
            <div className="flex items-center gap-1.5 mb-1">
              <Zap className="w-3.5 h-3.5 text-yellow-500" />
              <p className="text-[11px] text-muted-foreground uppercase">Vega Exposure</p>
            </div>
            <p className="text-lg font-bold font-mono tabular-nums">
              {formatCurrency(portfolioVega, true)}
            </p>
            <p className="text-[10px] text-muted-foreground">per 1% vol change</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-3">
            <div className="flex items-center gap-1.5 mb-1">
              <Clock className="w-3.5 h-3.5 text-emerald-500" />
              <p className="text-[11px] text-muted-foreground uppercase">Daily Theta</p>
            </div>
            <p className="text-lg font-bold font-mono tabular-nums text-emerald-500">
              {formatCurrency(Math.abs(dailyTheta), true)}
            </p>
            <p className="text-[10px] text-muted-foreground">liability decay/day</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-3">
            <div className="flex items-center gap-1.5 mb-1">
              <TrendingDown className="w-3.5 h-3.5 text-muted-foreground" />
              <p className="text-[11px] text-muted-foreground uppercase">Quarterly Theta</p>
            </div>
            <p className="text-lg font-bold font-mono tabular-nums text-emerald-500">
              {formatCurrency(Math.abs(quarterlyTheta), true)}
            </p>
            <p className="text-[10px] text-muted-foreground">~63 trading days</p>
          </CardContent>
        </Card>
      </div>

      {/* Stress Tests */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-yellow-500" />
            Stress Tests
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr>
                  <th className="text-left p-2 text-muted-foreground">Scenario</th>
                  <th className="text-right p-2 text-muted-foreground">Warrant Liability</th>
                  <th className="text-right p-2 text-muted-foreground">Change vs Q4 ($489.4M)</th>
                  <th className="text-right p-2 text-muted-foreground">Change vs Current</th>
                </tr>
              </thead>
              <tbody>
                {stressTests.map((st) => {
                  const currentLiab = bsC.price * trancheC.quantity + bsE.price * trancheE.quantity;
                  const changeQ4 = st.liability - 489_434_000;
                  const changeCurrent = st.liability - currentLiab;
                  return (
                    <tr key={st.scenario} className="border-t border-border/50">
                      <td className="p-2 font-medium">{st.scenario}</td>
                      <td className="text-right p-2 font-mono tabular-nums">
                        {formatCurrency(st.liability, true)}
                      </td>
                      <td className={`text-right p-2 font-mono tabular-nums ${
                        changeQ4 < 0 ? "text-emerald-500" : "text-destructive"
                      }`}>
                        {formatCurrency(changeQ4, true)}
                      </td>
                      <td className={`text-right p-2 font-mono tabular-nums ${
                        changeCurrent < 0 ? "text-emerald-500" : "text-destructive"
                      }`}>
                        {formatCurrency(changeCurrent, true)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Term Structure */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">
            Liability Term Structure (at constant ${stockPrice.toFixed(2)} price)
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            How the liability decays over time purely from theta, holding stock price fixed.
          </p>
        </CardHeader>
        <CardContent>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={termStructure}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }}
                  interval={3}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  tickFormatter={(v: number) => `$${v.toFixed(0)}M`}
                />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 8,
                    fontSize: 11,
                  }}
                  formatter={(value: number) => [`$${value.toFixed(0)}M`]}
                />
                <Line type="monotone" dataKey="liability" name="Total" stroke="hsl(var(--foreground))" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="trancheC" name="Tranche C" stroke="hsl(var(--primary))" strokeWidth={1.5} dot={false} strokeDasharray="5 5" />
                <Line type="monotone" dataKey="trancheE" name="Tranche E" stroke="hsl(var(--chart-2))" strokeWidth={1.5} dot={false} strokeDasharray="5 5" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Full Exercise */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Full Exercise Analysis</CardTitle>
          </CardHeader>
          <CardContent className="text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Additional shares issued</span>
              <span className="font-mono tabular-nums">{(additionalShares / 1e6).toFixed(1)}M</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Cash from C exercise (73.9M × $20)</span>
              <span className="font-mono tabular-nums">{formatCurrency(73_920_000 * 20, true)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Cash from E exercise (121.6M × $28)</span>
              <span className="font-mono tabular-nums">{formatCurrency(121_580_548 * 28, true)}</span>
            </div>
            <div className="flex justify-between font-medium border-t border-border pt-2 mt-2">
              <span>Total cash received</span>
              <span className="font-mono tabular-nums">{formatCurrency(fullExerciseCash, true)}</span>
            </div>
            <div className="flex justify-between font-medium">
              <span>Warrant liability after exercise</span>
              <span className="font-mono tabular-nums text-emerald-500">$0</span>
            </div>
            <p className="text-muted-foreground mt-2">
              Upon full exercise, warrant liability converts entirely to equity.
              Company receives ~$4.9B in cash but dilutes shareholders significantly.
            </p>
          </CardContent>
        </Card>

        {/* Warrants Expire Worthless */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Warrants Expire Worthless</CardTitle>
          </CardHeader>
          <CardContent className="text-xs space-y-2">
            <p className="text-muted-foreground">
              If ONDS stays below $20 through October 2032:
            </p>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tranche C liability at expiry</span>
              <span className="font-mono tabular-nums text-emerald-500">$0</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tranche E liability at expiry</span>
              <span className="font-mono tabular-nums text-emerald-500">$0</span>
            </div>
            <div className="flex justify-between font-medium border-t border-border pt-2 mt-2">
              <span>Net income benefit (reversal)</span>
              <span className="font-mono tabular-nums text-emerald-500">+{formatCurrency(bsC.price * trancheC.quantity + bsE.price * trancheE.quantity, true)}</span>
            </div>
            <p className="text-muted-foreground mt-2">
              The entire liability amortizes to zero through time value decay.
              Net income benefits from the cumulative reversal of all prior charges.
              No cash received — purely non-cash accounting event.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Regulatory Risk */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Accounting & Regulatory Risk</CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground space-y-2">
          <ul className="list-disc ml-4 space-y-1.5">
            <li>
              <span className="font-medium text-foreground">Reclassification potential:</span>{" "}
              If conditions that caused liability classification are resolved (e.g., sufficient
              authorized shares approved), warrants could be reclassified from liability to equity
              at fair value on the reclassification date, with no further mark-to-market.
            </li>
            <li>
              <span className="font-medium text-foreground">SEC comment letter risk:</span>{" "}
              The SEC may challenge management's volatility assumptions, lookback window selection,
              or classification rationale. Any forced change could materially alter reported figures.
            </li>
            <li>
              <span className="font-medium text-foreground">Audit risk:</span>{" "}
              External auditors must sign off on the Black-Scholes assumptions. Disagreement on
              volatility between management and auditors could delay filings.
            </li>
            <li>
              <span className="font-medium text-foreground">Warrant modifications:</span>{" "}
              Any amendment to warrant terms, exercise prices, or quantities changes the model inputs
              and could trigger re-measurement events.
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
