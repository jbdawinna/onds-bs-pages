import { useState, useMemo } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PerplexityAttribution } from "@/components/PerplexityAttribution";
import OverviewTab from "@/components/tabs/OverviewTab";
import WarrantRegistryTab from "@/components/tabs/WarrantRegistryTab";
import BSEngineTab from "@/components/tabs/BSEngineTab";
import Q1EstimateTab from "@/components/tabs/Q1EstimateTab";
import GreeksTab from "@/components/tabs/GreeksTab";
import VolatilityTab from "@/components/tabs/VolatilityTab";
import RiskTab from "@/components/tabs/RiskTab";
import { computeHistoricalVolatility } from "@/lib/blackScholes";
import {
  Activity,
  BarChart3,
  Calculator,
  Target,
  TrendingUp,
  Waves,
  ShieldAlert,
} from "lucide-react";
import priceDataRaw from "../../public/onds_prices.json";

interface PriceData {
  date: string;
  close: number;
  volume: number;
}

export default function Dashboard() {
  const [priceData] = useState<PriceData[]>(priceDataRaw as PriceData[]);
  const [activeTab, setActiveTab] = useState("overview");
  const [stockPrice, setStockPrice] = useState(8.80);

  const volatilities = useMemo(() => {
    if (priceData.length === 0) return { vol30: 0, vol60: 0, vol90: 0, vol180: 0, vol252: 0 };
    const closes = priceData.map((d) => d.close);
    return {
      vol30: computeHistoricalVolatility(closes, 30),
      vol60: computeHistoricalVolatility(closes, 60),
      vol90: computeHistoricalVolatility(closes, 90),
      vol180: computeHistoricalVolatility(closes, 180),
      vol252: computeHistoricalVolatility(closes),
    };
  }, [priceData]);

  const tabItems = [
    { value: "overview", label: "Overview", icon: Activity },
    { value: "warrants", label: "Warrant Registry", icon: BarChart3 },
    { value: "engine", label: "BS Engine", icon: Calculator },
    { value: "q1estimate", label: "Q1 Estimate", icon: Target },
    { value: "greeks", label: "Greeks", icon: TrendingUp },
    { value: "volatility", label: "Volatility", icon: Waves },
    { value: "risk", label: "Risk Analysis", icon: ShieldAlert },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border bg-card sticky top-0 z-50">
        <div className="max-w-[1600px] mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <svg
              viewBox="0 0 32 32"
              width="28"
              height="28"
              fill="none"
              aria-label="ONDS Dashboard"
            >
              <rect width="32" height="32" rx="6" fill="currentColor" className="text-primary" />
              <path
                d="M8 16L12 10L16 16L20 10L24 16"
                stroke="white"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <path
                d="M8 22L12 16L16 22L20 16L24 22"
                stroke="white"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                opacity="0.5"
              />
            </svg>
            <div>
              <h1 className="text-sm font-semibold tracking-tight" data-testid="text-title">
                ONDS Warrant Valuation
              </h1>
              <p className="text-xs text-muted-foreground">
                Black-Scholes Dashboard &middot; Q1 2026
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-xs text-muted-foreground">ONDS</p>
              <p className="text-sm font-mono font-semibold tabular-nums" data-testid="text-price">
                ${stockPrice.toFixed(2)}
                <span className="text-destructive text-xs ml-1">-6.78%</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Mkt Cap</p>
              <p className="text-sm font-mono tabular-nums" data-testid="text-mktcap">$4.08B</p>
            </div>
            <div className="text-right hidden sm:block">
              <p className="text-xs text-muted-foreground">52W Range</p>
              <p className="text-sm font-mono tabular-nums">$0.66 – $15.28</p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1600px] mx-auto px-4 py-4">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="flex flex-wrap gap-1 bg-muted/50 p-1 rounded-lg mb-4 h-auto">
            {tabItems.map((item) => (
              <TabsTrigger
                key={item.value}
                value={item.value}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5"
                data-testid={`tab-${item.value}`}
              >
                <item.icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{item.label}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="overview">
            <OverviewTab
              priceData={priceData}
              stockPrice={stockPrice}
              volatilities={volatilities}
            />
          </TabsContent>
          <TabsContent value="warrants">
            <WarrantRegistryTab />
          </TabsContent>
          <TabsContent value="engine">
            <BSEngineTab
              stockPrice={stockPrice}
              setStockPrice={setStockPrice}
              volatilities={volatilities}
            />
          </TabsContent>
          <TabsContent value="q1estimate">
            <Q1EstimateTab stockPrice={stockPrice} volatilities={volatilities} />
          </TabsContent>
          <TabsContent value="greeks">
            <GreeksTab stockPrice={stockPrice} volatilities={volatilities} />
          </TabsContent>
          <TabsContent value="volatility">
            <VolatilityTab priceData={priceData} volatilities={volatilities} />
          </TabsContent>
          <TabsContent value="risk">
            <RiskTab stockPrice={stockPrice} volatilities={volatilities} />
          </TabsContent>
        </Tabs>
      </main>

      <footer className="border-t border-border mt-8 py-4 text-center">
        <PerplexityAttribution />
      </footer>
    </div>
  );
}
