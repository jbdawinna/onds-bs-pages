import { z } from "zod";

export const insertModelRunSchema = z.object({
  stockPrice: z.number(),
  volatility: z.number(),
  riskFreeRate: z.number(),
  trancheCValue: z.number().nullable().optional(),
  trancheEValue: z.number().nullable().optional(),
  totalLiability: z.number().nullable().optional(),
  createdAt: z.string(),
});

export type InsertModelRun = z.infer<typeof insertModelRunSchema>;

export interface ModelRun extends InsertModelRun {
  id: number;
}
