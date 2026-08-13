/**
 * ReportsScreen — tela de relatórios para mobile.
 * Compartilha os endpoints da mesma API REST do web (Req. 7.5).
 * Exportação via Share API do Expo.
 */

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, ActivityIndicator, Share,
} from 'react-native';
import { api } from '../services/api.js';

function formatBRL(cents) {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function ReportsScreen() {
  const today = new Date();
  const currentMonth = today.toISOString().slice(0, 7);
  const firstDay = `${currentMonth}-01`;
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0)
    .toISOString().split('T')[0];

  const [summary, setSummary] = useState(null);
  const [breakdown, setBreakdown] = useState([]);
  const [loading, setLoading] = useState(true);
  const [noData, setNoData] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [sumRes, brkRes] = await Promise.all([
        api.getSummary(currentMonth).then(r => r.json()),
        api.getByCategory(firstDay, lastDay).then(r => r.json()),
      ]);

      setSummary(sumRes);
      setBreakdown(brkRes?.breakdown || []);
      setNoData(!sumRes?.totalReceitas && !sumRes?.totalDespesas);
    } catch (err) {
      console.error('Erro ao carregar relatório:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleExportCSV() {
    try {
      const res = await api.exportCSV(firstDay, lastDay);
      const text = await res.text();

      // Usar Share API do Expo para exportar (Req. 7.4)
      await Share.share({
        message: text,
        title: `Finanças ${currentMonth}.csv`,
      });
    } catch (err) {
      console.error('Erro ao exportar:', err);
    }
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Carregando relatório…</Text>
      </View>
    );
  }

  if (noData) {
    return (
      <View style={styles.centered}>
        <Text style={styles.noDataText}>
          Sem dados para {currentMonth}.{'\n'}Registre transações para ver o relatório.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.headerRow}>
        <Text style={styles.title}>📊 {currentMonth}</Text>
        <TouchableOpacity
          onPress={handleExportCSV}
          style={styles.exportBtn}
          accessibilityRole="button"
          accessibilityLabel="Exportar CSV"
        >
          <Text style={styles.exportBtnText}>⬇ CSV</Text>
        </TouchableOpacity>
      </View>

      {/* Resumo mensal */}
      {summary && (
        <View style={styles.summaryGrid}>
          <View style={[styles.summaryCard, styles.cardReceita]}>
            <Text style={styles.summaryLabel}>Receitas</Text>
            <Text style={[styles.summaryValue, styles.textReceita]}>
              {formatBRL(summary.totalReceitas)}
            </Text>
          </View>
          <View style={[styles.summaryCard, styles.cardDespesa]}>
            <Text style={styles.summaryLabel}>Despesas</Text>
            <Text style={[styles.summaryValue, styles.textDespesa]}>
              {formatBRL(summary.totalDespesas)}
            </Text>
          </View>
          <View style={[styles.summaryCard, styles.cardSaldo]}>
            <Text style={styles.summaryLabel}>Saldo</Text>
            <Text style={[
              styles.summaryValue,
              summary.saldo >= 0 ? styles.textReceita : styles.textDespesa,
            ]}>
              {formatBRL(summary.saldo)}
            </Text>
          </View>
        </View>
      )}

      {/* Gastos por categoria */}
      {breakdown.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Gastos por categoria</Text>
          {breakdown.map((item, i) => (
            <View key={item.categoria} style={styles.categoryRow}>
              <View style={styles.categoryInfo}>
                <Text style={styles.categoryName}>{item.categoria}</Text>
                <Text style={styles.categoryValue}>{formatBRL(item.total)}</Text>
              </View>
              {/* Barra de progresso */}
              <View style={styles.barContainer}>
                <View style={[styles.barFill, { width: `${item.percentual}%` }]} />
              </View>
              <Text style={styles.percentual}>{item.percentual}%</Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  content: { padding: 16 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  loadingText: { marginTop: 12, fontSize: 14, color: '#6b7280' },
  noDataText: { fontSize: 15, color: '#9ca3af', textAlign: 'center', lineHeight: 24 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 18, fontWeight: 'bold', color: '#1f2937' },
  exportBtn: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12 },
  exportBtnText: { fontSize: 14, color: '#2563eb', fontWeight: '600' },
  summaryGrid: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  summaryCard: { flex: 1, borderRadius: 12, padding: 12, alignItems: 'center' },
  cardReceita: { backgroundColor: '#f0fdf4' },
  cardDespesa: { backgroundColor: '#fef2f2' },
  cardSaldo: { backgroundColor: '#eff6ff' },
  summaryLabel: { fontSize: 11, color: '#6b7280', marginBottom: 4 },
  summaryValue: { fontSize: 13, fontWeight: 'bold' },
  textReceita: { color: '#16a34a' },
  textDespesa: { color: '#dc2626' },
  section: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16 },
  sectionTitle: { fontSize: 15, fontWeight: '600', color: '#374151', marginBottom: 12 },
  categoryRow: { marginBottom: 12 },
  categoryInfo: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  categoryName: { fontSize: 13, color: '#374151' },
  categoryValue: { fontSize: 13, fontWeight: '600', color: '#1f2937' },
  barContainer: { height: 6, backgroundColor: '#e5e7eb', borderRadius: 3, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: '#3b82f6', borderRadius: 3 },
  percentual: { fontSize: 11, color: '#6b7280', marginTop: 2, textAlign: 'right' },
});
