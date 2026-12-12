import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createLoan as apiCreateLoan,
  createMovement as apiCreateMovement,
  deleteLoan as apiDeleteLoan,
  deleteMovement as apiDeleteMovement,
  fetchDashboard,
  loginUser,
  payLoan as apiPayLoan,
  registerUser,
  resolveBackendMode,
} from '../services/api';
import {
  getMonthlyBudget,
  getSessionToken,
  getSpreadsheetId,
  setMonthlyBudget as persistMonthlyBudget,
  setSessionToken,
  setSheetsApiUrl as persistSheetsApiUrl,
} from '../services/config';
import {
  BackendMode,
  CreateLoanInput,
  CreateMovementInput,
  DashboardSummary,
  Loan,
  LoanPayment,
  Movement,
  PayLoanInput,
  User,
} from '../types/finance';

const EMPTY_SUMMARY: DashboardSummary = {
  totalIngresos: 0,
  totalEgresos: 0,
  saldoActual: 0,
  deudaTotalPrestamos: 0,
  totalPagadoPrestamos: 0,
  prestamosActivos: 0,
};

interface FinanceContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  syncing: boolean;
  backendMode: BackendMode;
  sheetsApiUrl: string;
  spreadsheetId: string;
  monthlyBudget: number;
  summary: DashboardSummary;
  movimientos: Movement[];
  prestamos: Loan[];
  pagosPrestamos: LoanPayment[];
  login: (email: string, password: string) => Promise<void>;
  register: (nombre: string, email: string, password: string, moneda: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshDashboard: () => Promise<void>;
  addMovement: (input: CreateMovementInput) => Promise<void>;
  removeMovement: (id: string) => Promise<void>;
  addLoan: (input: CreateLoanInput) => Promise<void>;
  payLoan: (input: PayLoanInput) => Promise<void>;
  removeLoan: (id: string) => Promise<void>;
  updateSheetsApiUrl: (url: string) => Promise<void>;
  updateMonthlyBudget: (amount: number) => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | undefined>(undefined);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [backendMode, setBackendMode] = useState<BackendMode>('local');
  const [sheetsApiUrl, setSheetsApiUrlState] = useState('');
  const [spreadsheetId, setSpreadsheetId] = useState('');
  const [monthlyBudget, setMonthlyBudgetState] = useState(0);
  const [summary, setSummary] = useState<DashboardSummary>(EMPTY_SUMMARY);
  const [movimientos, setMovimientos] = useState<Movement[]>([]);
  const [prestamos, setPrestamos] = useState<Loan[]>([]);
  const [pagosPrestamos, setPagosPrestamos] = useState<LoanPayment[]>([]);

  const applyDashboard = useCallback(
    (data: {
      user: User;
      summary: DashboardSummary;
      movimientos: Movement[];
      prestamos: Loan[];
      pagosPrestamos: LoanPayment[];
    }) => {
      setUser(data.user);
      setSummary(data.summary);
      setMovimientos(data.movimientos);
      setPrestamos(data.prestamos);
      setPagosPrestamos(data.pagosPrestamos);
    },
    []
  );

  const clearSessionState = useCallback(() => {
    setUser(null);
    setToken(null);
    setSummary(EMPTY_SUMMARY);
    setMovimientos([]);
    setPrestamos([]);
    setPagosPrestamos([]);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [{ mode, apiUrl }, savedToken, sheetId, savedBudget] = await Promise.all([
          resolveBackendMode(),
          getSessionToken(),
          getSpreadsheetId(),
          getMonthlyBudget(),
        ]);
        if (!active) return;

        setBackendMode(mode);
        setSheetsApiUrlState(apiUrl);
        setSpreadsheetId(sheetId);
        setMonthlyBudgetState(savedBudget);

        if (savedToken) {
          try {
            const data = await fetchDashboard(savedToken);
            if (!active) return;
            setToken(savedToken);
            applyDashboard(data);
          } catch {
            await setSessionToken(null);
            if (active) clearSessionState();
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [applyDashboard, clearSessionState]);

  const refreshDashboard = useCallback(async () => {
    if (!token) return;
    setSyncing(true);
    try {
      const data = await fetchDashboard(token);
      applyDashboard(data);
    } finally {
      setSyncing(false);
    }
  }, [token, applyDashboard]);

  const login = useCallback(
    async (email: string, password: string) => {
      const auth = await loginUser({ email, password });
      await setSessionToken(auth.token);
      setToken(auth.token);
      const data = await fetchDashboard(auth.token);
      applyDashboard(data);
    },
    [applyDashboard]
  );

  const register = useCallback(
    async (nombre: string, email: string, password: string, moneda: string) => {
      const auth = await registerUser({ nombre, email, password, moneda });
      await setSessionToken(auth.token);
      setToken(auth.token);
      const data = await fetchDashboard(auth.token);
      applyDashboard(data);
    },
    [applyDashboard]
  );

  const logout = useCallback(async () => {
    await setSessionToken(null);
    clearSessionState();
  }, [clearSessionState]);

  const addMovement = useCallback(
    async (input: CreateMovementInput) => {
      if (!token) throw new Error('Sesión no iniciada');
      setSyncing(true);
      try {
        await apiCreateMovement(token, input);
        const data = await fetchDashboard(token);
        applyDashboard(data);
      } finally {
        setSyncing(false);
      }
    },
    [token, applyDashboard]
  );

  const removeMovement = useCallback(
    async (id: string) => {
      if (!token) throw new Error('Sesión no iniciada');
      setSyncing(true);
      try {
        await apiDeleteMovement(token, id);
        const data = await fetchDashboard(token);
        applyDashboard(data);
      } finally {
        setSyncing(false);
      }
    },
    [token, applyDashboard]
  );

  const addLoan = useCallback(
    async (input: CreateLoanInput) => {
      if (!token) throw new Error('Sesión no iniciada');
      setSyncing(true);
      try {
        await apiCreateLoan(token, input);
        const data = await fetchDashboard(token);
        applyDashboard(data);
      } finally {
        setSyncing(false);
      }
    },
    [token, applyDashboard]
  );

  const payLoan = useCallback(
    async (input: PayLoanInput) => {
      if (!token) throw new Error('Sesión no iniciada');
      setSyncing(true);
      try {
        await apiPayLoan(token, input);
        const data = await fetchDashboard(token);
        applyDashboard(data);
      } finally {
        setSyncing(false);
      }
    },
    [token, applyDashboard]
  );

  const removeLoan = useCallback(
    async (id: string) => {
      if (!token) throw new Error('Sesión no iniciada');
      setSyncing(true);
      try {
        await apiDeleteLoan(token, id);
        const data = await fetchDashboard(token);
        applyDashboard(data);
      } finally {
        setSyncing(false);
      }
    },
    [token, applyDashboard]
  );

  const updateSheetsApiUrl = useCallback(
    async (url: string) => {
      await persistSheetsApiUrl(url);
      const { mode, apiUrl } = await resolveBackendMode();
      setBackendMode(mode);
      setSheetsApiUrlState(apiUrl);
      await setSessionToken(null);
      clearSessionState();
    },
    [clearSessionState]
  );

  const updateMonthlyBudget = useCallback(async (amount: number) => {
    const clean = Number.isFinite(amount) && amount >= 0 ? amount : 0;
    await persistMonthlyBudget(clean);
    setMonthlyBudgetState(clean);
  }, []);

  return (
    <FinanceContext.Provider
      value={{
        user,
        token,
        loading,
        syncing,
        backendMode,
        sheetsApiUrl,
        spreadsheetId,
        monthlyBudget,
        summary,
        movimientos,
        prestamos,
        pagosPrestamos,
        login,
        register,
        logout,
        refreshDashboard,
        addMovement,
        removeMovement,
        addLoan,
        payLoan,
        removeLoan,
        updateSheetsApiUrl,
        updateMonthlyBudget,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
}

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance debe usarse dentro de FinanceProvider');
  }
  return ctx;
}
