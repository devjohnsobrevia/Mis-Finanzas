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

export interface ExpenseCategoryConsumption {
  categoria: string;
  total: number;
  porcentaje: number;
  cantidad: number;
}

export interface ExpenseConsumptionReport {
  totalGastos: number;
  porcentajeSobreIngresos: number | null;
  cantidadGastos: number;
  categorias: ExpenseCategoryConsumption[];
}

export function computeExpenseConsumption(
  movimientos: Movement[],
  totalIngresos: number
): ExpenseConsumptionReport {
  const grouped = new Map<string, { total: number; cantidad: number }>();
  let totalGastos = 0;
  let cantidadGastos = 0;

  for (const mov of movimientos) {
    if (mov.tipo !== 'egreso') continue;
    const amount = Number(mov.monto || 0);
    if (amount <= 0) continue;
    const cat = mov.categoria || 'Otros gastos';
    const current = grouped.get(cat) || { total: 0, cantidad: 0 };
    grouped.set(cat, {
      total: round2(current.total + amount),
      cantidad: current.cantidad + 1,
    });
    totalGastos += amount;
    cantidadGastos += 1;
  }

  const roundedTotal = round2(totalGastos);
  const porcentajeSobreIngresos =
    totalIngresos > 0 ? round2((roundedTotal / totalIngresos) * 100) : null;

  if (roundedTotal <= 0) {
    return {
      totalGastos: 0,
      porcentajeSobreIngresos,
      cantidadGastos: 0,
      categorias: [],
    };
  }

  const categorias = Array.from(grouped.entries())
    .map(([categoria, stats]) => ({
      categoria,
      total: stats.total,
      porcentaje: round2((stats.total / roundedTotal) * 100),
      cantidad: stats.cantidad,
    }))
    .sort((a, b) => b.total - a.total);

  return {
    totalGastos: roundedTotal,
    porcentajeSobreIngresos,
    cantidadGastos,
    categorias,
  };
}

export interface ExpenseCurvePoint {
  label: string;
  gastoTramo: number;
  acumulado: number;
}

export function computeCumulativeExpenseCurve(
  movimientos: Movement[]
): ExpenseCurvePoint[] {
  const buckets = [
    { label: '1-5', gastoTramo: 0 },
    { label: '6-10', gastoTramo: 0 },
    { label: '11-15', gastoTramo: 0 },
    { label: '16-20', gastoTramo: 0 },
    { label: '21-25', gastoTramo: 0 },
    { label: '26-31', gastoTramo: 0 },
  ];

  for (const mov of movimientos) {
    if (mov.tipo !== 'egreso') continue;
    const day = Number(String(mov.fecha || '').slice(8, 10));
    if (!Number.isFinite(day) || day < 1) continue;
    const amount = Number(mov.monto || 0);
    if (amount <= 0) continue;

    const idx = Math.min(5, Math.floor((day - 1) / 5));
    buckets[idx].gastoTramo = round2(buckets[idx].gastoTramo + amount);
  }

  let running = 0;
  return buckets.map((bucket) => {
    running = round2(running + bucket.gastoTramo);
    return {
      label: bucket.label,
      gastoTramo: bucket.gastoTramo,
      acumulado: running,
    };
  });
}

export interface DonutSegment {
  key: string;
  color: string;
  percentage: number;
  dashLength: number;
  dashOffset: number;
  circumference: number;
}

export function computeDonutSegments(
  items: { key: string; value: number; color: string }[],
  radius: number,
  gapPx = 3.5
): DonutSegment[] {
  const circumference = 2 * Math.PI * radius;
  const valid = items.filter((item) => Number(item.value) > 0);
  const total = valid.reduce((acc, item) => acc + Number(item.value), 0);

  if (valid.length === 0 || total <= 0 || radius <= 0) {
    return [];
  }

  if (valid.length === 1) {
    return [
      {
        key: valid[0].key,
        color: valid[0].color,
        percentage: 100,
        dashLength: circumference,
        dashOffset: 0,
        circumference,
      },
    ];
  }

  const totalGap = Math.min(circumference * 0.35, gapPx * valid.length);
  const actualGap = totalGap / valid.length;
  const usable = Math.max(1, circumference - totalGap);

  let offset = 0;
  return valid.map((item) => {
    const ratio = Number(item.value) / total;
    const dashLength = Math.max(2, ratio * usable);
    const segment: DonutSegment = {
      key: item.key,
      color: item.color,
      percentage: round2(ratio * 100),
      dashLength,
      dashOffset: offset,
      circumference,
    };
    offset += dashLength + actualGap;
    return segment;
  });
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
