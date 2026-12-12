import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AuthResponse,
  CreateLoanInput,
  CreateMovementInput,
  DashboardData,
  Loan,
  LoanPayment,
  Movement,
  PayLoanInput,
  User,
} from '../types/finance';
import {
  applyLoanPaymentCalculation,
  computeDashboardSummary,
  getTodayISO,
  round2,
} from '../utils/calculations';
import { generateId, sha256Hex } from '../utils/hash';

const DB_KEY = 'appgastos_local_db_v1';

interface StoredUser extends User {
  password_hash: string;
  salt: string;
}

interface LocalDatabase {
  users: StoredUser[];
  movements: Movement[];
  loans: Loan[];
  loanPayments: LoanPayment[];
}

const EMPTY_DB: LocalDatabase = {
  users: [],
  movements: [],
  loans: [],
  loanPayments: [],
};

async function readDb(): Promise<LocalDatabase> {
  const raw = await AsyncStorage.getItem(DB_KEY);
  if (!raw) return { ...EMPTY_DB };
  try {
    const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
    return {
      users: parsed.users || [],
      movements: parsed.movements || [],
      loans: parsed.loans || [],
      loanPayments: parsed.loanPayments || [],
    };
  } catch {
    return { ...EMPTY_DB };
  }
}

async function writeDb(db: LocalDatabase): Promise<void> {
  await AsyncStorage.setItem(DB_KEY, JSON.stringify(db));
}

function sanitizeUser(user: StoredUser): User {
  return {
    id: user.id,
    nombre: user.nombre,
    email: user.email,
    moneda: user.moneda,
    creado_en: user.creado_en,
  };
}

function makeLocalToken(userId: string): string {
  return `local_${userId}`;
}

function parseLocalToken(token: string): string {
  if (!token || !token.startsWith('local_')) {
    throw new Error('Sesión local inválida. Inicia sesión nuevamente.');
  }
  return token.slice('local_'.length);
}

function sortByDateDesc<T extends { fecha: string; creado_en: string }>(a: T, b: T): number {
  if (a.fecha !== b.fecha) {
    return a.fecha < b.fecha ? 1 : -1;
  }
  return a.creado_en < b.creado_en ? 1 : -1;
}

export async function localRegister(payload: {
  nombre: string;
  email: string;
  password: string;
  moneda: string;
}): Promise<AuthResponse> {
  const nombre = payload.nombre.trim();
  const email = payload.email.trim().toLowerCase();
  const password = payload.password;
  const moneda = (payload.moneda || 'CLP').trim().toUpperCase();

  if (!nombre) throw new Error('Ingresa tu nombre');
  if (!email || !email.includes('@')) throw new Error('Ingresa un correo válido');
  if (password.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres');

  const db = await readDb();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    throw new Error('Ya existe una cuenta registrada con ese correo');
  }

  const id = generateId('usr');
  const salt = generateId('slt');
  const password_hash = sha256Hex(`${salt}:${password}`);
  const creado_en = new Date().toISOString();

  const newUser: StoredUser = {
    id,
    nombre,
    email,
    moneda,
    creado_en,
    salt,
    password_hash,
  };

  db.users.push(newUser);
  await writeDb(db);

  return {
    token: makeLocalToken(id),
    user: sanitizeUser(newUser),
  };
}

export async function localLogin(payload: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const email = payload.email.trim().toLowerCase();
  const password = payload.password;

  if (!email || !password) {
    throw new Error('Ingresa correo y contraseña');
  }

  const db = await readDb();
  const found = db.users.find((u) => u.email.toLowerCase() === email);
  if (!found) {
    throw new Error('Credenciales inválidas');
  }

  const expected = sha256Hex(`${found.salt}:${password}`);
  if (expected !== found.password_hash) {
    throw new Error('Credenciales inválidas');
  }

  return {
    token: makeLocalToken(found.id),
    user: sanitizeUser(found),
  };
}

export async function localGetDashboard(token: string): Promise<DashboardData> {
  const userId = parseLocalToken(token);
  const db = await readDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) {
    throw new Error('Usuario no encontrado. Inicia sesión nuevamente.');
  }

  const movimientos = db.movements
    .filter((m) => m.usuario_id === userId)
    .sort(sortByDateDesc);
  const prestamos = db.loans
    .filter((l) => l.usuario_id === userId)
    .sort((a, b) => (a.creado_en < b.creado_en ? 1 : -1));
  const pagosPrestamos = db.loanPayments
    .filter((p) => p.usuario_id === userId)
    .sort(sortByDateDesc);

  return {
    user: sanitizeUser(user),
    summary: computeDashboardSummary(movimientos, prestamos, pagosPrestamos),
    movimientos,
    prestamos,
    pagosPrestamos,
  };
}

