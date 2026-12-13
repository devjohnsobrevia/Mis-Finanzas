import AsyncStorage from '@react-native-async-storage/async-storage';

const DEFAULT_API_URL = process.env.EXPO_PUBLIC_SHEETS_API_URL || '';

const KEYS = {
  SESSION_TOKEN: 'appgastos_session_token',
  MONTHLY_BUDGET: 'appgastos_monthly_budget',
};

export function isValidAppsScriptUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && parsed.hostname.endsWith('google.com');
  } catch {
    return false;
  }
}

export async function getSheetsApiUrl(): Promise<string> {
  return DEFAULT_API_URL.trim();
}

export async function getSessionToken(): Promise<string | null> {
  return AsyncStorage.getItem(KEYS.SESSION_TOKEN);
}

export async function setSessionToken(token: string | null): Promise<void> {
  if (!token) {
    await AsyncStorage.removeItem(KEYS.SESSION_TOKEN);
  } else {
    await AsyncStorage.setItem(KEYS.SESSION_TOKEN, token);
  }
}

export async function getMonthlyBudget(): Promise<number> {
  const saved = await AsyncStorage.getItem(KEYS.MONTHLY_BUDGET);
  if (!saved) return 0;
  const parsed = Number(saved);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export async function setMonthlyBudget(amount: number): Promise<void> {
  const clean = Number.isFinite(amount) && amount >= 0 ? amount : 0;
  await AsyncStorage.setItem(KEYS.MONTHLY_BUDGET, String(clean));
}
