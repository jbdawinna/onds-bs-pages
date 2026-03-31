import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  formatCurrency,
  formatPercent,
  formatLargeNumber,
  TOTAL_LIABILITY_WARRANTS,
  blackScholes,
  timeToExpiry,
  WARRANT_TRANCHES,
  computeQ1OpeningBasis,
} from "@/lib/blackScholes";
import { TrendingDown, TrendingUp, DollarSign, BarChart3, Users, Banknote } from "lucide-react";

interface Props {
  priceData: { date: string; close: number; volume: number }[];
  stockPrice: number;
  volatilities: { vol30: number; vol60: number; vol90: number; vol180: number; vol252: number };
}

export default function OverviewTab({ priceData, stockPrice, volatilities }: Props) {
  const measurementDate = "2026-03-31";
  const sigma = volatilities.vol90 || 1.2;
  const r = 0.042;
  const q1OpeningBasis = computeQ1OpeningBasis(sigma, r);

  const trancheC = WARRANT_TRANCHES.find((t) => t.id === "C")!;
  const trancheE = WARRANT_TRANCHES.find((t) => t.id === "E")!;
  const TC = timeToExpiry(trancheC.expiryDate, measurementDate);
  const TE = timeToExpiry(trancheE.expiryDate, measurementDate);

  const bsC = blackScholes({ S: stockPrice, K: 20, T: TC, r, sigma, q: 0 });
  const bsE = blackScholes({ S: stockPrice, K: 28, T: TE, r, sigma, q: 0 });

  const trancheCLiab = bsC.price * trancheC.quantity;
  const trancheELiab = bsE.price * trancheE.quantity;
  const totalLiab = trancheCLiab + trancheELiab;
  const changeFromQ4 = totalLiab - q1OpeningBasis;

  const kpiCards = [
    {
      label: "Stock Price",
      value: `$${stockPrice.toFixed(2)}`,
      delta: "-6.78%",
      deltaDown: true,
      icon: DollarSign,
      subtext: "Mar 27, 2026 close",
    },
    {
      label: "Est. Warrant Liability",
      value: formatCurrency(totalLiab, true),
      delta: formatPercent((changeFromQ4 / q1OpeningBasis) * 100),
      deltaDown: changeFromQ4 < 0,
      icon: BarChart3,
      subtext: `vs ${formatCurrency(q1OpeningBasis, true)} Q1 opening basis`,
    },
    {
      label: "Tranche C ($20)",
      value: formatCurrency(trancheCLiab, true),
      delta: `$${bsC.price.toFixed(4)}/wrt`,
      deltaDown: false,
      icon: Banknote,
      subtext: `${formatLargeNumber(trancheC.quantity)} warrants`,
    },
    {
      label: "Tranche E ($28)",
      value: formatCurrency(trancheELiab, true),
      delta: `$${bsE.price.toFixed(4)}/wrt`,
      deltaDown: false,
      icon: Banknote,
      subtext: `${formatLargeNumber(trancheE.quantity)} warrants`,
    },
    {
      label: "Total Liability Warrants",
      value: formatLargeNumber(TOTAL_LIABILITY_WARRANTS),
      delta: "2 tranches",
      deltaDown: false,
      icon: Users,
      subtext: "73.9M + 121.6M",
    },
    {
      label: "90-Day HV",
      value: `${(sigma * 100).toFixed(0)}%`,
      delta: "annualized",
      deltaDown: false,
      icon: TrendingUp,
      subtext: "Historical volatility",
    },
  ];

  // Financial highlights
  const financials = [
    { metric: "FY2025 Revenue", value: "$50.7M", yoy: "+605%" },
    { metric: "Q4 2025 Revenue", value: "$30.1M", yoy: "+198% QoQ" },
    { metric: "Q1 2026 Guidance", value: "$38-40M", yoy: "~820% YoY" },
    { metric: "FY 2026 Target", value: "≥$375M", yoy: "~640% YoY" },
    { metric: "Cash Position", value: "~$1.55B", yoy: "Post-Jan 2026" },
    { metric: "Q4 2025 Net Loss", value: "($101M)", yoy: "$82.2M non-cash" },
  ];

  const chartData = priceData.map((d) => ({
    date: d.date.slice(5),
    price: d.close,
    volume: d.volume,
  }));

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpiCards.map((kpi) => (
          <Card key={kpi.label} className="bg-card border-border">
            <CardContent className="p-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider">
                  {kpi.label}
                </span>
                <kpi.icon className="w-3.5 h-3.5 text-muted-foreground" />
              </div>
              <p className="text-lg font-semibold font-mono tabular-nums leading-tight" data-testid={`kpi-${kpi.label}`}>
                {kpi.value}
              </p>
              <div className="flex items-center gap-1 mt-0.5">
                {kpi.deltaDown ? (
                  <TrendingDown className="w-3 h-3 text-destructive" />
                ) : (
                  <TrendingUp className="w-3 h-3 text-emerald-500" />
                )}
                <span
                  className={`text-[11px] font-mono tabular-nums ${
                    kpi.deltaDown ? "text-destructive" : "text-emerald-500"
                  }`}
                >
                  {kpi.delta}
                </span>
              </div>
              <p className="text-[10px] text-muted-foreground mt-0.5">{kpi.subtext}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Price Chart */}
        <Card className="lg:col-span-2 bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">ONDS Price (1Y)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="priceGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                    tickLine={false}
                    domain={["auto", "auto"]}
                    tickFormatter={(v: number) => `$${v.toFixed(0)}`}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    formatter={(value: number) => [`$${value.toFixed(2)}`, "Price"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="price"
                    stroke="hsl(var(--primary))"
                    fill="url(#priceGrad)"
                    strokeWidth={1.5}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Financial Highlights */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Financial Highlights</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {financials.map((f) => (
                <div key={f.metric} className="flex justify-between items-baseline">
                  <span className="text-xs text-muted-foreground">{f.metric}</span>
                  <div className="text-right">
                    <span className="text-sm font-mono font-medium tabular-nums">{f.value}</span>
                    <span className="text-[10px] text-emerald-500 ml-1.5">{f.yoy}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 pt-3 border-t border-border">
              <p className="text-[11px] text-muted-foreground font-medium mb-2">Key Dates</p>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Q1 2026 End</span>
                  <span className="font-mono">Mar 31, 2026</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">10-Q Expected</span>
                  <span className="font-mono">May 18, 2026</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Earnings Call</span>
                  <span className="font-mono">Mar 25, 2026</span>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border">
              <p className="text-[11px] text-muted-foreground font-medium mb-2">Company</p>
              <div className="space-y-1 text-xs">
                <p>Ondas Inc. (NASDAQ: ONDS)</p>
                <p className="text-muted-foreground">CEO: Eric Brock</p>
                <p className="text-muted-foreground">Autonomous systems & networks</p>
                <p className="text-muted-foreground">West Palm Beach, FL</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
