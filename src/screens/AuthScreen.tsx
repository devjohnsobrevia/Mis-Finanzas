import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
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
import { testSheetsConnection } from '../services/api';
import { COLORS, MAX_CONTENT_WIDTH } from '../theme/colors';
import { CURRENCIES } from '../types/finance';

export function AuthScreen() {
  const {
    login,
    register,
    backendMode,
    sheetsApiUrl,
    spreadsheetId,
    updateSheetsApiUrl,
  } = useFinance();

  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [moneda, setMoneda] = useState('CLP');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [infoNotice, setInfoNotice] = useState('');

  const [configVisible, setConfigVisible] = useState(false);
  const [urlDraft, setUrlDraft] = useState(sheetsApiUrl);
  const [testing, setTesting] = useState(false);
  const [configMessage, setConfigMessage] = useState('');
  const [configIsError, setConfigIsError] = useState(false);

  const openConfigModal = () => {
    setUrlDraft(sheetsApiUrl);
    setConfigMessage('');
    setConfigIsError(false);
    setConfigVisible(true);
  };

  const handleAuth = async () => {
    setError('');
    setInfoNotice('');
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

  const handleUseLocalMode = async () => {
    setError('');
    if (backendMode === 'sheets') {
      await updateSheetsApiUrl('');
    }
    setInfoNotice('Modo Local activo: tus datos se guardarán en este dispositivo.');
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setConfigMessage('');
    setConfigIsError(false);
    try {
      const res = await testSheetsConnection(urlDraft);
      setConfigMessage(
        `Conectado a "${res.spreadsheetName || 'Google Sheet'}" (${(res.tabs || []).length} pestañas).`
      );
    } catch (err) {
      setConfigIsError(true);
      setConfigMessage(err instanceof Error ? err.message : 'No se pudo conectar.');
    } finally {
      setTesting(false);
    }
  };

  const handleSaveBackendUrl = async () => {
    setTesting(true);
    setConfigMessage('');
    setConfigIsError(false);
    try {
      await updateSheetsApiUrl(urlDraft.trim());
      setConfigVisible(false);
    } catch (err) {
      setConfigIsError(true);
      setConfigMessage(err instanceof Error ? err.message : 'No se pudo guardar la URL.');
    } finally {
      setTesting(false);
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
            {/* Header Stitch: Logo + Saldo + Pill */}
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

              <Pressable style={styles.editionPill} onPress={openConfigModal}>
                <Text style={styles.editionPillText}>
                  {backendMode === 'sheets' ? 'Google Sheets' : 'Modo local · 2026'}
                </Text>
              </Pressable>
            </View>

            {/* Hero Copy */}
            <View style={styles.heroBlock}>
              <Text style={styles.heroTitle}>
                {tab === 'login' ? 'Tu mes financiero en orden' : 'Crea tu cuenta en Saldo'}
              </Text>
              <Text style={styles.heroSub}>
                {tab === 'login'
                  ? 'Ingresa para revisar tus ingresos, egresos, saldo disponible y préstamos.'
                  : 'Regístrate para controlar tus movimientos mensuales y cuotas en Google Sheets.'}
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

              {infoNotice ? (
                <View style={styles.feedbackSuccess}>
                  <Ionicons name="checkmark-circle" size={16} color={COLORS.primary} />
                  <Text style={styles.feedbackSuccessText}>{infoNotice}</Text>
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

              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>origen de datos</Text>
                <View style={styles.dividerLine} />
              </View>

              <View style={styles.secondaryGrid}>
                <Pressable style={styles.secondaryBtn} onPress={openConfigModal}>
                  <Ionicons name="cloud-outline" size={17} color={COLORS.secondary} />
                  <Text style={styles.secondaryBtnText}>Google Sheets</Text>
                </Pressable>

                <Pressable style={styles.secondaryBtn} onPress={handleUseLocalMode}>
                  <Ionicons name="phone-portrait-outline" size={17} color={COLORS.primary} />
                  <Text style={styles.secondaryBtnText}>Modo Local</Text>
                </Pressable>
              </View>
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
                    setInfoNotice('');
                  }}
                >
                  <Text style={styles.footerLink}>
                    {tab === 'login' ? 'Crear cuenta gratis' : 'Iniciar sesión'}
                  </Text>
                </Pressable>
              </View>
              <Text style={styles.footerCaption}>
                Tus credenciales se protegen con hash SHA-256 y salt único.
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={configVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setConfigVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Conectar Google Sheets</Text>
              <Pressable style={styles.modalClose} onPress={() => setConfigVisible(false)}>
                <Ionicons name="close" size={18} color={COLORS.text} />
              </Pressable>
            </View>

            <Text style={styles.helperText}>
              ID del Google Sheet: {spreadsheetId}
            </Text>
            <Text style={styles.helperText}>
              Despliega backend/Code.gs como Aplicación Web en Apps Script y pega la URL /exec abajo (déjala vacía para usar Modo Local).
            </Text>

            <Text style={styles.label}>URL de Google Apps Script</Text>
            <View style={[styles.inputWrap, { marginTop: 6 }]}>
              <Ionicons
                name="link-outline"
                size={18}
                color={COLORS.textSecondary}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                value={urlDraft}
                onChangeText={setUrlDraft}
                placeholder="https://script.google.com/macros/s/.../exec"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            {configMessage ? (
              <Text
                style={[
                  styles.statusMsg,
                  { color: configIsError ? COLORS.expense : COLORS.primary },
                ]}
              >
                {configMessage}
              </Text>
            ) : null}

            <View style={styles.modalActions}>
              <Pressable
                style={[styles.secondaryBtn, styles.modalBtnFlex, testing && styles.disabledBtn]}
                onPress={handleTestConnection}
                disabled={testing}
              >
                <Text style={styles.secondaryBtnText}>Probar conexión</Text>
              </Pressable>
              <Pressable
                style={[styles.saveBtn, testing && styles.disabledBtn]}
                onPress={handleSaveBackendUrl}
                disabled={testing}
              >
                <Text style={styles.primaryBtnText}>Guardar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  shell: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    flex: 1,
    justifyContent: 'space-between',
    gap: 22,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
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
  feedbackSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surfaceHigh,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  feedbackSuccessText: {
    flex: 1,
    color: COLORS.primary,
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
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  secondaryGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceHigh,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  secondaryBtnText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(17, 19, 24, 0.82)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalCard: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    backgroundColor: COLORS.surfaceContainer,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: COLORS.border,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  modalClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helperText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 8,
    lineHeight: 18,
  },
  statusMsg: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 10,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    marginBottom: 8,
  },
  modalBtnFlex: {
    flex: 1,
  },
  saveBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    backgroundColor: COLORS.primaryContainer,
  },
});
