import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ExpenseConsumptionChart } from '../components/ExpenseConsumptionChart';
import { MovementModal } from '../components/MovementModal';
import { useFinance } from '../context/FinanceContext';
import { COLORS, MAX_CONTENT_WIDTH } from '../theme/colors';
import { MovementType } from '../types/finance';
import {
  computeDashboardSummary,
  computeSavingsRate,
  computeWeeklyFlow,
  filterMovementsByMonth,
  formatCurrency,
  formatMonthLabel,
  getUserInitials,
} from '../utils/calculations';

type ListFilter = 'todos' | 'ingreso' | 'egreso';

export function DashboardScreen() {
  const navigation = useNavigation<any>();
  const {
    user,
    monthlyBudget,
    summary,
    movimientos,
    prestamos,
    pagosPrestamos,
    syncing,
    refreshDashboard,
    addMovement,
    updateMonthlyBudget,
  } = useFinance();

  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [listFilter, setListFilter] = useState<ListFilter>('todos');
  const [modalVisible, setModalVisible] = useState(false);
  const [modalType, setModalType] = useState<MovementType>('ingreso');

  const [budgetModalVisible, setBudgetModalVisible] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState('');

  const moneda = user?.moneda || 'CLP';
  const firstName = (user?.nombre || 'Usuario').trim().split(/\s+/)[0];
  const initials = getUserInitials(user?.nombre || 'Usuario');

  const monthMovements = useMemo(
    () => filterMovementsByMonth(movimientos, selectedYear, selectedMonth),
    [movimientos, selectedYear, selectedMonth]
  );

  const monthSummary = useMemo(
    () => computeDashboardSummary(monthMovements, prestamos, pagosPrestamos),
    [monthMovements, prestamos, pagosPrestamos]
  );

  const incomeCount = useMemo(
    () => monthMovements.filter((m) => m.tipo === 'ingreso').length,
    [monthMovements]
  );
  const expenseCount = useMemo(
    () => monthMovements.filter((m) => m.tipo === 'egreso').length,
    [monthMovements]
  );

  const savingsRate = useMemo(
    () => computeSavingsRate(monthSummary.totalIngresos, monthSummary.totalEgresos),
    [monthSummary]
  );

  const weeklyFlow = useMemo(
    () => computeWeeklyFlow(monthMovements),
    [monthMovements]
  );

  const maxWeeklyAmount = useMemo(() => {
    let max = 0;
    for (const w of weeklyFlow) {
      if (w.ingresos > max) max = w.ingresos;
      if (w.egresos > max) max = w.egresos;
    }
    return max;
  }, [weeklyFlow]);

  const filteredMonthMovements = useMemo(() => {
    if (listFilter === 'todos') return monthMovements.slice(0, 6);
    return monthMovements.filter((m) => m.tipo === listFilter).slice(0, 6);
  }, [monthMovements, listFilter]);

  const loanProgress = useMemo(() => {
    const totalOriginal = prestamos.reduce((acc, l) => acc + Number(l.monto_total || 0), 0);
    const totalPendiente = prestamos.reduce((acc, l) => acc + Number(l.saldo_pendiente || 0), 0);
    if (totalOriginal <= 0) return 0;
    return Math.min(
      100,
      Math.max(0, Math.round(((totalOriginal - totalPendiente) / totalOriginal) * 100))
    );
  }, [prestamos]);

  const budgetPercent = useMemo(() => {
    if (monthlyBudget <= 0) return 0;
    return Math.min(100, Math.round((monthSummary.totalEgresos / monthlyBudget) * 100));
  }, [monthlyBudget, monthSummary.totalEgresos]);

  const changeMonth = (delta: number) => {
    const next = new Date(selectedYear, selectedMonth + delta, 1);
    setSelectedYear(next.getFullYear());
    setSelectedMonth(next.getMonth());
  };

  const openBudgetModal = () => {
    setBudgetDraft(monthlyBudget > 0 ? String(monthlyBudget) : '');
    setBudgetModalVisible(true);
  };

  const saveBudget = async () => {
    const parsed = Number(budgetDraft.replace(/,/g, '.'));
    await updateMonthlyBudget(Number.isFinite(parsed) && parsed >= 0 ? parsed : 0);
    setBudgetModalVisible(false);
  };

  const openMovementModal = (tipo: MovementType) => {
    setModalType(tipo);
    setModalVisible(true);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={syncing}
            onRefresh={refreshDashboard}
            tintColor={COLORS.primary}
          />
        }
      >
        <View style={styles.shell}>
          {/* Top App Header */}
          <View style={styles.topHeader}>
            <View style={styles.userRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
              <View>
                <Text style={styles.greeting}>Hola, {firstName}</Text>
                <Text style={styles.subGreeting}>Cuenta personal</Text>
              </View>
            </View>

            <View style={styles.monthSelector}>
              <Pressable
                onPress={() => changeMonth(-1)}
                style={styles.monthBtn}
                hitSlop={6}
              >
                <Ionicons name="chevron-back" size={16} color={COLORS.textSecondary} />
              </Pressable>
              <Text style={styles.monthLabel}>
                {formatMonthLabel(selectedYear, selectedMonth)}
              </Text>
              <Pressable
                onPress={() => changeMonth(1)}
                style={styles.monthBtn}
                hitSlop={6}
              >
                <Ionicons name="chevron-forward" size={16} color={COLORS.textSecondary} />
              </Pressable>
            </View>
          </View>

          {/* Balance Hero Card + Flujo Semanal */}
          <View style={styles.heroCard}>
            <View style={styles.heroHeader}>
              <Text style={styles.heroOverline}>BALANCE MENSUAL</Text>
              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeText}>
                  {savingsRate >= 0 ? `Ahorro: ${savingsRate}%` : `Déficit: ${Math.abs(savingsRate)}%`}
                </Text>
              </View>
            </View>

            <View style={styles.balanceRow}>
              <Text
                style={[
                  styles.heroAmount,
                  monthSummary.saldoActual < 0 && { color: COLORS.expense },
                ]}
              >
                {formatCurrency(monthSummary.saldoActual, moneda)}
              </Text>
              <Text style={styles.heroSubLabel}>Disponible</Text>
            </View>

            <Text style={styles.totalSaldoNote}>
              Saldo acumulado total: {formatCurrency(summary.saldoActual, moneda)}
            </Text>

            <View style={styles.chartSection}>
              <View style={styles.chartHeader}>
                <Text style={styles.chartTitle}>Flujo semanal</Text>
                <View style={styles.legendRow}>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: COLORS.income }]} />
                    <Text style={styles.legendText}>Ingresos</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: COLORS.expense }]} />
                    <Text style={styles.legendText}>Egresos</Text>
                  </View>
                </View>
              </View>

              <View style={styles.chartBarsArea}>
                {weeklyFlow.map((w) => {
                  const incHeight =
                    maxWeeklyAmount > 0 && w.ingresos > 0
                      ? Math.max(8, Math.round((w.ingresos / maxWeeklyAmount) * 52))
                      : 4;
                  const expHeight =
                    maxWeeklyAmount > 0 && w.egresos > 0
                      ? Math.max(8, Math.round((w.egresos / maxWeeklyAmount) * 52))
                      : 4;

                  return (
                    <View key={w.label} style={styles.weekCol}>
                      <View style={styles.pairBars}>
                        <View
                          style={[
                            styles.bar,
                            {
                              height: incHeight,
                              backgroundColor: w.ingresos > 0 ? COLORS.income : COLORS.surfaceHigh,
                            },
                          ]}
                        />
                        <View
                          style={[
                            styles.bar,
                            {
                              height: expHeight,
                              backgroundColor: w.egresos > 0 ? COLORS.expense : COLORS.surfaceHigh,
                            },
                          ]}
                        />
                      </View>
                      <Text style={styles.weekLabel}>{w.label}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </View>

          {/* Income & Expenses Split Cards */}
          <View style={styles.splitGrid}>
            <Pressable
              style={styles.splitCard}
              onPress={() => openMovementModal('ingreso')}
            >
              <View style={styles.splitTop}>
                <Text style={styles.splitTitle}>Ingresos</Text>
                <View style={styles.splitIconCircle}>
                  <Ionicons name="arrow-down" size={15} color={COLORS.income} />
                </View>
              </View>
              <Text style={[styles.splitValue, { color: COLORS.income }]}>
                {formatCurrency(monthSummary.totalIngresos, moneda)}
              </Text>
              <Text style={styles.splitCount}>
                {incomeCount} {incomeCount === 1 ? 'depósito' : 'depósitos'}
              </Text>
            </Pressable>

            <Pressable
              style={styles.splitCard}
              onPress={() => openMovementModal('egreso')}
            >
              <View style={styles.splitTop}>
                <Text style={styles.splitTitle}>Egresos</Text>
                <View style={styles.splitIconCircle}>
                  <Ionicons name="arrow-up" size={15} color={COLORS.expense} />
                </View>
              </View>
              <Text style={[styles.splitValue, { color: COLORS.expense }]}>
                {formatCurrency(monthSummary.totalEgresos, moneda)}
              </Text>
              <Text style={styles.splitCount}>
                {expenseCount} {expenseCount === 1 ? 'cargo' : 'cargos'}
              </Text>
            </Pressable>
          </View>

          {/* Expense Consumption Chart */}
          <ExpenseConsumptionChart
            movimientos={monthMovements}
            totalIngresos={monthSummary.totalIngresos}
            monthlyBudget={monthlyBudget}
            moneda={moneda}
          />

          {/* Monthly Budget Card */}
          <Pressable style={styles.card} onPress={openBudgetModal}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Presupuesto mensual</Text>
              <Text style={styles.budgetRatio}>
                {monthlyBudget > 0
                  ? `${formatCurrency(monthSummary.totalEgresos, moneda)} / ${formatCurrency(monthlyBudget, moneda)}`
                  : 'Definir meta'}
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${budgetPercent}%`,
                    backgroundColor:
                      monthlyBudget > 0 && monthSummary.totalEgresos > monthlyBudget
                        ? COLORS.expense
                        : COLORS.primaryContainer,
                  },
                ]}
              />
            </View>
            <Text style={styles.cardFoot}>
              {monthlyBudget <= 0
                ? 'Toca aquí para fijar un tope de gastos mensuales.'
                : monthSummary.totalEgresos <= monthlyBudget
                ? `Te quedan ${formatCurrency(monthlyBudget - monthSummary.totalEgresos, moneda)} dentro de tu meta.`
                : `Superaste tu meta por ${formatCurrency(monthSummary.totalEgresos - monthlyBudget, moneda)}.`}
            </Text>
          </Pressable>

          {/* Compact Loans Summary Card */}
          <Pressable style={styles.card} onPress={() => navigation.navigate('Préstamos')}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.loanTitleRow}>
                <Ionicons name="card-outline" size={17} color={COLORS.loan} />
                <Text style={styles.cardTitle}>Préstamos activos</Text>
              </View>
              <View style={styles.loanBadge}>
                <Text style={styles.loanBadgeText}>{summary.prestamosActivos} activos</Text>
              </View>
            </View>
            <View style={styles.loanStatsRow}>
              <Text style={styles.loanDebtValue}>
                {formatCurrency(summary.deudaTotalPrestamos, moneda)}
              </Text>
              <Text style={styles.loanPaidText}>
                Pagado: {formatCurrency(summary.totalPagadoPrestamos, moneda)}
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${loanProgress}%`, backgroundColor: COLORS.loan },
                ]}
              />
            </View>
          </Pressable>

          {/* Movements Section */}
          <View style={styles.movSection}>
            <View style={styles.movHeader}>
              <Text style={styles.sectionTitle}>Movimientos</Text>
              <Pressable
                style={styles.registerPill}
                onPress={() => openMovementModal('egreso')}
              >
                <Ionicons name="add" size={16} color={COLORS.onPrimaryContainer} />
                <Text style={styles.registerPillText}>Registrar</Text>
              </Pressable>
            </View>

            <View style={styles.filterTabs}>
              {(['todos', 'ingreso', 'egreso'] as ListFilter[]).map((tabKey) => {
                const active = listFilter === tabKey;
                const label =
                  tabKey === 'todos' ? 'Todos' : tabKey === 'ingreso' ? 'Ingresos' : 'Egresos';
                return (
                  <Pressable
                    key={tabKey}
                    onPress={() => setListFilter(tabKey)}
                    style={[styles.filterTab, active && styles.filterTabActive]}
                  >
                    <Text style={[styles.filterTabText, active && styles.filterTabTextActive]}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {filteredMonthMovements.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  No hay movimientos en {formatMonthLabel(selectedYear, selectedMonth)}. Toca "+ Registrar" para agregar uno.
                </Text>
              </View>
            ) : (
              <View style={styles.txList}>
                {filteredMonthMovements.map((mov) => {
                  const isIncome = mov.tipo === 'ingreso';
                  return (
                    <Pressable
                      key={mov.id}
                      style={styles.txCard}
                      onPress={() => navigation.navigate('Movimientos')}
                    >
                      <View style={styles.txLeft}>
                        <View style={styles.txIconBox}>
                          <Ionicons
                            name={isIncome ? 'cash-outline' : 'receipt-outline'}
                            size={18}
                            color={isIncome ? COLORS.income : COLORS.expense}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.txTitle} numberOfLines={1}>
                            {mov.descripcion || mov.categoria}
                          </Text>
                          <Text style={styles.txMeta}>
                            {mov.categoria} · {mov.fecha}
                          </Text>
                        </View>
                      </View>
                      <Text
                        style={[
                          styles.txAmount,
                          { color: isIncome ? COLORS.income : COLORS.expense },
                        ]}
                      >
                        {isIncome ? '+' : '-'}
                        {formatCurrency(mov.monto, moneda)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      <MovementModal
        visible={modalVisible}
        initialType={modalType}
        onClose={() => setModalVisible(false)}
        onSubmit={addMovement}
      />

      <Modal
        visible={budgetModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setBudgetModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.budgetModal}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.budgetModalTitle}>Presupuesto mensual</Text>
              <Pressable onPress={() => setBudgetModalVisible(false)}>
                <Ionicons name="close" size={20} color={COLORS.textSecondary} />
              </Pressable>
            </View>
            <Text style={styles.budgetModalSub}>
              Define tu meta máxima de egresos por mes ({moneda}).
            </Text>
            <TextInput
              style={styles.budgetInput}
              value={budgetDraft}
              onChangeText={setBudgetDraft}
              placeholder="Ej: 500000"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="decimal-pad"
            />
            <Pressable style={styles.budgetSaveBtn} onPress={saveBudget}>
              <Text style={styles.budgetSaveText}>Guardar meta</Text>
            </Pressable>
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
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surfaceHigh,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  greeting: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  subGreeting: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  monthSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  monthBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.text,
    paddingHorizontal: 4,
  },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroOverline: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: COLORS.textSecondary,
  },
  heroBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceHigh,
  },
  heroBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primary,
    fontVariant: ['tabular-nums'],
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroAmount: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '700',
    color: COLORS.text,
    fontVariant: ['tabular-nums'],
  },
  heroSubLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  totalSaldoNote: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
  chartSection: {
    paddingTop: 6,
    gap: 10,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chartTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  legendRow: {
    flexDirection: 'row',
    gap: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  chartBarsArea: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    height: 74,
    paddingTop: 6,
  },
  weekCol: {
    alignItems: 'center',
    gap: 6,
  },
  pairBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    height: 54,
  },
  bar: {
    width: 14,
    borderRadius: 4,
  },
  weekLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  splitGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  splitCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 8,
  },
  splitTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  splitTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  splitIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitValue: {
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  splitCount: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  budgetRatio: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 9,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceHigh,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  cardFoot: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  loanTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  loanBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceHigh,
  },
  loanBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.loan,
  },
  loanStatsRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  loanDebtValue: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    fontVariant: ['tabular-nums'],
  },
  loanPaidText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primary,
    fontVariant: ['tabular-nums'],
  },
  movSection: {
    gap: 12,
    marginTop: 4,
  },
  movHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  registerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.primaryContainer,
  },
  registerPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.onPrimaryContainer,
  },
  filterTabs: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceContainer,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: 'center',
  },
  filterTabActive: {
    backgroundColor: COLORS.surfaceHigh,
  },
  filterTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  filterTabTextActive: {
    color: COLORS.text,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  txList: {
    gap: 8,
  },
  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  txLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  txIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  txMeta: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  txAmount: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(17, 19, 24, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  budgetModal: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: COLORS.surfaceContainer,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    gap: 12,
  },
  budgetModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  budgetModalSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  budgetInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    backgroundColor: COLORS.surface,
  },
  budgetSaveBtn: {
    backgroundColor: COLORS.primaryContainer,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  budgetSaveText: {
    color: COLORS.onPrimaryContainer,
    fontSize: 14,
    fontWeight: '700',
  },
});
