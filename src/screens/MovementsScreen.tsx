import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MovementModal } from '../components/MovementModal';
import { useFinance } from '../context/FinanceContext';
import { COLORS, MAX_CONTENT_WIDTH } from '../theme/colors';
import { Movement } from '../types/finance';
import { formatCurrency } from '../utils/calculations';

type FilterKind = 'todos' | 'ingreso' | 'egreso';

export function MovementsScreen() {
  const { user, movimientos, syncing, refreshDashboard, addMovement, removeMovement } =
    useFinance();

  const [filter, setFilter] = useState<FilterKind>('todos');
  const [search, setSearch] = useState('');
  const [modalVisible, setModalVisible] = useState(false);

  const moneda = user?.moneda || 'CLP';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movimientos.filter((m) => {
      if (filter !== 'todos' && m.tipo !== filter) return false;
      if (!q) return true;
      return (
        m.categoria.toLowerCase().includes(q) ||
        m.descripcion.toLowerCase().includes(q) ||
        m.fecha.includes(q)
      );
    });
  }, [movimientos, filter, search]);

  const totals = useMemo(() => {
    let ingresos = 0;
    let egresos = 0;
    for (const m of filtered) {
      if (m.tipo === 'ingreso') ingresos += Number(m.monto || 0);
      else egresos += Number(m.monto || 0);
    }
    return { ingresos, egresos };
  }, [filtered]);

  const confirmDelete = (mov: Movement) => {
    const runDelete = () => {
      removeMovement(mov.id).catch((err) => {
        const msg = err instanceof Error ? err.message : 'No se pudo eliminar.';
        Alert.alert('Error', msg);
      });
    };

    if (Platform.OS === 'web') {
      if (
        typeof window !== 'undefined' &&
        window.confirm(`¿Eliminar "${mov.descripcion || mov.categoria}"?`)
      ) {
        runDelete();
      }
      return;
    }

    Alert.alert(
      'Eliminar movimiento',
      `¿Seguro que deseas eliminar "${mov.descripcion || mov.categoria}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Eliminar', style: 'destructive', onPress: runDelete },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.pageCenter}>
        <View style={styles.header}>
          <Text style={styles.title}>Movimientos</Text>
          <Pressable style={styles.addBtn} onPress={() => setModalVisible(true)}>
            <Ionicons name="add" size={16} color={COLORS.onPrimaryContainer} />
            <Text style={styles.addBtnText}>Registrar</Text>
          </Pressable>
        </View>

        <View style={styles.controls}>
          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
            <TextInput
              style={styles.searchInput}
              value={search}
              onChangeText={setSearch}
              placeholder="Buscar por categoría, nota o fecha..."
              placeholderTextColor={COLORS.textMuted}
            />
            {search ? (
              <Pressable onPress={() => setSearch('')}>
                <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.filterRow}>
            {(['todos', 'ingreso', 'egreso'] as FilterKind[]).map((kind) => {
              const active = filter === kind;
              const label =
                kind === 'todos' ? 'Todos' : kind === 'ingreso' ? 'Ingresos' : 'Egresos';
              return (
                <Pressable
                  key={kind}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  onPress={() => setFilter(kind)}
                >
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.totalsBar}>
            <Text style={styles.totalItem}>
              Ingresos:{' '}
              <Text style={{ color: COLORS.income, fontWeight: '700' }}>
                {formatCurrency(totals.ingresos, moneda)}
              </Text>
            </Text>
            <Text style={styles.totalItem}>
              Egresos:{' '}
              <Text style={{ color: COLORS.expense, fontWeight: '700' }}>
                {formatCurrency(totals.egresos, moneda)}
              </Text>
            </Text>
          </View>
        </View>

        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={syncing}
              onRefresh={refreshDashboard}
              tintColor={COLORS.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Ionicons name="receipt-outline" size={34} color={COLORS.textMuted} />
              <Text style={styles.emptyTitle}>Sin movimientos para mostrar</Text>
              <Text style={styles.emptySub}>
                Toca "+ Registrar" arriba a la derecha para agregar un ingreso o egreso.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isIncome = item.tipo === 'ingreso';
            return (
              <View style={styles.rowCard}>
                <View style={styles.iconBox}>
                  <Ionicons
                    name={isIncome ? 'cash-outline' : 'receipt-outline'}
                    size={18}
                    color={isIncome ? COLORS.income : COLORS.expense}
                  />
                </View>
                <View style={styles.rowBody}>
                  <Text style={styles.rowTitle}>{item.descripcion || item.categoria}</Text>
                  <Text style={styles.rowMeta}>
                    {item.categoria} · {item.fecha}
                  </Text>
                </View>
                <View style={styles.rowRight}>
                  <Text
                    style={[
                      styles.rowAmount,
                      { color: isIncome ? COLORS.income : COLORS.expense },
                    ]}
                  >
                    {isIncome ? '+' : '-'}
                    {formatCurrency(item.monto, moneda)}
                  </Text>
                  <Pressable onPress={() => confirmDelete(item)} hitSlop={8}>
                    <Ionicons name="trash-outline" size={16} color={COLORS.textMuted} />
                  </Pressable>
                </View>
              </View>
            );
          }}
        />
      </View>

      <MovementModal
        visible={modalVisible}
        initialType={filter === 'ingreso' ? 'ingreso' : 'egreso'}
        onClose={() => setModalVisible(false)}
        onSubmit={addMovement}
      />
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
  controls: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
  },
  filterRow: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceContainer,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: 'center',
  },
  filterChipActive: {
    backgroundColor: COLORS.surfaceHigh,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  filterTextActive: {
    color: COLORS.text,
  },
  totalsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  totalItem: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 112,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  rowBody: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  rowMeta: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  rowRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  rowAmount: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 28,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 12,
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
});
