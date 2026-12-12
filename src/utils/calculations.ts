import type {
  DashboardSummary,
  Loan,
  LoanPayment,
  LoanStatus,
  Movement,
  MovementType,
} from '../types/finance';

const MONTH_SHORT_NAMES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function computeDashboardSummary(
  movimientos: Movement[],
  prestamos: Loan[],
  pagos: LoanPayment[]
): DashboardSummary {
  let totalIngresos = 0;
  let totalEgresos = 0;

  for (const mov of movimientos) {
    const monto = Number(mov.monto || 0);
    if (mov.tipo === 'ingreso') {
      totalIngresos += monto;
    } else if (mov.tipo === 'egreso') {
      totalEgresos += monto;
    }
  }

  let deudaTotalPrestamos = 0;
  let prestamosActivos = 0;

  for (const loan of prestamos) {
    if (loan.estado === 'activo') {
      prestamosActivos += 1;
      deudaTotalPrestamos += Number(loan.saldo_pendiente || 0);
    }
  }

  let totalPagadoPrestamos = 0;
  for (const pago of pagos) {
    totalPagadoPrestamos += Number(pago.monto || 0);
  }

  return {
    totalIngresos: round2(totalIngresos),
    totalEgresos: round2(totalEgresos),
    saldoActual: round2(totalIngresos - totalEgresos),
    deudaTotalPrestamos: round2(deudaTotalPrestamos),
    totalPagadoPrestamos: round2(totalPagadoPrestamos),
    prestamosActivos,
  };
}

export function filterMovementsByMonth(
  movimientos: Movement[],
  year: number,
  monthIndex: number
): Movement[] {
  const prefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  return movimientos.filter((m) => String(m.fecha || '').startsWith(prefix));
}

export function computeWeeklyFlow(
  movimientos: Movement[]
): { label: string; ingresos: number; egresos: number }[] {
  const weeks = [
    { label: 'Sem 1', ingresos: 0, egresos: 0 },
    { label: 'Sem 2', ingresos: 0, egresos: 0 },
    { label: 'Sem 3', ingresos: 0, egresos: 0 },
    { label: 'Sem 4', ingresos: 0, egresos: 0 },
  ];

  for (const mov of movimientos) {
    const dayStr = String(mov.fecha || '').slice(8, 10);
    const day = Number(dayStr);
    if (!Number.isFinite(day) || day < 1) continue;

    let idx = 3;
    if (day <= 7) idx = 0;
    else if (day <= 14) idx = 1;
    else if (day <= 21) idx = 2;

    const amount = Number(mov.monto || 0);
    if (mov.tipo === 'ingreso') {
      weeks[idx].ingresos = round2(weeks[idx].ingresos + amount);
    } else if (mov.tipo === 'egreso') {
      weeks[idx].egresos = round2(weeks[idx].egresos + amount);
    }
  }

  return weeks;
}

export function computeSavingsRate(totalIngresos: number, totalEgresos: number): number {
  if (totalIngresos <= 0) {
    return 0;
  }
  return Math.round(((totalIngresos - totalEgresos) / totalIngresos) * 100);
}

export function formatMonthLabel(year: number, monthIndex: number): string {
  const safeIndex = ((monthIndex % 12) + 12) % 12;
  return `${MONTH_SHORT_NAMES[safeIndex]} ${year}`;
}

export function getUserInitials(nombre: string): string {
  const parts = String(nombre || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'US';
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function computeCategoryBreakdown(
  movimientos: Movement[],
  tipo: MovementType
): { categoria: string; total: number; porcentaje: number }[] {
  const totals = new Map<string, number>();
  let grandTotal = 0;

  for (const mov of movimientos) {
    if (mov.tipo !== tipo) continue;
    const cat = mov.categoria || 'Otros';
    const amount = Number(mov.monto || 0);
    totals.set(cat, (totals.get(cat) || 0) + amount);
    grandTotal += amount;
  }

  if (grandTotal <= 0) {
    return [];
  }

  return Array.from(totals.entries())
    .map(([categoria, total]) => ({
      categoria,
      total: round2(total),
      porcentaje: round2((total / grandTotal) * 100),
    }))
    .sort((a, b) => b.total - a.total);
}

export function applyLoanPaymentCalculation(
  loan: Loan,
  monto: number
): { saldo_pendiente: number; cuotas_pagadas: number; estado: LoanStatus } {
  const saldoActual = Number(loan.saldo_pendiente || 0);
  const nuevoSaldo = Math.max(0, round2(saldoActual - monto));
  const nuevasCuotas = Number(loan.cuotas_pagadas || 0) + 1;
  const estado: LoanStatus = nuevoSaldo <= 0 ? 'pagado' : 'activo';

  return {
    saldo_pendiente: nuevoSaldo,
    cuotas_pagadas: nuevasCuotas,
    estado,
  };
}

const ZERO_DECIMAL_CURRENCIES = new Set(['CLP', 'COP']);

export function formatCurrency(amount: number, moneda = 'CLP'): string {
  const code = (moneda || 'CLP').toUpperCase();
  const isZeroDec = ZERO_DECIMAL_CURRENCIES.has(code);
  const absVal = Math.abs(amount);
  const formatted = new Intl.NumberFormat('es-CL', {
    minimumFractionDigits: isZeroDec ? 0 : 2,
    maximumFractionDigits: isZeroDec ? 0 : 2,
  }).format(isZeroDec ? Math.round(absVal) : round2(absVal));

  const prefix = code === 'EUR' ? '€' : '$';
  const sign = amount < 0 ? '-' : '';
  return `${sign}${prefix}${formatted} ${code}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
