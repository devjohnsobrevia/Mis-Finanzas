import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { COLORS } from '../theme/colors';
import { Movement } from '../types/finance';
import {
  computeDonutSegments,
  computeExpenseConsumption,
  formatCurrency,
} from '../utils/calculations';

const CATEGORY_PALETTE = [
  '#7BD0FF',
  '#00E599',
  '#FFBC68',
  '#F87171',
  '#C084FC',
  '#FB7185',
  '#38BDF8',
  '#FACC15',
  '#94A3B8',
];

const DONUT_SIZE = 128;
const DONUT_STROKE = 22;
const DONUT_RADIUS = (DONUT_SIZE - DONUT_STROKE) / 2;

type ChartViewMode = 'donut' | 'bars';

interface ExpenseConsumptionChartProps {
  movimientos: Movement[];
  totalIngresos: number;
  monthlyBudget: number;
  moneda: string;
  onEditBudget?: () => void;
}

export function ExpenseConsumptionChart({
  movimientos,
  totalIngresos,
  monthlyBudget,
  moneda,
  onEditBudget,
}: ExpenseConsumptionChartProps) {
  const [viewMode, setViewMode] = useState<ChartViewMode>('donut');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const report = useMemo(
    () => computeExpenseConsumption(movimientos, totalIngresos),
    [movimientos, totalIngresos]
  );

  const hasBudget = monthlyBudget > 0;
  const limitBase = hasBudget ? monthlyBudget : totalIngresos;
  const restante = limitBase - report.totalGastos;
  const consumedPct =
    limitBase > 0 ? Math.min(100, Math.round((report.totalGastos / limitBase) * 100)) : 0;

  const progressColor =
    consumedPct >= 100
      ? COLORS.expense
      : consumedPct >= 80
      ? COLORS.loan
      : COLORS.primaryContainer;

  const donutSegments = useMemo(() => {
    const items = report.categorias.map((cat, idx) => ({
      key: cat.categoria,
      value: cat.total,
      color: CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length],
    }));
    return computeDonutSegments(items, DONUT_RADIUS, 3.5);
  }, [report.categorias]);

  const remainingDisplay =
    limitBase > 0
      ? formatCurrency(restante, moneda)
      : formatCurrency(report.totalGastos, moneda);

  const consumedRatioLabel =
    limitBase > 0
      ? `${formatCurrency(report.totalGastos, moneda)} / ${formatCurrency(limitBase, moneda)}`
      : formatCurrency(report.totalGastos, moneda);

  return (
    <View style={styles.card}>
      {/* Cabecera estilo referencia */}
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.overline}>
            {hasBudget
              ? 'PRESUPUESTO RESTANTE'
              : limitBase > 0
              ? 'DISPONIBLE DEL MES'
              : 'CONSUMO DE GASTOS'}
          </Text>
          <Text
            style={[
              styles.heroAmount,
              {
                color:
                  limitBase > 0 && restante < 0
                    ? COLORS.expense
                    : COLORS.primaryContainer,
              },
            ]}
          >
            {remainingDisplay}
          </Text>
        </View>

        <View style={styles.consumedBox}>
          <Text style={styles.consumedLabel}>Consumido</Text>
          <Text style={styles.consumedValue}>{consumedRatioLabel}</Text>
        </View>
      </View>

      {/* Barra principal de progreso */}
      <View style={styles.mainProgressTrack}>
        <View
          style={[
            styles.mainProgressFill,
            {
              width: `${consumedPct}%`,
              backgroundColor: progressColor,
            },
          ]}
        />
      </View>

      {/* Fila intermedia: Meta/Ingresos + Botón toggle destacado */}
      <View style={styles.metaToggleRow}>
        <Pressable
          onPress={onEditBudget}
          disabled={!onEditBudget}
          style={styles.metaInfoBtn}
        >
          <Text style={styles.metaInfoText}>
            {hasBudget
              ? `Meta ${formatCurrency(monthlyBudget, moneda)} · `
              : `Ingresos ${formatCurrency(totalIngresos, moneda)} · `}
            <Text style={styles.metaInfoAccent}>
              {hasBudget ? 'Editar meta' : 'Fijar meta'}
            </Text>
          </Text>
        </Pressable>

        <Pressable
          style={styles.togglePill}
          onPress={() => setViewMode((prev) => (prev === 'donut' ? 'bars' : 'donut'))}
        >
          <Ionicons
            name={viewMode === 'donut' ? 'bar-chart' : 'pie-chart-outline'}
            size={15}
            color={COLORS.secondary}
          />
          <Text style={styles.togglePillText}>
            {viewMode === 'donut' ? 'Ver barras' : 'Gráfico %'}
          </Text>
        </Pressable>
      </View>

      {/* Cuerpo del gráfico */}
      {report.totalGastos <= 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="pie-chart-outline" size={22} color={COLORS.textMuted} />
          <Text style={styles.emptyText}>
            Registra egresos en este mes para ver la distribución porcentual y el consumo por categoría.
          </Text>
        </View>
      ) : viewMode === 'donut' ? (
        <View style={styles.donutLayout}>
          <View style={styles.donutWrapper}>
            <Svg width={DONUT_SIZE} height={DONUT_SIZE} viewBox={`0 0 ${DONUT_SIZE} ${DONUT_SIZE}`}>
              <G transform={`rotate(-90 ${DONUT_SIZE / 2} ${DONUT_SIZE / 2})`}>
                <Circle
                  cx={DONUT_SIZE / 2}
                  cy={DONUT_SIZE / 2}
                  r={DONUT_RADIUS}
                  stroke={COLORS.surfaceHigh}
                  strokeWidth={DONUT_STROKE}
                  fill="none"
                />
                {donutSegments.map((seg) => {
                  const isDimmed =
                    selectedCategory !== null && selectedCategory !== seg.key;
                  return (
                    <Circle
                      key={seg.key}
                      cx={DONUT_SIZE / 2}
                      cy={DONUT_SIZE / 2}
                      r={DONUT_RADIUS}
                      stroke={seg.color}
                      strokeOpacity={isDimmed ? 0.3 : 1}
                      strokeWidth={DONUT_STROKE}
                      strokeDasharray={`${seg.dashLength} ${Math.max(0, seg.circumference - seg.dashLength)}`}
                      strokeDashoffset={-seg.dashOffset}
                      strokeLinecap="butt"
                      fill="none"
                    />
                  );
                })}
              </G>
            </Svg>
          </View>

          <View style={styles.legendList}>
            {report.categorias.map((item, idx) => {
              const color = CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length];
              const isSelected = selectedCategory === item.categoria;
              return (
                <Pressable
                  key={item.categoria}
                  style={[
                    styles.legendRow,
                    isSelected && styles.legendRowSelected,
                  ]}
                  onPress={() =>
                    setSelectedCategory(isSelected ? null : item.categoria)
                  }
                >
                  <View style={styles.legendLeft}>
                    <View style={[styles.legendDot, { backgroundColor: color }]} />
                    <Text style={styles.legendName} numberOfLines={1}>
                      {item.categoria}
                    </Text>
                  </View>
                  <Text style={styles.legendValue}>
                    {Math.round(item.porcentaje)}%{' '}
                    <Text style={styles.legendAmountMuted}>
                      ({formatCurrency(item.total, moneda)})
                    </Text>
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : (
        <View style={styles.barsGrid}>
          {report.categorias.map((item, idx) => {
            const color = CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length];
            const isSelected = selectedCategory === item.categoria;
            return (
              <Pressable
                key={item.categoria}
                style={[styles.barCard, isSelected && styles.barCardSelected]}
                onPress={() =>
                  setSelectedCategory(isSelected ? null : item.categoria)
                }
              >
                <Text style={styles.barCardTitle} numberOfLines={1}>
                  {item.categoria}
                </Text>
                <Text style={styles.barCardAmount}>
                  {formatCurrency(item.total, moneda)}
                </Text>
                <View style={styles.barCardTrack}>
                  <View
                    style={[
                      styles.barCardFill,
                      {
                        width: `${Math.min(100, Math.max(6, item.porcentaje))}%`,
                        backgroundColor: color,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.barCardMeta}>
                  {Math.round(item.porcentaje)}% · {item.cantidad}{' '}
                  {item.cantidad === 1 ? 'cargo' : 'cargos'}
                </Text>
              </Pressable>
            );
          })}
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
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  overline: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: COLORS.textSecondary,
  },
  heroAmount: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  consumedBox: {
    alignItems: 'flex-end',
  },
  consumedLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  consumedValue: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  mainProgressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceHigh,
    overflow: 'hidden',
  },
  mainProgressFill: {
    height: '100%',
    borderRadius: 999,
  },
  metaToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaInfoBtn: {
    flex: 1,
  },
  metaInfoText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  metaInfoAccent: {
    color: COLORS.secondary,
    fontWeight: '700',
  },
  togglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: COLORS.text,
    backgroundColor: COLORS.surfaceContainer,
  },
  togglePillText: {
    fontSize: 12,
    fontWeight: '700',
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
  donutLayout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingTop: 4,
  },
  donutWrapper: {
    width: DONUT_SIZE,
    height: DONUT_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendList: {
    flex: 1,
    gap: 7,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: COLORS.surfaceContainer,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  legendRowSelected: {
    borderWidth: 1,
    borderColor: COLORS.secondary,
    backgroundColor: COLORS.surfaceHigh,
  },
  legendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendName: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.text,
    flexShrink: 1,
  },
  legendValue: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.text,
    fontVariant: ['tabular-nums'],
  },
  legendAmountMuted: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  barsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 2,
  },
  barCard: {
    width: '48.5%',
    backgroundColor: COLORS.surfaceContainer,
    borderRadius: 14,
    padding: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  barCardSelected: {
    borderColor: COLORS.secondary,
    backgroundColor: COLORS.surfaceHigh,
  },
  barCardTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  barCardAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
    fontVariant: ['tabular-nums'],
  },
  barCardTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceHigh,
    overflow: 'hidden',
    marginTop: 2,
  },
  barCardFill: {
    height: '100%',
    borderRadius: 999,
  },
  barCardMeta: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
});
