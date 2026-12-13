import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyLoanPaymentCalculation,
  computeCategoryBreakdown,
  computeCumulativeExpenseCurve,
  computeDashboardSummary,
  computeDonutSegments,
  computeExpenseConsumption,
  computeSavingsRate,
  computeWeeklyFlow,
  filterMovementsByMonth,
  formatMonthLabel,
  getUserInitials,
} from '../utils/calculations.ts';
import { sha256Hex } from '../utils/hash.ts';
import type { Loan, LoanPayment, Movement } from '../types/finance.ts';

test('sha256Hex matches standard FIPS 180-4 test vectors', () => {
  assert.equal(
    sha256Hex(''),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
  );
  assert.equal(
    sha256Hex('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );
});

test('computeDashboardSummary aggregates income, expenses, balance, and active loans', () => {
  const movimientos: Movement[] = [
    {
      id: 'm1',
      usuario_id: 'u1',
      tipo: 'ingreso',
      categoria: 'Sueldo',
      monto: 1200000,
      descripcion: 'Sueldo mensual',
      fecha: '2026-12-01',
      prestamo_id: '',
      creado_en: '2026-12-01T10:00:00Z',
    },
    {
      id: 'm2',
      usuario_id: 'u1',
      tipo: 'egreso',
      categoria: 'Vivienda',
      monto: 450000,
      descripcion: 'Arriendo',
      fecha: '2026-12-03',
      prestamo_id: '',
      creado_en: '2026-12-03T10:00:00Z',
    },
    {
      id: 'm3',
      usuario_id: 'u1',
      tipo: 'egreso',
      categoria: 'Pago de préstamo',
      monto: 150000,
      descripcion: 'Cuota',
      fecha: '2026-12-05',
      prestamo_id: 'l1',
      creado_en: '2026-12-05T10:00:00Z',
    },
  ];

  const prestamos: Loan[] = [
    {
      id: 'l1',
      usuario_id: 'u1',
      nombre: 'Crédito Auto',
      entidad: 'Banco A',
      saldo_pendiente: 850000,
      monto_total: 1000000,
      cuota_mensual: 150000,
      cuotas_totales: 12,
      cuotas_pagadas: 1,
      estado: 'activo',
      dia_pago: 5,
      creado_en: '2026-11-01T10:00:00Z',
    },
    {
      id: 'l2',
      usuario_id: 'u1',
      nombre: 'Préstamo Saldado',
      entidad: 'Banco B',
      saldo_pendiente: 0,
      monto_total: 200000,
      cuota_mensual: 50000,
      cuotas_totales: 4,
      cuotas_pagadas: 4,
      estado: 'pagado',
      dia_pago: 10,
      creado_en: '2026-10-01T10:00:00Z',
    },
  ];

  const pagos: LoanPayment[] = [
    {
      id: 'p1',
      usuario_id: 'u1',
      prestamo_id: 'l1',
      monto: 150000,
      fecha: '2026-12-05',
      nota: 'Cuota 1',
      creado_en: '2026-12-05T10:00:00Z',
    },
  ];

  const summary = computeDashboardSummary(movimientos, prestamos, pagos);
  assert.equal(summary.totalIngresos, 1200000);
  assert.equal(summary.totalEgresos, 600000);
  assert.equal(summary.saldoActual, 600000);
  assert.equal(summary.deudaTotalPrestamos, 850000);
  assert.equal(summary.totalPagadoPrestamos, 150000);
  assert.equal(summary.prestamosActivos, 1);
});

test('computeCategoryBreakdown calculates totals and percentages sorted descending', () => {
  const movimientos: Movement[] = [
    {
      id: 'm1',
      usuario_id: 'u1',
      tipo: 'egreso',
      categoria: 'Alimentación',
      monto: 100,
      descripcion: '',
      fecha: '2026-12-01',
      prestamo_id: '',
      creado_en: '',
    },
    {
      id: 'm2',
      usuario_id: 'u1',
      tipo: 'egreso',
      categoria: 'Vivienda',
      monto: 300,
      descripcion: '',
      fecha: '2026-12-01',
      prestamo_id: '',
      creado_en: '',
    },
    {
      id: 'm3',
      usuario_id: 'u1',
      tipo: 'ingreso',
      categoria: 'Sueldo',
      monto: 500,
      descripcion: '',
      fecha: '2026-12-01',
      prestamo_id: '',
      creado_en: '',
    },
  ];

  const breakdown = computeCategoryBreakdown(movimientos, 'egreso');
  assert.equal(breakdown.length, 2);
  assert.deepEqual(breakdown[0], { categoria: 'Vivienda', total: 300, porcentaje: 75 });
  assert.deepEqual(breakdown[1], { categoria: 'Alimentación', total: 100, porcentaje: 25 });
});

test('applyLoanPaymentCalculation handles partial, exact, and overpayments', () => {
  const baseLoan: Loan = {
    id: 'l1',
    usuario_id: 'u1',
    nombre: 'Personal',
    entidad: 'Banco',
    saldo_pendiente: 300,
    monto_total: 500,
    cuota_mensual: 100,
    cuotas_totales: 5,
    cuotas_pagadas: 2,
    estado: 'activo',
    dia_pago: 5,
    creado_en: '',
  };

  assert.deepEqual(applyLoanPaymentCalculation(baseLoan, 100), {
    saldo_pendiente: 200,
    cuotas_pagadas: 3,
    estado: 'activo',
  });

  assert.deepEqual(applyLoanPaymentCalculation(baseLoan, 300), {
    saldo_pendiente: 0,
    cuotas_pagadas: 3,
    estado: 'pagado',
  });

  assert.deepEqual(applyLoanPaymentCalculation(baseLoan, 450), {
    saldo_pendiente: 0,
    cuotas_pagadas: 3,
    estado: 'pagado',
  });
});

test('monthly helpers filter by month, compute weekly flow, savings rate, labels, and initials', () => {
  const movimientos: Movement[] = [
    {
      id: 'm1',
      usuario_id: 'u1',
      tipo: 'ingreso',
      categoria: 'Sueldo',
      monto: 1000,
      descripcion: '',
      fecha: '2026-12-02',
      prestamo_id: '',
      creado_en: '',
    },
    {
      id: 'm2',
      usuario_id: 'u1',
      tipo: 'egreso',
      categoria: 'Hogar',
      monto: 300,
      descripcion: '',
      fecha: '2026-12-10',
      prestamo_id: '',
      creado_en: '',
    },
    {
      id: 'm3',
      usuario_id: 'u1',
      tipo: 'egreso',
      categoria: 'Servicios',
      monto: 100,
      descripcion: '',
      fecha: '2026-12-25',
      prestamo_id: '',
      creado_en: '',
    },
    {
      id: 'm4',
      usuario_id: 'u1',
      tipo: 'ingreso',
      categoria: 'Bono',
      monto: 500,
      descripcion: '',
      fecha: '2026-11-15',
      prestamo_id: '',
      creado_en: '',
    },
  ];

  const decMovs = filterMovementsByMonth(movimientos, 2026, 11);
  assert.equal(decMovs.length, 3);

  const flow = computeWeeklyFlow(decMovs);
  assert.deepEqual(flow, [
    { label: 'Sem 1', ingresos: 1000, egresos: 0 },
    { label: 'Sem 2', ingresos: 0, egresos: 300 },
    { label: 'Sem 3', ingresos: 0, egresos: 0 },
    { label: 'Sem 4', ingresos: 0, egresos: 100 },
  ]);

  assert.equal(computeSavingsRate(1000, 400), 60);
  assert.equal(computeSavingsRate(0, 100), 0);
  assert.equal(formatMonthLabel(2026, 11), 'Dic 2026');
  assert.equal(formatMonthLabel(2026, 0), 'Ene 2026');
  assert.equal(getUserInitials('Sofía Mendoza'), 'SM');
  assert.equal(getUserInitials('John'), 'JO');
});

test('expense consumption and cumulative curve compute category shares and 6-bucket accumulation', () => {
  const movimientos: Movement[] = [
    {
      id: 'm1',
      usuario_id: 'u1',
      tipo: 'ingreso',
      categoria: 'Sueldo',
      monto: 1000,
      descripcion: '',
      fecha: '2026-12-01',
      prestamo_id: '',
      creado_en: '',
    },
    {
      id: 'm2',
      usuario_id: 'u1',
      tipo: 'egreso',
      categoria: 'Vivienda',
      monto: 300,
      descripcion: '',
      fecha: '2026-12-04',
      prestamo_id: '',
      creado_en: '',
    },
    {
      id: 'm3',
      usuario_id: 'u1',
      tipo: 'egreso',
      categoria: 'Alimentación',
      monto: 100,
      descripcion: '',
      fecha: '2026-12-12',
      prestamo_id: '',
      creado_en: '',
    },
    {
      id: 'm4',
      usuario_id: 'u1',
      tipo: 'egreso',
      categoria: 'Alimentación',
      monto: 100,
      descripcion: '',
      fecha: '2026-12-27',
      prestamo_id: '',
      creado_en: '',
    },
  ];

  const report = computeExpenseConsumption(movimientos, 1000);
  assert.equal(report.totalGastos, 500);
  assert.equal(report.porcentajeSobreIngresos, 50);
  assert.equal(report.cantidadGastos, 3);
  assert.deepEqual(report.categorias, [
    { categoria: 'Vivienda', total: 300, porcentaje: 60, cantidad: 1 },
    { categoria: 'Alimentación', total: 200, porcentaje: 40, cantidad: 2 },
  ]);

  const curve = computeCumulativeExpenseCurve(movimientos);
  assert.deepEqual(curve, [
    { label: '1-5', gastoTramo: 300, acumulado: 300 },
    { label: '6-10', gastoTramo: 0, acumulado: 300 },
    { label: '11-15', gastoTramo: 100, acumulado: 400 },
    { label: '16-20', gastoTramo: 0, acumulado: 400 },
    { label: '21-25', gastoTramo: 0, acumulado: 400 },
    { label: '26-31', gastoTramo: 100, acumulado: 500 },
  ]);
});

test('computeDonutSegments handles empty, single, and multi-category rings', () => {
  assert.deepEqual(computeDonutSegments([], 50), []);

  const single = computeDonutSegments([{ key: 'Vivienda', value: 450, color: '#7BD0FF' }], 50);
  assert.equal(single.length, 1);
  assert.equal(single[0].percentage, 100);
  assert.ok(Math.abs(single[0].dashLength - 2 * Math.PI * 50) < 1e-6);

  const multi = computeDonutSegments(
    [
      { key: 'Vivienda', value: 50, color: '#7BD0FF' },
      { key: 'Alimentación', value: 30, color: '#00E599' },
      { key: 'Servicios', value: 20, color: '#FFBC68' },
    ],
    50,
    4
  );
  assert.equal(multi.length, 3);
  assert.equal(multi[0].percentage, 50);
  assert.equal(multi[1].percentage, 30);
  assert.equal(multi[2].percentage, 20);
  const sumDash = multi.reduce((acc, s) => acc + s.dashLength, 0);
  assert.ok(Math.abs(sumDash + 12 - 2 * Math.PI * 50) < 1e-6);
});
