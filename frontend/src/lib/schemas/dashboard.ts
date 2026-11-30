import { z } from 'zod';

const metric = z.object({ value: z.number(), change: z.number().nullable() });

export const dashboardSchema = z.object({
  days: z.number(),
  stats: z.object({
    leads: metric,
    responseRate: metric.extend({ responded: z.number() }),
    scheduled: metric.extend({ rate: z.number() }),
    sales: metric.extend({ rate: z.number(), revenueCents: z.number() }),
  }),
  funnel: z.array(z.object({ label: z.string(), value: z.number() })),
  bia: z.object({ bookings: z.number(), totalBookings: z.number() }),
});

export const DASHBOARD_PERIODS = [
  { days: 7, label: 'Semana' },
  { days: 30, label: 'Mês' },
  { days: 90, label: 'Trimestre' },
] as const;

export type Dashboard = z.infer<typeof dashboardSchema>;