export async function localCreateMovement(
  token: string,
  input: CreateMovementInput
): Promise<Movement> {
  const userId = parseLocalToken(token);
  const monto = round2(Number(input.monto));
  if (!Number.isFinite(monto) || monto <= 0) {
    throw new Error('El monto debe ser mayor a 0');
  }

  const db = await readDb();
  const mov: Movement = {
    id: generateId('mov'),
    usuario_id: userId,
    tipo: input.tipo,
    categoria: input.categoria.trim() || 'Otros',
    monto,
    descripcion: input.descripcion.trim(),
    fecha: (input.fecha || getTodayISO()).slice(0, 10),
    prestamo_id: input.prestamo_id || '',
    creado_en: new Date().toISOString(),
  };

  db.movements.push(mov);
  await writeDb(db);
  return mov;
}

export async function localDeleteMovement(token: string, id: string): Promise<void> {
  const userId = parseLocalToken(token);
  const db = await readDb();
  const prevLen = db.movements.length;
  db.movements = db.movements.filter((m) => !(m.id === id && m.usuario_id === userId));
  if (db.movements.length === prevLen) {
    throw new Error('Movimiento no encontrado');
  }
  await writeDb(db);
}

export async function localCreateLoan(token: string, input: CreateLoanInput): Promise<Loan> {
  const userId = parseLocalToken(token);
  const montoTotal = round2(Number(input.monto_total));
  const saldoPendiente =
    input.saldo_pendiente !== undefined ? round2(Number(input.saldo_pendiente)) : montoTotal;

  if (!input.nombre.trim()) throw new Error('Ingresa el nombre del préstamo');
  if (!Number.isFinite(montoTotal) || montoTotal <= 0) {
    throw new Error('El monto total debe ser mayor a 0');
  }

  const db = await readDb();
  const loan: Loan = {
    id: generateId('loan'),
    usuario_id: userId,
    nombre: input.nombre.trim(),
    entidad: input.entidad.trim(),
    monto_total: montoTotal,
    saldo_pendiente: Math.max(0, saldoPendiente),
    cuota_mensual: round2(Number(input.cuota_mensual || 0)),
    cuotas_totales: Math.max(1, Math.round(Number(input.cuotas_totales || 1))),
    cuotas_pagadas: Math.max(0, Math.round(Number(input.cuotas_pagadas || 0))),
    estado: saldoPendiente <= 0 ? 'pagado' : 'activo',
    dia_pago: Math.min(31, Math.max(1, Math.round(Number(input.dia_pago || 5)))),
    creado_en: new Date().toISOString(),
  };

  db.loans.push(loan);
  await writeDb(db);
  return loan;
}

export async function localPayLoan(
  token: string,
  input: PayLoanInput
): Promise<{ pago: LoanPayment; prestamo: Loan; movimiento: Movement | null }> {
  const userId = parseLocalToken(token);
  const monto = round2(Number(input.monto));
  if (!Number.isFinite(monto) || monto <= 0) {
    throw new Error('El monto del pago debe ser mayor a 0');
  }

  const db = await readDb();
  const idx = db.loans.findIndex((l) => l.id === input.prestamo_id && l.usuario_id === userId);
  if (idx === -1) {
    throw new Error('Préstamo no encontrado');
  }

  const target = db.loans[idx];
  const updatedFields = applyLoanPaymentCalculation(target, monto);
  const updatedLoan: Loan = { ...target, ...updatedFields };
  db.loans[idx] = updatedLoan;

  const now = new Date().toISOString();
  const fecha = (input.fecha || getTodayISO()).slice(0, 10);
  const nota = (input.nota || '').trim();

  const pago: LoanPayment = {
    id: generateId('pay'),
    usuario_id: userId,
    prestamo_id: target.id,
    monto,
    fecha,
    nota,
    creado_en: now,
  };
  db.loanPayments.push(pago);

  let movimiento: Movement | null = null;
  if (input.registrar_egreso !== false) {
    movimiento = {
      id: generateId('mov'),
      usuario_id: userId,
      tipo: 'egreso',
      categoria: 'Pago de préstamo',
      monto,
      descripcion: nota ? `Pago: ${target.nombre} (${nota})` : `Pago de préstamo: ${target.nombre}`,
      fecha,
      prestamo_id: target.id,
      creado_en: now,
    };
    db.movements.push(movimiento);
  }

  await writeDb(db);
  return { pago, prestamo: updatedLoan, movimiento };
}

export async function localDeleteLoan(token: string, id: string): Promise<void> {
  const userId = parseLocalToken(token);
  const db = await readDb();
  const prevLen = db.loans.length;
  db.loans = db.loans.filter((l) => !(l.id === id && l.usuario_id === userId));
  if (db.loans.length === prevLen) {
    throw new Error('Préstamo no encontrado');
  }
  db.loanPayments = db.loanPayments.filter((p) => !(p.prestamo_id === id && p.usuario_id === userId));
  await writeDb(db);
}
