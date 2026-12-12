import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFinance } from '../context/FinanceContext';
import { testSheetsConnection } from '../services/api';
import { COLORS, MAX_CONTENT_WIDTH } from '../theme/colors';
import { getUserInitials } from '../utils/calculations';

export function SettingsScreen() {
  const {
    user,
    backendMode,
    sheetsApiUrl,
    spreadsheetId,
    monthlyBudget,
    syncing,
    refreshDashboard,
    updateSheetsApiUrl,
    updateMonthlyBudget,
    logout,
  } = useFinance();

  const [urlInput, setUrlInput] = useState(sheetsApiUrl);
  const [budgetInput, setBudgetInput] = useState(
    monthlyBudget > 0 ? String(monthlyBudget) : ''
  );
  const [budgetMsg, setBudgetMsg] = useState('');

  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [statusError, setStatusError] = useState(false);

  const handleSaveBudget = async () => {
    const parsed = Number(budgetInput.replace(/,/g, '.'));
    const clean = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    await updateMonthlyBudget(clean);
    setBudgetMsg('Presupuesto mensual actualizado.');
  };

  const handleTest = async () => {
    setTesting(true);
    setStatusMsg('');
    setStatusError(false);
    try {
      const res = await testSheetsConnection(urlInput);
      setStatusMsg(
        `Conexión exitosa con "${res.spreadsheetName || 'Google Sheet'}" (${(res.tabs || []).join(', ')}).`
      );
    } catch (err) {
      setStatusError(true);
      setStatusMsg(err instanceof Error ? err.message : 'Error al probar conexión.');
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setStatusMsg('');
    setStatusError(false);
    try {
      await updateSheetsApiUrl(urlInput.trim());
      setStatusMsg('Configuración guardada. Inicia sesión en el modo seleccionado.');
    } catch (err) {
      setStatusError(true);
      setStatusMsg(err instanceof Error ? err.message : 'No se pudo guardar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.shell}>
          <Text style={styles.title}>Ajustes</Text>

          <View style={styles.card}>
            <View style={styles.profileRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {getUserInitials(user?.nombre || 'Usuario')}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.userName}>{user?.nombre}</Text>
                <Text style={styles.userEmail}>{user?.email}</Text>
                <Text style={styles.userCurrency}>Moneda: {user?.moneda || 'CLP'}</Text>
              </View>
            </View>

            <View style={styles.profileActions}>
              <Pressable
                style={[styles.syncBtn, syncing && styles.disabledBtn]}
                onPress={refreshDashboard}
                disabled={syncing}
              >
                {syncing ? (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                ) : (
                  <Ionicons name="refresh-outline" size={18} color={COLORS.primary} />
                )}
                <Text style={styles.syncBtnText}>Sincronizar ahora</Text>
              </Pressable>

              <Pressable style={styles.logoutBtn} onPress={logout}>
                <Ionicons name="log-out-outline" size={18} color={COLORS.expense} />
                <Text style={styles.logoutBtnText}>Cerrar sesión</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Presupuesto mensual</Text>
            <Text style={styles.helperText}>
              Meta máxima de egresos para el indicador de la pantalla Resumen ({user?.moneda || 'CLP'}).
            </Text>
            <View style={styles.budgetRow}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={budgetInput}
                onChangeText={setBudgetInput}
                placeholder="Ej: 500000"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="decimal-pad"
              />
              <Pressable style={styles.budgetBtn} onPress={handleSaveBudget}>
                <Text style={styles.primaryBtnText}>Guardar</Text>
              </Pressable>
            </View>
            {budgetMsg ? <Text style={styles.budgetMsg}>{budgetMsg}</Text> : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Backend en Google Sheets</Text>
            <Text style={styles.modeTag}>
              Modo actual: {backendMode === 'sheets' ? 'Google Sheets (Nube)' : 'Local (Offline)'}
            </Text>

            <Text style={styles.label}>ID del Google Sheet</Text>
            <View style={styles.readOnlyBox}>
              <Text selectable style={styles.readOnlyText}>
                {spreadsheetId}
              </Text>
            </View>

            <Text style={styles.label}>URL de Google Apps Script (/exec)</Text>
            <TextInput
              style={styles.input}
              value={urlInput}
              onChangeText={setUrlInput}
              placeholder="https://script.google.com/macros/s/.../exec"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
            />

            {statusMsg ? (
              <Text
                style={[
                  styles.statusText,
                  { color: statusError ? COLORS.expense : COLORS.primary },
                ]}
              >
                {statusMsg}
              </Text>
            ) : null}

            <View style={styles.btnRow}>
              <Pressable
                style={[styles.secondaryBtn, testing && styles.disabledBtn]}
                onPress={handleTest}
                disabled={testing}
              >
                <Text style={styles.secondaryBtnText}>Probar conexión</Text>
              </Pressable>
              <Pressable
                style={[styles.primaryBtn, saving && styles.disabledBtn]}
                onPress={handleSave}
                disabled={saving}
              >
                <Text style={styles.primaryBtnText}>Guardar URL</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Cómo activar Google Sheets en 4 pasos</Text>
            <Text style={styles.stepText}>
              1. Abre tu hoja de Google Sheets y entra a Extensiones → Apps Script.
            </Text>
            <Text style={styles.stepText}>
              2. Copia el contenido de backend/Code.gs y pégalo reemplazando el código actual.
            </Text>
            <Text style={styles.stepText}>
              3. Pulsa Implementar → Nueva implementación → Aplicación web (Ejecutar como: Yo; Quién tiene acceso: Cualquier persona).
            </Text>
            <Text style={styles.stepText}>
              4. Copia la URL /exec generada, pégala arriba, pulsa "Probar conexión" y luego "Guardar URL".
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 112,
    alignItems: 'center',
  },
  shell: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    gap: 14,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 14,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.surfaceHigh,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: COLORS.primary,
    fontSize: 18,
    fontWeight: '700',
  },
  userName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  userEmail: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  userCurrency: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primary,
    marginTop: 2,
  },
  profileActions: {
    flexDirection: 'row',
    gap: 10,
  },
  syncBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceHigh,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 11,
    borderRadius: 12,
  },
  syncBtnText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  logoutBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.errorContainer,
    paddingVertical: 11,
    borderRadius: 12,
  },
  logoutBtnText: {
    color: COLORS.error,
    fontSize: 13,
    fontWeight: '700',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 6,
  },
  helperText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 10,
  },
  budgetRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  budgetBtn: {
    backgroundColor: COLORS.primaryContainer,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
  },
  budgetMsg: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primary,
    marginTop: 8,
  },
  modeTag: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.secondary,
    marginBottom: 10,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 6,
    marginTop: 8,
  },
  readOnlyBox: {
    backgroundColor: COLORS.surfaceContainer,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 10,
  },
  readOnlyText: {
    fontSize: 12,
    color: COLORS.text,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.surfaceContainer,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 10,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: COLORS.surfaceHigh,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: COLORS.primaryContainer,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: COLORS.onPrimaryContainer,
    fontSize: 13,
    fontWeight: '700',
  },
  disabledBtn: {
    opacity: 0.65,
  },
  stepText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
    marginTop: 6,
  },
});
