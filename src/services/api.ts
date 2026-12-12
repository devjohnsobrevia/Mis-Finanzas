import {
  AuthResponse,
  BackendMode,
  CreateLoanInput,
  CreateMovementInput,
  DashboardData,
  HealthResponse,
  Loan,
  LoanPayment,
  Movement,
  PayLoanInput,
} from '../types/finance';
import { getSheetsApiUrl, isValidAppsScriptUrl } from './config';
import {
  localCreateLoan,
  localCreateMovement,
  localDeleteLoan,
  localDeleteMovement,
  localGetDashboard,
  localLogin,
  localPayLoan,
  localRegister,
} from './localStore';

const REQUEST_TIMEOUT_MS = 15000;

interface ApiEnvelope {
  ok: boolean;
  error?: string;
}

async function postToSheets<T extends ApiEnvelope>(
  apiUrl: string,
  action: string,
  token: string | null,
  payload?: unknown
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action,
        token: token || '',
        payload: payload || {},
      }),
      signal: controller.signal,
    });

    const text = await response.text();
    let data: T;
    try {
      data = JSON.parse(text) as T;
    } catch {
      throw new Error(
        'Respuesta inválida de Google Apps Script. Verifica que la Web App esté desplegada con acceso "Cualquier persona".'
      );
    }

    if (!response.ok || !data.ok) {
      throw new Error(data.error || `Error del servidor (${response.status})`);
    }

    return data;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Tiempo de espera agotado al conectar con Google Sheets.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function resolveBackendMode(): Promise<{ mode: BackendMode; apiUrl: string }> {
  const apiUrl = await getSheetsApiUrl();
  if (apiUrl && isValidAppsScriptUrl(apiUrl)) {
    return { mode: 'sheets', apiUrl };
  }
  return { mode: 'local', apiUrl: '' };
}

export async function testSheetsConnection(url: string): Promise<HealthResponse> {
  const trimmed = url.trim();
  if (!isValidAppsScriptUrl(trimmed)) {
    throw new Error('La URL debe empezar con https://script.google.com/.../exec');
  }
  return postToSheets<HealthResponse & ApiEnvelope>(trimmed, 'health', null);
}

export async function registerUser(payload: {
  nombre: string;
  email: string;
  password: string;
  moneda: string;
}): Promise<AuthResponse> {
  const { mode, apiUrl } = await resolveBackendMode();
  if (mode === 'sheets') {
    const res = await postToSheets<AuthResponse & ApiEnvelope>(apiUrl, 'register', null, payload);
    return { token: res.token, user: res.user };
  }
  return localRegister(payload);
}

export async function loginUser(payload: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const { mode, apiUrl } = await resolveBackendMode();
  if (mode === 'sheets') {
    const res = await postToSheets<AuthResponse & ApiEnvelope>(apiUrl, 'login', null, payload);
    return { token: res.token, user: res.user };
  }
  return localLogin(payload);
}

export async function fetchDashboard(token: string): Promise<DashboardData> {
  const { mode, apiUrl } = await resolveBackendMode();
  if (mode === 'sheets') {
    const res = await postToSheets<DashboardData & ApiEnvelope>(apiUrl, 'getDashboard', token);
    return {
      user: res.user,
      summary: res.summary,
      movimientos: res.movimientos,
      prestamos: res.prestamos,
      pagosPrestamos: res.pagosPrestamos,
    };
  }
  return localGetDashboard(token);
}

export async function createMovement(
  token: string,
  input: CreateMovementInput
): Promise<Movement> {
  const { mode, apiUrl } = await resolveBackendMode();
  if (mode === 'sheets') {
    const res = await postToSheets<{ movimiento: Movement } & ApiEnvelope>(
      apiUrl,
      'createMovement',
      token,
      input
    );
    return res.movimiento;
  }
  return localCreateMovement(token, input);
}

export async function deleteMovement(token: string, id: string): Promise<void> {
  const { mode, apiUrl } = await resolveBackendMode();
  if (mode === 'sheets') {
    await postToSheets<ApiEnvelope>(apiUrl, 'deleteMovement', token, { id });
    return;
  }
  await localDeleteMovement(token, id);
}

export async function createLoan(token: string, input: CreateLoanInput): Promise<Loan> {
  const { mode, apiUrl } = await resolveBackendMode();
  if (mode === 'sheets') {
    const res = await postToSheets<{ prestamo: Loan } & ApiEnvelope>(
      apiUrl,
      'createLoan',
      token,
      input
    );
    return res.prestamo;
  }
  return localCreateLoan(token, input);
}

export async function payLoan(
  token: string,
  input: PayLoanInput
): Promise<{ pago: LoanPayment; prestamo: Loan; movimiento: Movement | null }> {
  const { mode, apiUrl } = await resolveBackendMode();
  if (mode === 'sheets') {
    const res = await postToSheets<
      { pago: LoanPayment; prestamo: Loan; movimiento: Movement | null } & ApiEnvelope
    >(apiUrl, 'payLoan', token, input);
    return {
      pago: res.pago,
      prestamo: res.prestamo,
      movimiento: res.movimiento,
    };
  }
  return localPayLoan(token, input);
}

export async function deleteLoan(token: string, id: string): Promise<void> {
  const { mode, apiUrl } = await resolveBackendMode();
  if (mode === 'sheets') {
    await postToSheets<ApiEnvelope>(apiUrl, 'deleteLoan', token, { id });
    return;
  }
  await localDeleteLoan(token, id);
}
