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
} from "@/lib/blackScholes";

interface Props {
  stockPrice: number;
  volatilities: { vol30: number; vol60: number; vol90: number; vol180: number; vol252: number };
}

export default function GreeksTab({ stockPrice, volatilities }: Props) {
  const measurementDate = "2026-03-31";
  const sigma = volatilities.vol90 || 1.2;
  const r = 0.042;

  const trancheC = WARRANT_TRANCHES.find((t) => t.id === "C")!;
  const trancheE = WARRANT_TRANCHES.find((t) => t.id === "E")!;
  const TC = timeToExpiry(trancheC.expiryDate, measurementDate);
  const TE = timeToExpiry(trancheE.expiryDate, measurementDate);

  const bsC = blackScholes({ S: stockPrice, K: 20, T: TC, r, sigma, q: 0 });
  const bsE = blackScholes({ S: stockPrice, K: 28, T: TE, r, sigma, q: 0 });

  // Portfolio-level Greeks
  const portfolioDelta = bsC.delta * trancheC.quantity + bsE.delta * trancheE.quantity;
  const portfolioGamma = bsC.gamma * trancheC.quantity + bsE.gamma * trancheE.quantity;
  const portfolioTheta = (bsC.theta * trancheC.quantity + bsE.theta * trancheE.quantity) / 365;
  const portfolioVega = bsC.vega * trancheC.quantity + bsE.vega * trancheE.quantity;
  const portfolioRho = bsC.rho * trancheC.quantity + bsE.rho * trancheE.quantity;

  // Greeks across stock price range
  const greeksData = useMemo(() => {
    const prices = [];
    for (let p = 1; p <= 40; p += 0.5) {
      const c = blackScholes({ S: p, K: 20, T: TC, r, sigma, q: 0 });
      const e = blackScholes({ S: p, K: 28, T: TE, r, sigma, q: 0 });
      prices.push({
        price: p,
        deltaC: c.delta,
        deltaE: e.delta,
        gammaC: c.gamma,
        gammaE: e.gamma,
        vegaC: c.vega,
        vegaE: e.vega,
        thetaC: c.theta / 365,
        thetaE: e.theta / 365,
        portfolioDelta: (c.delta * trancheC.quantity + e.delta * trancheE.quantity) / 1e6,
        portfolioVega: (c.vega * trancheC.quantity + e.vega * trancheE.quantity) / 1e6,
      });
    }
    return prices;
  }, [TC, TE, r, sigma]);

  const greekCards = [
    {
      label: "Portfolio Delta",
      value: formatCurrency(portfolioDelta),
      description: `Liability changes by ${formatCurrency(portfolioDelta)} per $1 move in ONDS`,
      trancheC: formatNumber(bsC.delta, 4),
      trancheE: formatNumber(bsE.delta, 4),
    },
    {
      label: "Portfolio Gamma",
      value: formatCurrency(portfolioGamma),
      description: "Rate of change of delta per $1 stock move",
      trancheC: formatNumber(bsC.gamma, 6),
      trancheE: formatNumber(bsE.gamma, 6),
    },
    {
      label: "Daily Theta",
      value: formatCurrency(portfolioTheta),
      description: `Liability decreases by ${formatCurrency(Math.abs(portfolioTheta))} per day from time decay`,
      trancheC: formatNumber(bsC.theta / 365, 6),
      trancheE: formatNumber(bsE.theta / 365, 6),
    },
    {
      label: "Portfolio Vega",
      value: formatCurrency(portfolioVega),
      description: "Liability change per 1% increase in volatility",
      trancheC: formatNumber(bsC.vega, 4),
      trancheE: formatNumber(bsE.vega, 4),
    },
    {
      label: "Portfolio Rho",
      value: formatCurrency(portfolioRho),
      description: "Liability change per 1% increase in risk-free rate",
      trancheC: formatNumber(bsC.rho, 4),
      trancheE: formatNumber(bsE.rho, 4),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Greek Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {greekCards.map((g) => (
          <Card key={g.label} className="bg-card border-border">
            <CardContent className="p-3">
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider">{g.label}</p>
              <p className="text-lg font-semibold font-mono tabular-nums mt-1">{g.value}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">{g.description}</p>
              <div className="flex gap-4 mt-2 pt-2 border-t border-border/50">
                <div>
                  <span className="text-[10px] text-muted-foreground">Tranche C</span>
                  <p className="text-xs font-mono tabular-nums">{g.trancheC}</p>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground">Tranche E</span>
                  <p className="text-xs font-mono tabular-nums">{g.trancheE}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Delta Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Portfolio Delta ($M per $1 move)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={greeksData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="price"
                    tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(v: number) => `$${v}`}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(v: number) => `$${v.toFixed(0)}M`}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 11,
                    }}
                    formatter={(value: number) => [`$${value.toFixed(1)}M`, "Delta"]}
                    labelFormatter={(label) => `Stock: $${label}`}
                  />
                  <Line
                    type="monotone"
                    dataKey="portfolioDelta"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Portfolio Vega ($M per 1% vol)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={greeksData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="price"
                    tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(v: number) => `$${v}`}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(v: number) => `$${v.toFixed(0)}M`}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 11,
                    }}
                    formatter={(value: number) => [`$${value.toFixed(1)}M`, "Vega"]}
                    labelFormatter={(label) => `Stock: $${label}`}
                  />
                  <Line
                    type="monotone"
                    dataKey="portfolioVega"
                    stroke="hsl(var(--chart-2))"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Per-Warrant Delta Curves */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Per-Warrant Delta by Stock Price</CardTitle>
          <p className="text-xs text-muted-foreground">
            Delta ranges from 0 (deep OTM) to 1 (deep ITM). Current ONDS = ${stockPrice.toFixed(2)}.
          </p>
        </CardHeader>
        <CardContent>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={greeksData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="price"
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  tickFormatter={(v: number) => `$${v}`}
                />
                <YAxis
                  domain={[0, 1]}
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 8,
                    fontSize: 11,
                  }}
                  labelFormatter={(label) => `Stock: $${label}`}
                />
                <Line
                  type="monotone"
                  dataKey="deltaC"
                  name="Tranche C ($20)"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="deltaE"
                  name="Tranche E ($28)"
                  stroke="hsl(var(--chart-2))"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Formula Reference */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Greeks Formulas</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs font-mono">
            <div className="bg-muted/50 rounded p-3">
              <p className="text-muted-foreground mb-1 font-sans text-[11px]">Delta (Δ)</p>
              <p>Δ = e<sup>-qT</sup> × N(d₁)</p>
            </div>
            <div className="bg-muted/50 rounded p-3">
              <p className="text-muted-foreground mb-1 font-sans text-[11px]">Gamma (Γ)</p>
              <p>Γ = e<sup>-qT</sup> × n(d₁) / (S × σ × √T)</p>
            </div>
            <div className="bg-muted/50 rounded p-3">
              <p className="text-muted-foreground mb-1 font-sans text-[11px]">Theta (Θ)</p>
              <p>Θ = −[S·n(d₁)·σ / (2√T)] − r·K·e<sup>-rT</sup>·N(d₂)</p>
            </div>
            <div className="bg-muted/50 rounded p-3">
              <p className="text-muted-foreground mb-1 font-sans text-[11px]">Vega (ν)</p>
              <p>ν = S × e<sup>-qT</sup> × √T × n(d₁)</p>
            </div>
            <div className="bg-muted/50 rounded p-3">
              <p className="text-muted-foreground mb-1 font-sans text-[11px]">Rho (ρ)</p>
              <p>ρ = K × T × e<sup>-rT</sup> × N(d₂)</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
