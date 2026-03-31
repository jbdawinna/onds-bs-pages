import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { WARRANT_TRANCHES, formatLargeNumber } from "@/lib/blackScholes";
import { AlertTriangle, CheckCircle, XCircle } from "lucide-react";

export default function WarrantRegistryTab() {
  return (
    <div className="space-y-4">
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Complete Warrant Registry</CardTitle>
          <p className="text-xs text-muted-foreground">
            All warrant tranches issued 2023–2026. Only tranches C and E are liability-classified under ASC 815-40
            and subject to Black-Scholes revaluation each period — the other tranches (A, B, D, F) are equity-classified
            and do not require mark-to-market accounting.
          </p>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="text-[11px]">
                  <TableHead className="w-[60px]">Tranche</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Strike</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead>Issued</TableHead>
                  <TableHead>Expiry</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {WARRANT_TRANCHES.map((t) => (
                  <TableRow
                    key={t.id}
                    className={t.classification === "liability" ? "bg-destructive/5" : ""}
                  >
                    <TableCell className="font-mono font-semibold text-sm">{t.id}</TableCell>
                    <TableCell className="text-xs font-medium">{t.name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{t.type}</TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      ${t.strikePrice.toFixed(t.strikePrice < 1 ? 4 : 2)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      {t.quantity > 0 ? formatLargeNumber(t.quantity) : "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{t.issuanceDate}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{t.expiryDate}</TableCell>
                    <TableCell>
                      <Badge
                        variant={t.classification === "liability" ? "destructive" : "secondary"}
                        className="text-[10px] px-1.5 py-0"
                      >
                        {t.classification === "liability" ? "LIABILITY" : "EQUITY"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {t.exercisable ? (
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                      ) : t.quantity === 0 ? (
                        <XCircle className="w-3.5 h-3.5 text-muted-foreground" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-yellow-500" />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Detailed Notes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-card border-border border-l-4 border-l-destructive">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-destructive" />
              Tranche C — Oct 2025 ($20 Strike)
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs space-y-2 text-muted-foreground">
            <p>
              73,920,000 common stock warrants at $20/share. 7-year term expiring ~Oct 7, 2032.
              Issued as part of the October 2025 offering.
            </p>
            <p>
              <span className="text-destructive font-medium">Liability-classified</span> under
              ASC 815-40 because stockholder approval was required to increase authorized shares
              before warrants became exercisable — creating settlement uncertainty.
            </p>
            <p>
              Currently <span className="font-medium text-foreground">55% OTM</span> at $8.80 stock price.
              Despite deep OTM status, 6.5-year remaining life gives significant time value.
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border border-l-4 border-l-destructive">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-destructive" />
              Tranche E — Jan 2026 ($28 Strike)
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs space-y-2 text-muted-foreground">
            <p>
              121,580,548 common stock warrants at $28/share. 7-year term expiring ~Jan 12, 2033.
              Part of the massive $1B January 2026 offering.
            </p>
            <p>
              <span className="text-destructive font-medium">Liability-classified</span> under
              ASC 815. Immediately exercisable. Represents the larger of the two liability tranches.
            </p>
            <p>
              Currently <span className="font-medium text-foreground">68% OTM</span> at $8.80 stock price.
              Even deeper OTM than Tranche C, but larger quantity and longer remaining life.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* ASC 815-40 Decision Tree */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">ASC 815-40 Classification Logic</CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          <div className="font-mono bg-muted/50 rounded-lg p-4 text-[11px] leading-relaxed">
            <p>Can the warrant be net-cash settled?</p>
            <p className="ml-4">→ YES → <span className="text-destructive font-medium">Liability</span></p>
            <p className="ml-4">→ NO ↓</p>
            <p>Does entity have sufficient authorized/unissued shares?</p>
            <p className="ml-4">→ NO → <span className="text-destructive font-medium">Liability</span> (Tranche C triggers here)</p>
            <p className="ml-4">→ YES ↓</p>
            <p>Anti-dilution provisions indexed to non-own-stock?</p>
            <p className="ml-4">→ YES → <span className="text-destructive font-medium">Liability</span></p>
            <p className="ml-4">→ NO ↓</p>
            <p>Other features requiring liability classification?</p>
            <p className="ml-4">→ YES → <span className="text-destructive font-medium">Liability</span></p>
            <p className="ml-4">→ NO → <span className="text-emerald-500 font-medium">Equity</span></p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
