import { lazy } from 'react';

// Recharts is heavy, so its code only comes with the first chart on screen.
export const GraficoPeso = lazy(async () => ({
  default: (await import('./GraficoPeso')).GraficoPeso,
}));

export const GraficoConsumo = lazy(async () => ({
  default: (await import('./GraficoConsumo')).GraficoConsumo,
}));
