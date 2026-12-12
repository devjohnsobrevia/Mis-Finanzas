import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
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
import { COLORS, MAX_CONTENT_WIDTH } from '../theme/colors';
import {
  CreateMovementInput,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  MovementType,
} from '../types/finance';
import { getTodayISO } from '../utils/calculations';

interface MovementModalProps {
  visible: boolean;
  initialType?: MovementType;
  onClose: () => void;
  onSubmit: (input: CreateMovementInput) => Promise<void>;
}

export function MovementModal({
  visible,
  initialType = 'egreso',
  onClose,
  onSubmit,
}: MovementModalProps) {
  const [tipo, setTipo] = useState<MovementType>(initialType);
  const [categoria, setCategoria] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [monto, setMonto] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [fecha, setFecha] = useState(getTodayISO());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible) {
      setTipo(initialType);
      setCategoria(
        initialType === 'ingreso' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]
      );
      setMonto('');
      setDescripcion('');
      setFecha(getTodayISO());
      setError('');
    }
  }, [visible, initialType]);

  const categories = tipo === 'ingreso' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleSelectType = (nextType: MovementType) => {
    setTipo(nextType);
    setCategoria(nextType === 'ingreso' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
  };

  const handleSave = async () => {
    const parsedMonto = Number(monto.replace(/,/g, '.'));
    if (!Number.isFinite(parsedMonto) || parsedMonto <= 0) {
      setError('Ingresa un monto válido mayor a 0.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha.trim())) {
      setError('Usa el formato de fecha AAAA-MM-DD.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await onSubmit({
        tipo,
        categoria,
        monto: parsedMonto,
        descripcion: descripcion.trim() || categoria,
        fecha: fecha.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el movimiento.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Registrar movimiento</Text>
            <Pressable style={styles.closeBtn} onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={18} color={COLORS.text} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.segmentRow}>
              <Pressable
                style={[
                  styles.segmentBtn,
                  tipo === 'ingreso' && styles.segmentBtnActive,
                ]}
                onPress={() => handleSelectType('ingreso')}
              >
                <Text
                  style={[
                    styles.segmentText,
                    tipo === 'ingreso' && { color: COLORS.income },
                  ]}
                >
                  Ingreso
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.segmentBtn,
                  tipo === 'egreso' && styles.segmentBtnActive,
                ]}
                onPress={() => handleSelectType('egreso')}
              >
                <Text
                  style={[
                    styles.segmentText,
                    tipo === 'egreso' && { color: COLORS.expense },
                  ]}
                >
                  Egreso
                </Text>
              </Pressable>
            </View>

            <Text style={styles.label}>Concepto / Descripción</Text>
            <TextInput
              style={styles.input}
              value={descripcion}
              onChangeText={setDescripcion}
              placeholder="Ej. Supermercado o Bono"
              placeholderTextColor={COLORS.textMuted}
            />

            <Text style={styles.label}>Monto</Text>
            <TextInput
              style={[styles.input, styles.numericInput]}
              value={monto}
              onChangeText={setMonto}
              placeholder="1250.00"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="decimal-pad"
            />

            <Text style={styles.label}>Categoría</Text>
            <View style={styles.chipsWrap}>
              {categories.map((cat) => {
                const selected = categoria === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setCategoria(cat)}
                    style={[styles.chip, selected && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                      {cat}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Fecha (AAAA-MM-DD)</Text>
            <TextInput
              style={styles.input}
              value={fecha}
              onChangeText={setFecha}
              placeholder="2026-12-12"
              placeholderTextColor={COLORS.textMuted}
            />

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <Pressable
              style={[styles.submitBtn, submitting && styles.disabledBtn]}
              onPress={handleSave}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color={COLORS.onPrimaryContainer} />
              ) : (
                <Text style={styles.submitText}>
                  Guardar {tipo === 'ingreso' ? 'ingreso' : 'egreso'}
                </Text>
              )}
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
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
  segmentRow: {
    flexDirection: 'row',
    gap: 6,
    padding: 4,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 999,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: COLORS.surfaceHigh,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.text,
    backgroundColor: COLORS.surface,
  },
  numericInput: {
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 4,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  chipActive: {
    backgroundColor: COLORS.primaryContainer,
    borderColor: COLORS.primaryContainer,
  },
  chipText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  chipTextActive: {
    color: COLORS.onPrimaryContainer,
    fontWeight: '700',
  },
  errorText: {
    color: COLORS.error,
    fontSize: 13,
    marginTop: 10,
    fontWeight: '600',
  },
  submitBtn: {
    marginTop: 18,
    marginBottom: 10,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: COLORS.primaryContainer,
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
