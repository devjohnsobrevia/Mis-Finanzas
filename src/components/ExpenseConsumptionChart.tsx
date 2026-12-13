import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../theme/colors';
import { Movement } from '../types/finance';
import {
  computeCumulativeExpenseCurve,
  computeExpenseConsumption,
  formatCurrency,
} from '../utils/calculations';

const CATEGORY_PALETTE = [
  '#F87171',
  '#FFBC68',
  '#7BD0FF',
  '#C084FC',
  '#00E599',
  '#FB7185',
  '#38BDF8',
  '#FACC15',
  '#94A3B8',
];

type ChartMode = 'categoria' | 'ritmo';

interface ExpenseConsumptionChartProps {
  movimientos: Movement[];
  totalIngresos: number;
  monthlyBudget: number;
  moneda: string;
}

export function ExpenseConsumptionChart({
  movimientos,
  totalIngresos,
  monthlyBudget,
  moneda,
}: ExpenseConsumptionChartProps) {
  const [mode, setMode] = useState<ChartMode>('categoria');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const report = useMemo(
    () => computeExpenseConsumption(movimientos, totalIngresos),
    [movimientos, totalIngresos]
  );

  const curve = useMemo(
    () => computeCumulativeExpenseCurve(movimientos),
    [movimientos]
  );

  const curveScaleMax = useMemo(() => {
    const lastAccum = curve.length > 0 ? curve[curve.length - 1].acumulado : 0;
    return Math.max(lastAccum, monthlyBudget, 1);
  }, [curve, monthlyBudget]);

  const peakBucket = useMemo(() => {
    let peak = curve[0] || { label: '1-5', gastoTramo: 0, acumulado: 0 };
    for (const point of curve) {
      if (point.gastoTramo > peak.gastoTramo) {
        peak = point;
      }
    }
    return peak;
  }, [curve]);

  const budgetLineBottom =
    monthlyBudget > 0
      ? Math.min(82, Math.max(8, Math.round((monthlyBudget / curveScaleMax) * 82)))
      : 0;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Consumo de gastos</Text>
          <Text style={styles.subtitle}>
            {report.cantidadGastos > 0
              ? `${report.cantidadGastos} ${report.cantidadGastos === 1 ? 'egreso' : 'egresos'} · ${formatCurrency(report.totalGastos, moneda)}`
              : 'Sin egresos en el mes'}
          </Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {report.porcentajeSobreIngresos !== null
              ? `${report.porcentajeSobreIngresos}% de ingresos`
              : formatCurrency(report.totalGastos, moneda)}
          </Text>
        </View>
      </View>

      <View style={styles.modeTabs}>
        <Pressable
          onPress={() => setMode('categoria')}
          style={[styles.modeTab, mode === 'categoria' && styles.modeTabActive]}
        >
          <Text style={[styles.modeTabText, mode === 'categoria' && styles.modeTabTextActive]}>
            Por categoría
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setMode('ritmo')}
          style={[styles.modeTab, mode === 'ritmo' && styles.modeTabActive]}
        >
          <Text style={[styles.modeTabText, mode === 'ritmo' && styles.modeTabTextActive]}>
            Ritmo mensual
          </Text>
        </Pressable>
      </View>

      {report.totalGastos <= 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="pie-chart-outline" size={24} color={COLORS.textMuted} />
          <Text style={styles.emptyText}>
            Registra egresos en este mes para ver en qué categorías se consume tu dinero y cómo evoluciona tu gasto acumulado.
          </Text>
        </View>
      ) : mode === 'categoria' ? (
        <View style={styles.categoryBody}>
          {/* Stacked consumption bar */}
          <View style={styles.stackedTrack}>
            {report.categorias.map((item, idx) => {
              const color = CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length];
              const isDimmed =
                selectedCategory !== null && selectedCategory !== item.categoria;
              return (
                <View
                  key={item.categoria}
                  style={[
                    styles.stackedSegment,
                    {
                      flexGrow: Math.max(item.porcentaje, 2),
                      backgroundColor: color,
                      opacity: isDimmed ? 0.35 : 1,
                    },
                  ]}
                />
              );
            })}
          </View>

          <View style={styles.categoryList}>
            {report.categorias.map((item, idx) => {
              const color = CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length];
              const isSelected = selectedCategory === item.categoria;
              return (
                <Pressable
                  key={item.categoria}
                  style={[
                    styles.categoryRow,
                    isSelected && styles.categoryRowSelected,
                  ]}
                  onPress={() =>
                    setSelectedCategory(isSelected ? null : item.categoria)
                  }
                >
                  <View style={styles.catTopRow}>
                    <View style={styles.catNameGroup}>
                      <View style={[styles.catDot, { backgroundColor: color }]} />
                      <Text style={styles.catName} numberOfLines={1}>
                        {item.categoria}
                      </Text>
                      <Text style={styles.catCount}>
                        ({item.cantidad})
                      </Text>
                    </View>
                    <View style={styles.catAmountGroup}>
                      <Text style={styles.catAmount}>
                        {formatCurrency(item.total, moneda)}
                      </Text>
                      <Text style={[styles.catPercent, { color }]}>
                        {item.porcentaje}%
                      </Text>
                    </View>
                  </View>
                  <View style={styles.catTrack}>
                    <View
                      style={[
                        styles.catFill,
                        {
                          width: `${Math.min(100, Math.max(4, item.porcentaje))}%`,
                          backgroundColor: color,
                        },
                      ]}
                    />
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : (
        <View style={styles.curveBody}>
          <View style={styles.curveArea}>
            {monthlyBudget > 0 ? (
              <View style={[styles.budgetRefLine, { bottom: 22 + budgetLineBottom }]}>
                <Text style={styles.budgetRefLabel}>
                  Meta {formatCurrency(monthlyBudget, moneda)}
                </Text>
              </View>
            ) : null}

            <View style={styles.curveColumns}>
              {curve.map((point) => {
                const accumHeight =
                  point.acumulado > 0
                    ? Math.max(8, Math.round((point.acumulado / curveScaleMax) * 82))
                    : 4;
                const stepHeight =
                  point.gastoTramo > 0
                    ? Math.max(6, Math.round((point.gastoTramo / curveScaleMax) * 82))
                    : 0;
                const overBudget =
                  monthlyBudget > 0 && point.acumulado > monthlyBudget;

                return (
                  <View key={point.label} style={styles.curveCol}>
                    <View style={styles.curveBarsWrap}>
                      <View
                        style={[
                          styles.curveAccumBar,
                          {
                            height: accumHeight,
                            backgroundColor: overBudget
                              ? COLORS.error
                              : COLORS.expense,
                          },
                        ]}
                      />
                      {stepHeight > 0 ? (
                        <View
                          style={[
                            styles.curveStepBar,
                            { height: stepHeight },
                          ]}
                        />
                      ) : null}
                    </View>
                    <Text style={styles.curveLabel}>D{point.label}</Text>
                  </View>
                );
              })}
            </View>
          </View>

          <View style={styles.curveLegendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: COLORS.expense }]} />
              <Text style={styles.legendText}>Acumulado</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: COLORS.loan }]} />
              <Text style={styles.legendText}>Gasto del tramo</Text>
            </View>
          </View>

          <Text style={styles.curveInsight}>
            Mayor consumo en días {peakBucket.label}: {formatCurrency(peakBucket.gastoTramo, moneda)}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceHigh,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.expense,
    fontVariant: ['tabular-nums'],
  },
  modeTabs: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceContainer,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 999,
    alignItems: 'center',
  },
  modeTabActive: {
    backgroundColor: COLORS.surfaceHigh,
  },
  modeTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  modeTabTextActive: {
    color: COLORS.text,
  },
  emptyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surfaceContainer,
    borderRadius: 12,
    padding: 12,
  },
  emptyText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  categoryBody: {
    gap: 12,
  },
  stackedTrack: {
    flexDirection: 'row',
    height: 14,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: COLORS.surfaceHigh,
    gap: 2,
  },
  stackedSegment: {
    height: '100%',
  },
  categoryList: {
    gap: 8,
  },
  categoryRow: {
    gap: 5,
    padding: 8,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceContainer,
  },
  categoryRowSelected: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceHigh,
  },
  catTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  catNameGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  catDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  catName: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
    flexShrink: 1,
  },
  catCount: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  catAmountGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  catAmount: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
    fontVariant: ['tabular-nums'],
  },
  catPercent: {
    fontSize: 11,
    fontWeight: '700',
    minWidth: 36,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  catTrack: {
    height: 5,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceHigh,
    overflow: 'hidden',
  },
  catFill: {
    height: '100%',
    borderRadius: 999,
  },
  curveBody: {
    gap: 10,
  },
  curveArea: {
    position: 'relative',
    paddingTop: 18,
  },
  budgetRefLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.primary,
    zIndex: 2,
    alignItems: 'flex-end',
  },
  budgetRefLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primary,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 4,
    marginTop: -14,
  },
  curveColumns: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 104,
  },
  curveCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  curveBarsWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: 82,
  },
  curveAccumBar: {
    width: 14,
    borderRadius: 4,
  },
  curveStepBar: {
    width: 8,
    borderRadius: 4,
    backgroundColor: COLORS.loan,
  },
  curveLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  curveLegendRow: {
    flexDirection: 'row',
    gap: 14,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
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
  curveInsight: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
