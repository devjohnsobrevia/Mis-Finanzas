import AsyncStorage from '@react-native-async-storage/async-storage';

export const DEFAULT_SPREADSHEET_ID =
  process.env.EXPO_PUBLIC_SPREADSHEET_ID || '1mv_peA2u9DMhL-kOqpOcCMeuzNQbSS9lpz64HVLW6h0';

const DEFAULT_API_URL = process.env.EXPO_PUBLIC_SHEETS_API_URL || '';

const KEYS = {
  SHEETS_API_URL: 'appgastos_sheets_api_url',
  SESSION_TOKEN: 'appgastos_session_token',
  SPREADSHEET_ID: 'appgastos_spreadsheet_id',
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
  const saved = await AsyncStorage.getItem(KEYS.SHEETS_API_URL);
  if (saved !== null) {
    return saved.trim();
  }
  return DEFAULT_API_URL.trim();
}

export async function setSheetsApiUrl(url: string): Promise<void> {
  await AsyncStorage.setItem(KEYS.SHEETS_API_URL, url.trim());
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

export async function getSpreadsheetId(): Promise<string> {
  const saved = await AsyncStorage.getItem(KEYS.SPREADSHEET_ID);
  return saved?.trim() || DEFAULT_SPREADSHEET_ID;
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
