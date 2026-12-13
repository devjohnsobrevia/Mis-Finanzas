import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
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
import { CURRENCIES } from '../types/finance';

export function AuthScreen() {
  const { login, register } = useFinance();

  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [moneda, setMoneda] = useState('CLP');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleAuth = async () => {
    setError('');
    setSubmitting(true);
    try {
      if (tab === 'login') {
        await login(email, password);
      } else {
        await register(nombre, email, password, moneda);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocurrió un error al autenticar.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.shell}>
            {/* Header Stitch: Logo + Saldo + Edición 2026 */}
            <View style={styles.header}>
              <View style={styles.brandRow}>
                <View style={styles.logoBox}>
                  <Ionicons name="wallet" size={20} color={COLORS.onPrimaryContainer} />
                </View>
                <View>
                  <Text style={styles.brandName}>Saldo</Text>
                  <Text style={styles.brandSub}>Finanzas personales</Text>
                </View>
              </View>

              <View style={styles.editionPill}>
                <Text style={styles.editionPillText}>Edición 2026</Text>
              </View>
            </View>

            {/* Hero Copy */}
            <View style={styles.heroBlock}>
              <Text style={styles.heroTitle}>
                {tab === 'login' ? 'Tu mes financiero en orden' : 'Crea tu cuenta en Saldo'}
              </Text>
              <Text style={styles.heroSub}>
                {tab === 'login'
                  ? 'Ingresa para revisar tus ingresos, egresos, saldo disponible y préstamos.'
                  : 'Regístrate para controlar tus ingresos, egresos, saldo y préstamos.'}
              </Text>
            </View>

            {/* Auth Card */}
            <View style={styles.card}>
              {tab === 'register' ? (
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Nombre completo</Text>
                  <View style={styles.inputWrap}>
                    <Ionicons
                      name="person-outline"
                      size={18}
                      color={COLORS.textSecondary}
                      style={styles.inputIcon}
                    />
                    <TextInput
                      style={styles.input}
                      value={nombre}
                      onChangeText={setNombre}
                      placeholder="Ej. Sofía Mendoza"
                      placeholderTextColor={COLORS.textMuted}
                    />
                  </View>
                </View>
              ) : null}

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Correo electrónico</Text>
                <View style={styles.inputWrap}>
                  <Ionicons
                    name="mail-outline"
                    size={18}
                    color={COLORS.textSecondary}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={setEmail}
                    placeholder="nombre@correo.com"
                    placeholderTextColor={COLORS.textMuted}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <View style={styles.labelRow}>
                  <Text style={styles.label}>Contraseña</Text>
                  <Text style={styles.hintLabel}>Mínimo 6 caracteres</Text>
                </View>
                <View style={styles.inputWrap}>
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color={COLORS.textSecondary}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={[styles.input, styles.passwordInput]}
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Ingresa tu contraseña"
                    placeholderTextColor={COLORS.textMuted}
                    secureTextEntry={!showPassword}
                  />
                  <Pressable
                    onPress={() => setShowPassword((prev) => !prev)}
                    style={styles.eyeBtn}
                    hitSlop={8}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color={COLORS.textSecondary}
                    />
                  </Pressable>
                </View>
              </View>

              {tab === 'register' ? (
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Moneda principal</Text>
                  <View style={styles.currencyRow}>
                    {CURRENCIES.map((c) => {
                      const selected = moneda === c.code;
                      return (
                        <Pressable
                          key={c.code}
                          onPress={() => setMoneda(c.code)}
                          style={[
                            styles.currencyChip,
                            selected && styles.currencyChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.currencyChipText,
                              selected && styles.currencyChipTextActive,
                            ]}
                          >
                            {c.code}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {error ? (
                <View style={styles.feedbackError}>
                  <Ionicons name="alert-circle-outline" size={16} color={COLORS.error} />
                  <Text style={styles.feedbackErrorText}>{error}</Text>
                </View>
              ) : null}

              <Pressable
                style={[styles.primaryBtn, submitting && styles.disabledBtn]}
                onPress={handleAuth}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color={COLORS.onPrimaryContainer} />
                ) : (
                  <Text style={styles.primaryBtnText}>
                    {tab === 'login' ? 'Iniciar sesión' : 'Crear cuenta gratis'}
                  </Text>
                )}
              </Pressable>
            </View>

            {/* Footer */}
            <View style={styles.footer}>
              <View style={styles.footerRow}>
                <Text style={styles.footerText}>
                  {tab === 'login' ? '¿Aún no tienes cuenta?' : '¿Ya tienes cuenta?'}
                </Text>
                <Pressable
                  onPress={() => {
                    setTab(tab === 'login' ? 'register' : 'login');
                    setError('');
                  }}
                >
                  <Text style={styles.footerLink}>
                    {tab === 'login' ? 'Crear cuenta gratis' : 'Iniciar sesión'}
                  </Text>
                </Pressable>
              </View>
              <Text style={styles.footerCaption}>
                Tus credenciales se protegen con cifrado seguro de extremo a extremo.
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingVertical: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shell: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    gap: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    lineHeight: 20,
  },
  brandSub: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  editionPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  editionPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primary,
  },
  heroBlock: {
    gap: 6,
  },
  heroTitle: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '700',
    color: COLORS.text,
    letterSpacing: -0.5,
  },
  heroSub: {
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textSecondary,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 14,
  },
  fieldGroup: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  hintLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textMuted,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceContainer,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.text,
  },
  passwordInput: {
    paddingRight: 8,
  },
  eyeBtn: {
    padding: 6,
  },
  currencyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  currencyChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceHigh,
  },
  currencyChipActive: {
    backgroundColor: COLORS.primaryContainer,
    borderColor: COLORS.primaryContainer,
  },
  currencyChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  currencyChipTextActive: {
    color: COLORS.onPrimaryContainer,
    fontWeight: '700',
  },
  feedbackError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.errorContainer,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  feedbackErrorText: {
    flex: 1,
    color: COLORS.error,
    fontSize: 12,
    fontWeight: '600',
  },
  primaryBtn: {
    backgroundColor: COLORS.primaryContainer,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.65,
  },
  primaryBtnText: {
    color: COLORS.onPrimaryContainer,
    fontSize: 14,
    fontWeight: '700',
  },
  footer: {
    alignItems: 'center',
    gap: 6,
    paddingBottom: 6,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  footerLink: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  footerCaption: {
    fontSize: 11,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
});
