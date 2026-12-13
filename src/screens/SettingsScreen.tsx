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
import { COLORS, MAX_CONTENT_WIDTH } from '../theme/colors';
import { getUserInitials } from '../utils/calculations';

export function SettingsScreen() {
  const {
    user,
    monthlyBudget,
    syncing,
    refreshDashboard,
    updateMonthlyBudget,
    logout,
  } = useFinance();

  const [budgetInput, setBudgetInput] = useState(
    monthlyBudget > 0 ? String(monthlyBudget) : ''
  );
  const [budgetMsg, setBudgetMsg] = useState('');

  const handleSaveBudget = async () => {
    const parsed = Number(budgetInput.replace(/,/g, '.'));
    const clean = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    await updateMonthlyBudget(clean);
    setBudgetMsg('Presupuesto mensual actualizado.');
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
                <Text style={styles.syncBtnText}>Actualizar datos</Text>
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
              Meta máxima de egresos para los indicadores de consumo en tu Resumen ({user?.moneda || 'CLP'}).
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
            <View style={styles.securityHeader}>
              <Ionicons name="shield-checkmark-outline" size={20} color={COLORS.primary} />
              <Text style={styles.cardTitleInline}>Privacidad y seguridad</Text>
            </View>
            <Text style={styles.securityText}>
              Tu sesión y tus movimientos financieros están protegidos con credenciales cifradas. Puedes cerrar sesión en cualquier momento desde esta pantalla.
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
  cardTitleInline: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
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
  primaryBtnText: {
    color: COLORS.onPrimaryContainer,
    fontSize: 13,
    fontWeight: '700',
  },
  disabledBtn: {
    opacity: 0.65,
  },
  securityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  securityText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
});
