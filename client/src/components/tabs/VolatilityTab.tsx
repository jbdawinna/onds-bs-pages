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
  BarChart,
  Bar,
  Legend,
  AreaChart,
  Area,
} from "recharts";
import { computeHistoricalVolatility, formatNumber } from "@/lib/blackScholes";

interface Props {
  priceData: { date: string; close: number; volume: number }[];
  volatilities: { vol30: number; vol60: number; vol90: number; vol180: number; vol252: number };
}

export default function VolatilityTab({ priceData, volatilities }: Props) {
  // Rolling volatility time series
  const rollingVolData = useMemo(() => {
    if (priceData.length < 30) return [];
    const closes = priceData.map((d) => d.close);
    const data: { date: string; vol30: number; vol60: number; vol90: number }[] = [];

    for (let i = 90; i < closes.length; i++) {
      data.push({
        date: priceData[i].date.slice(5),
        vol30: computeHistoricalVolatility(closes.slice(0, i + 1), 30) * 100,
        vol60: computeHistoricalVolatility(closes.slice(0, i + 1), 60) * 100,
        vol90: computeHistoricalVolatility(closes.slice(0, i + 1), 90) * 100,
      });
    }
    return data;
  }, [priceData]);

  // Log returns for distribution
  const logReturns = useMemo(() => {
    if (priceData.length < 2) return [];
    const returns: { date: string; logReturn: number }[] = [];
    for (let i = 1; i < priceData.length; i++) {
      if (priceData[i].close > 0 && priceData[i - 1].close > 0) {
        returns.push({
          date: priceData[i].date.slice(5),
          logReturn: Math.log(priceData[i].close / priceData[i - 1].close) * 100,
        });
      }
    }
    return returns;
  }, [priceData]);

  // Distribution histogram of returns
  const returnHistogram = useMemo(() => {
    if (logReturns.length === 0) return [];
    const vals = logReturns.map((r) => r.logReturn);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const numBins = 40;
    const binWidth = (max - min) / numBins;
    const bins: { range: string; count: number; pct: number }[] = [];

    for (let i = 0; i < numBins; i++) {
      const lo = min + i * binWidth;
      const hi = lo + binWidth;
      const count = vals.filter((v) => v >= lo && v < hi).length;
      bins.push({
        range: `${lo.toFixed(1)}%`,
        count,
        pct: (lo + hi) / 2,
      });
    }
    return bins;
  }, [logReturns]);

  const volCone = [
    { window: "30d", vol: volatilities.vol30 * 100 },
    { window: "60d", vol: volatilities.vol60 * 100 },
    { window: "90d", vol: volatilities.vol90 * 100 },
    { window: "180d", vol: volatilities.vol180 * 100 },
    { window: "252d", vol: volatilities.vol252 * 100 },
  ];

  return (
    <div className="space-y-4">
      {/* Volatility Summary */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {volCone.map((v) => (
          <Card key={v.window} className="bg-card border-border">
            <CardContent className="p-3 text-center">
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider">{v.window} HV</p>
              <p className="text-xl font-bold font-mono tabular-nums mt-1">
                {v.vol.toFixed(0)}%
              </p>
              <p className="text-[10px] text-muted-foreground">annualized</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Volatility Cone */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Volatility Cone</CardTitle>
            <p className="text-xs text-muted-foreground">
              HV across lookback windows. Higher is typical for micro-cap with recent price swings.
            </p>
          </CardHeader>
          <CardContent>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={volCone}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="window"
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(v: number) => `${v}%`}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 11,
                    }}
                    formatter={(value: number) => [`${value.toFixed(1)}%`, "Volatility"]}
                  />
                  <Bar dataKey="vol" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Rolling Volatility */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Rolling Historical Volatility</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rollingVolData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(v: number) => `${v.toFixed(0)}%`}
                  />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 11,
                    }}
                    formatter={(value: number) => [`${value.toFixed(1)}%`]}
                  />
                  <Line type="monotone" dataKey="vol30" name="30d" stroke="hsl(var(--primary))" strokeWidth={1.5} dot={false} />
                  <Line type="monotone" dataKey="vol60" name="60d" stroke="hsl(var(--chart-2))" strokeWidth={1.5} dot={false} />
                  <Line type="monotone" dataKey="vol90" name="90d" stroke="hsl(var(--chart-3))" strokeWidth={1.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Daily Returns */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Daily Log Returns (%)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={logReturns}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 8, fill: "hsl(var(--muted-foreground))" }}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(v: number) => `${v.toFixed(0)}%`}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 11,
                    }}
                    formatter={(value: number) => [`${value.toFixed(2)}%`, "Return"]}
                  />
                  <Bar dataKey="logReturn" radius={[1, 1, 0, 0]}>
                    {logReturns.map((entry, i) => (
                      <Bar
                        key={i}
                        dataKey="logReturn"
                        fill={entry.logReturn >= 0 ? "hsl(142 76% 36%)" : "hsl(var(--destructive))"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Return Distribution */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Return Distribution</CardTitle>
            <p className="text-xs text-muted-foreground">
              Heavy tails and fat distribution typical for ONDS.
            </p>
          </CardHeader>
          <CardContent>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={returnHistogram}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="range"
                    tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 11,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="hsl(var(--primary))"
                    fill="hsl(var(--primary))"
                    fillOpacity={0.2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Volatility Impact Note */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Volatility Selection Methodology</CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground space-y-2">
          <p>
            ONDS computes volatility from "the historical volatility of ONDS common stock as traded on NASDAQ" 
            per their 10-K disclosures. Key considerations:
          </p>
          <ul className="list-disc ml-4 space-y-1">
            <li>
              The stock has moved from ~$0.57 to ~$15.28 and back to ~$9 within 12 months — 
              historical volatility is extremely high (100-200%+ annualized).
            </li>
            <li>
              Management's chosen lookback window is critical. A 90-day window captures recent 
              price action; a 252-day window averages the entire year.
            </li>
            <li>
              For 7-year warrants, there's a fundamental mismatch between short historical data 
              and the long remaining life of the instruments.
            </li>
            <li>
              EWMA and GARCH models give more weight to recent observations and may produce 
              different estimates than simple historical volatility.
            </li>
          </ul>
          <p className="font-medium text-foreground mt-2">
            Volatility is the single most subjective assumption — a 20pp change can swing the 
            liability by hundreds of millions.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
