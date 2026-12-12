import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFinance } from '../context/FinanceContext';
import { COLORS, MAX_CONTENT_WIDTH } from '../theme/colors';
import { Loan } from '../types/finance';
import { formatCurrency, getTodayISO } from '../utils/calculations';

export function LoansScreen() {
  const {
    user,
    summary,
    prestamos,
    pagosPrestamos,
    syncing,
    refreshDashboard,
    addLoan,
    payLoan,
    removeLoan,
  } = useFinance();

  const moneda = user?.moneda || 'CLP';
  const [expandedLoanId, setExpandedLoanId] = useState<string | null>(null);

  const [createVisible, setCreateVisible] = useState(false);
  const [nombre, setNombre] = useState('');
  const [entidad, setEntidad] = useState('');
  const [montoTotal, setMontoTotal] = useState('');
  const [saldoPendiente, setSaldoPendiente] = useState('');
  const [cuotaMensual, setCuotaMensual] = useState('');
  const [cuotasTotales, setCuotasTotales] = useState('12');
  const [diaPago, setDiaPago] = useState('5');
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  const [payTarget, setPayTarget] = useState<Loan | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(getTodayISO());
  const [payNote, setPayNote] = useState('');
  const [registerAsExpense, setRegisterAsExpense] = useState(true);
  const [payError, setPayError] = useState('');
  const [paying, setPaying] = useState(false);

  const estimatedMonthlyPayment = useMemo(
    () =>
      prestamos
        .filter((l) => l.estado === 'activo')
        .reduce((acc, l) => acc + Number(l.cuota_mensual || 0), 0),
    [prestamos]
  );

  const openCreateModal = () => {
    setNombre('');
    setEntidad('');
    setMontoTotal('');
    setSaldoPendiente('');
    setCuotaMensual('');
    setCuotasTotales('12');
    setDiaPago('5');
    setCreateError('');
    setCreateVisible(true);
  };

  const openPayModal = (loan: Loan) => {
    setPayTarget(loan);
    const suggested =
      loan.cuota_mensual > 0
        ? Math.min(loan.cuota_mensual, loan.saldo_pendiente)
        : loan.saldo_pendiente;
    setPayAmount(String(suggested || ''));
    setPayDate(getTodayISO());
    setPayNote('');
    setRegisterAsExpense(true);
    setPayError('');
  };

  const handleCreateLoan = async () => {
    const total = Number(montoTotal.replace(/,/g, '.'));
    const pendiente = saldoPendiente.trim()
      ? Number(saldoPendiente.replace(/,/g, '.'))
      : total;
    const cuota = Number((cuotaMensual || '0').replace(/,/g, '.'));
    const cuotas = Math.max(1, Math.round(Number(cuotasTotales || '1')));
    const dia = Math.min(31, Math.max(1, Math.round(Number(diaPago || '5'))));

    if (!nombre.trim()) {
      setCreateError('Ingresa el nombre del préstamo.');
      return;
    }
    if (!Number.isFinite(total) || total <= 0) {
      setCreateError('El monto total debe ser mayor a 0.');
      return;
    }
    if (!Number.isFinite(pendiente) || pendiente < 0) {
      setCreateError('El saldo pendiente no es válido.');
      return;
    }

    setCreateError('');
    setCreating(true);
    try {
      await addLoan({
        nombre: nombre.trim(),
        entidad: entidad.trim(),
        monto_total: total,
        saldo_pendiente: pendiente,
        cuota_mensual: Number.isFinite(cuota) ? cuota : 0,
        cuotas_totales: cuotas,
        cuotas_pagadas: 0,
        dia_pago: dia,
      });
      setCreateVisible(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'No se pudo crear el préstamo.');
    } finally {
      setCreating(false);
    }
  };

  const handlePayLoan = async () => {
    if (!payTarget) return;
    const monto = Number(payAmount.replace(/,/g, '.'));
    if (!Number.isFinite(monto) || monto <= 0) {
      setPayError('Ingresa un monto de pago mayor a 0.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(payDate.trim())) {
      setPayError('Usa el formato de fecha AAAA-MM-DD.');
      return;
    }

    setPayError('');
    setPaying(true);
    try {
      await payLoan({
        prestamo_id: payTarget.id,
        monto,
        fecha: payDate.trim(),
        nota: payNote.trim(),
        registrar_egreso: registerAsExpense,
      });
      setPayTarget(null);
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'No se pudo registrar el pago.');
    } finally {
      setPaying(false);
    }
  };

  const confirmDeleteLoan = (loan: Loan) => {
    const run = () => {
      removeLoan(loan.id).catch((err) => {
        Alert.alert('Error', err instanceof Error ? err.message : 'No se pudo eliminar.');
      });
    };

    if (Platform.OS === 'web') {
      if (
        typeof window !== 'undefined' &&
        window.confirm(`¿Eliminar el préstamo "${loan.nombre}"?`)
      ) {
        run();
      }
      return;
    }

    Alert.alert(
      'Eliminar préstamo',
      `¿Seguro que deseas eliminar "${loan.nombre}" y su historial de pagos?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Eliminar', style: 'destructive', onPress: run },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.pageCenter}>
        <View style={styles.header}>
          <Text style={styles.title}>Préstamos</Text>
          <Pressable style={styles.addBtn} onPress={openCreateModal}>
            <Ionicons name="add" size={16} color={COLORS.onPrimaryContainer} />
            <Text style={styles.addBtnText}>Nuevo</Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.container}
          refreshControl={
            <RefreshControl
              refreshing={syncing}
              onRefresh={refreshDashboard}
              tintColor={COLORS.primary}
            />
          }
        >
          <View style={styles.summaryCard}>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>Deuda pendiente</Text>
              <Text style={styles.summaryValue}>
                {formatCurrency(summary.deudaTotalPrestamos, moneda)}
              </Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>Cuota mensual est.</Text>
              <Text style={[styles.summaryValue, { color: COLORS.loan }]}>
                {formatCurrency(estimatedMonthlyPayment, moneda)}
              </Text>
            </View>
          </View>

          {prestamos.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="card-outline" size={36} color={COLORS.textMuted} />
              <Text style={styles.emptyTitle}>No tienes préstamos registrados</Text>
              <Text style={styles.emptySub}>
                Agrega tus créditos o préstamos para llevar el control de cuotas, saldo pendiente y pagos.
              </Text>
            </View>
          ) : (
            prestamos.map((loan) => {
              const isPaid = loan.estado === 'pagado' || loan.saldo_pendiente <= 0;
              const progress =
                loan.monto_total > 0
                  ? Math.min(
                      100,
                      Math.max(
                        0,
                        Math.round(
                          ((loan.monto_total - loan.saldo_pendiente) / loan.monto_total) * 100
                        )
                      )
                    )
                  : 0;
              const loanPayments = pagosPrestamos.filter((p) => p.prestamo_id === loan.id);
              const expanded = expandedLoanId === loan.id;

              return (
                <View key={loan.id} style={styles.loanCard}>
                  <View style={styles.loanTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.loanName}>{loan.nombre}</Text>
                      <Text style={styles.loanEntity}>
                        {loan.entidad ? `${loan.entidad} · ` : ''}Día de pago: {loan.dia_pago}
                      </Text>
                    </View>
                    <View style={styles.statusBadge}>
                      <Text
                        style={[
                          styles.statusText,
                          { color: isPaid ? COLORS.primary : COLORS.loan },
                        ]}
                      >
                        {isPaid ? 'Pagado' : 'Activo'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.amountsGrid}>
                    <View>
                      <Text style={styles.mutedSmall}>Saldo pendiente</Text>
                      <Text style={styles.pendingValue}>
                        {formatCurrency(loan.saldo_pendiente, moneda)}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.mutedSmall}>Cuota / Avance</Text>
                      <Text style={styles.totalValue}>
                        {formatCurrency(loan.cuota_mensual, moneda)} · {loan.cuotas_pagadas}/
                        {loan.cuotas_totales}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${progress}%`,
                          backgroundColor: isPaid ? COLORS.primaryContainer : COLORS.loan,
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.loanActions}>
                    {!isPaid ? (
                      <Pressable style={styles.payBtn} onPress={() => openPayModal(loan)}>
                        <Ionicons
                          name="checkmark-circle-outline"
                          size={16}
                          color={COLORS.onPrimaryContainer}
                        />
                        <Text style={styles.payBtnText}>Registrar pago</Text>
                      </Pressable>
                    ) : (
                      <View style={styles.paidDoneBox}>
                        <Ionicons name="ribbon-outline" size={16} color={COLORS.primary} />
                        <Text style={styles.paidDoneText}>Préstamo saldado</Text>
                      </View>
                    )}

                    <Pressable
                      style={styles.historyBtn}
                      onPress={() => setExpandedLoanId(expanded ? null : loan.id)}
                    >
                      <Text style={styles.historyBtnText}>Pagos ({loanPayments.length})</Text>
                      <Ionicons
                        name={expanded ? 'chevron-up' : 'chevron-down'}
                        size={16}
                        color={COLORS.textSecondary}
                      />
                    </Pressable>

                    <Pressable onPress={() => confirmDeleteLoan(loan)} hitSlop={8}>
                      <Ionicons name="trash-outline" size={18} color={COLORS.textMuted} />
                    </Pressable>
                  </View>

                  {expanded ? (
                    <View style={styles.historyBox}>
                      {loanPayments.length === 0 ? (
                        <Text style={styles.historyEmpty}>Aún no se han registrado pagos.</Text>
                      ) : (
                        loanPayments.map((p) => (
                          <View key={p.id} style={styles.historyRow}>
                            <View>
                              <Text style={styles.historyDate}>{p.fecha}</Text>
                              {p.nota ? <Text style={styles.historyNote}>{p.nota}</Text> : null}
                            </View>
                            <Text style={styles.historyAmount}>
                              {formatCurrency(p.monto, moneda)}
                            </Text>
                          </View>
                        ))
                      )}
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </ScrollView>
      </View>

      {/* Modal Crear Préstamo */}
      <Modal
        visible={createVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCreateVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.overlay}
        >
          <View style={styles.sheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Nuevo préstamo</Text>
              <Pressable style={styles.closeBtn} onPress={() => setCreateVisible(false)}>
                <Ionicons name="close" size={18} color={COLORS.text} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.label}>Nombre del préstamo</Text>
              <TextInput
                style={styles.input}
                value={nombre}
                onChangeText={setNombre}
                placeholder="Ej: Crédito Automotriz"
                placeholderTextColor={COLORS.textMuted}
              />

              <Text style={styles.label}>Entidad / Banco</Text>
              <TextInput
                style={styles.input}
                value={entidad}
                onChangeText={setEntidad}
                placeholder="Ej: Banco de Chile"
                placeholderTextColor={COLORS.textMuted}
              />

              <Text style={styles.label}>Monto total original</Text>
              <TextInput
                style={styles.input}
                value={montoTotal}
                onChangeText={setMontoTotal}
                placeholder="Ej: 2400000"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="decimal-pad"
              />

              <Text style={styles.label}>Saldo pendiente actual (opcional)</Text>
              <TextInput
                style={styles.input}
                value={saldoPendiente}
                onChangeText={setSaldoPendiente}
                placeholder="Si lo dejas vacío usa el monto total"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="decimal-pad"
              />

              <Text style={styles.label}>Cuota mensual</Text>
              <TextInput
                style={styles.input}
                value={cuotaMensual}
                onChangeText={setCuotaMensual}
                placeholder="Ej: 200000"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="decimal-pad"
              />

              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Cuotas totales</Text>
                  <TextInput
                    style={styles.input}
                    value={cuotasTotales}
                    onChangeText={setCuotasTotales}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Día de pago</Text>
                  <TextInput
                    style={styles.input}
                    value={diaPago}
                    onChangeText={setDiaPago}
                    keyboardType="number-pad"
                  />
                </View>
              </View>

              {createError ? <Text style={styles.errorText}>{createError}</Text> : null}

              <Pressable
                style={[styles.submitBtn, creating && styles.disabledBtn]}
                onPress={handleCreateLoan}
                disabled={creating}
              >
                {creating ? (
                  <ActivityIndicator color={COLORS.onPrimaryContainer} />
                ) : (
                  <Text style={styles.submitText}>Guardar préstamo</Text>
                )}
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal Registrar Pago de Préstamo */}
      <Modal
        visible={payTarget !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setPayTarget(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.overlay}
        >
          <View style={styles.sheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Registrar pago</Text>
              <Pressable style={styles.closeBtn} onPress={() => setPayTarget(null)}>
                <Ionicons name="close" size={18} color={COLORS.text} />
              </Pressable>
            </View>

            {payTarget ? (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={styles.payLoanTitle}>
                  {payTarget.nombre} · Saldo: {formatCurrency(payTarget.saldo_pendiente, moneda)}
                </Text>

                <Text style={styles.label}>Monto a pagar</Text>
                <TextInput
                  style={styles.input}
                  value={payAmount}
                  onChangeText={setPayAmount}
                  keyboardType="decimal-pad"
                />

                <Text style={styles.label}>Fecha (AAAA-MM-DD)</Text>
                <TextInput
                  style={styles.input}
                  value={payDate}
                  onChangeText={setPayDate}
                />

                <Text style={styles.label}>Nota (opcional)</Text>
                <TextInput
                  style={styles.input}
                  value={payNote}
                  onChangeText={setPayNote}
                  placeholder="Ej: Cuota #3"
                  placeholderTextColor={COLORS.textMuted}
                />

                <View style={styles.switchRow}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.switchTitle}>Registrar también como egreso</Text>
                    <Text style={styles.switchSub}>
                      Descuenta este pago de tu saldo disponible automáticamente
                    </Text>
                  </View>
                  <Switch
                    value={registerAsExpense}
                    onValueChange={setRegisterAsExpense}
                    trackColor={{ false: COLORS.surfaceHigh, true: COLORS.primaryContainer }}
                    thumbColor={COLORS.white}
                  />
                </View>

                {payError ? <Text style={styles.errorText}>{payError}</Text> : null}

                <Pressable
                  style={[styles.submitBtn, paying && styles.disabledBtn]}
                  onPress={handlePayLoan}
                  disabled={paying}
                >
                  {paying ? (
                    <ActivityIndicator color={COLORS.onPrimaryContainer} />
                  ) : (
                    <Text style={styles.submitText}>Confirmar pago</Text>
                  )}
                </Pressable>
              </ScrollView>
            ) : null}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
  },
  pageCenter: {
    flex: 1,
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primaryContainer,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  addBtnText: {
    color: COLORS.onPrimaryContainer,
    fontSize: 12,
    fontWeight: '700',
  },
  container: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 112,
  },
  summaryCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 14,
  },
  summaryCol: {
    flex: 1,
  },
  summaryDivider: {
    width: 1,
    backgroundColor: COLORS.border,
    marginHorizontal: 14,
  },
  summaryLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  summaryValue: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 28,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 10,
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
  },
  loanCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  loanTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  loanName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  loanEntity: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceHigh,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  amountsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  mutedSmall: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  pendingValue: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  totalValue: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceHigh,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  loanActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  payBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryContainer,
    paddingVertical: 10,
    borderRadius: 10,
  },
  payBtnText: {
    color: COLORS.onPrimaryContainer,
    fontSize: 13,
    fontWeight: '700',
  },
  paidDoneBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceHigh,
    paddingVertical: 10,
    borderRadius: 10,
  },
  paidDoneText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  historyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceHigh,
  },
  historyBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  historyBox: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  historyEmpty: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  historyDate: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  historyNote: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  historyAmount: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
    fontVariant: ['tabular-nums'],
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(17, 19, 24, 0.82)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    backgroundColor: COLORS.surfaceContainer,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: COLORS.border,
    padding: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payLoanTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primary,
    marginBottom: 10,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 6,
    marginTop: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.text,
    backgroundColor: COLORS.surface,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    borderRadius: 12,
  },
  switchTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
  },
  switchSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  errorText: {
    color: COLORS.error,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 10,
  },
  submitBtn: {
    marginTop: 18,
    marginBottom: 10,
    backgroundColor: COLORS.primaryContainer,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  disabledBtn: {
    opacity: 0.65,
  },
  submitText: {
    color: COLORS.onPrimaryContainer,
    fontSize: 15,
    fontWeight: '700',
  },
});
