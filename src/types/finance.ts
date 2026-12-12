export type MovementType = 'ingreso' | 'egreso';

export type LoanStatus = 'activo' | 'pagado';

export type BackendMode = 'sheets' | 'local';

export interface User {
  id: string;
  nombre: string;
  email: string;
  moneda: string;
  creado_en: string;
}

export interface Movement {
  id: string;
  usuario_id: string;
  tipo: MovementType;
  categoria: string;
  monto: number;
  descripcion: string;
  fecha: string;
  prestamo_id: string;
  creado_en: string;
}

export interface Loan {
  id: string;
  usuario_id: string;
  nombre: string;
  entidad: string;
  saldo_pendiente: number;
  monto_total: number;
  cuota_mensual: number;
  cuotas_totales: number;
  cuotas_pagadas: number;
  estado: LoanStatus;
  dia_pago: number;
  creado_en: string;
}

export interface LoanPayment {
  id: string;
  usuario_id: string;
  prestamo_id: string;
  monto: number;
  fecha: string;
  nota: string;
  creado_en: string;
}

export interface DashboardSummary {
  totalIngresos: number;
  totalEgresos: number;
  saldoActual: number;
  deudaTotalPrestamos: number;
  totalPagadoPrestamos: number;
  prestamosActivos: number;
}

export interface DashboardData {
  user: User;
  summary: DashboardSummary;
  movimientos: Movement[];
  prestamos: Loan[];
  pagosPrestamos: LoanPayment[];
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface HealthResponse {
  ok: boolean;
  spreadsheetName?: string;
  spreadsheetId?: string;
  tabs?: string[];
  error?: string;
}

export interface CreateMovementInput {
  tipo: MovementType;
  categoria: string;
  monto: number;
  descripcion: string;
  fecha: string;
  prestamo_id?: string;
}

export interface CreateLoanInput {
  nombre: string;
  entidad: string;
  monto_total: number;
  saldo_pendiente?: number;
  cuota_mensual: number;
  cuotas_totales: number;
  cuotas_pagadas?: number;
  dia_pago: number;
}

export interface PayLoanInput {
  prestamo_id: string;
  monto: number;
  fecha: string;
  nota?: string;
  registrar_egreso?: boolean;
}

export const INCOME_CATEGORIES = [
  'Sueldo',
  'Freelance',
  'Negocio',
  'Inversiones',
  'Reembolso',
  'Otros ingresos',
] as const;

export const EXPENSE_CATEGORIES = [
  'Alimentación',
  'Vivienda',
  'Transporte',
  'Servicios',
  'Salud',
  'Educación',
  'Entretenimiento',
  'Pago de préstamo',
  'Otros gastos',
] as const;

export const CURRENCIES = [
  { code: 'CLP', label: 'Peso Chileno (CLP)' },
  { code: 'USD', label: 'Dólar (USD)' },
  { code: 'MXN', label: 'Peso Mexicano (MXN)' },
  { code: 'EUR', label: 'Euro (EUR)' },
  { code: 'COP', label: 'Peso Colombiano (COP)' },
  { code: 'ARS', label: 'Peso Argentino (ARS)' },
  { code: 'PEN', label: 'Sol Peruano (PEN)' },
] as const;
