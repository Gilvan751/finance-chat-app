/**
 * ReportPanel — painel de relatórios financeiros.
 *
 * Requisitos cobertos:
 * - R6.2: renderizar relatório em até 1 segundo
 * - R6.3: gráfico de pizza (categorias) e linha (saldo)
 * - R6.5: botão de exportação CSV
 * - R6.6: mensagem quando sem dados
 * - R7.3: responsivo 320px–1920px, banner para > 1920px
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
  LineChart, Line, XAxis, YAxis, CartesianGrid,
} from 'recharts';
import { api } from '../services/api.js';

const COLORS = ['#3b82f6','#10b981','#f59e0b','#ef4444','#8b5cf6','#ec4899','#06b6d4','#84cc16'];

function formatBRL(cents) {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// Hook: detectar viewport > 1920px (Req. 7.3)
function useWideViewport() {
  const [wide, setWide] = useState(window.innerWidth > 1920);
  useEffect(() => {
    const handler = () => setWide(window.innerWidth > 1920);
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);
  return wide;
}

export default function ReportPanel({ onClose }) {
  const isWide = useWideViewport();

  const today = new Date();
  const currentMonth = today.toISOString().slice(0, 7);
  const firstDay = `${currentMonth}-01`;
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0)
    .toISOString().split('T')[0];

  const [summary, setSummary] = useState(null);
  const [breakdown, setBreakdown] = useState([]);
  const [evolution, setEvolution] = useState([]);
  const [loading, setLoading] = useState(true);
  const [noData, setNoData] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setNoData(false);
    try {
      const [sumRes, brkRes, evoRes] = await Promise.all([
        api.getSummary(currentMonth).then(r => r?.json()),
        api.getByCategory(firstDay, lastDay).then(r => r?.json()),
        api.getBalanceEvolution(6).then(r => r?.json()),
      ]);

      setSummary(sumRes);
      setBreakdown(brkRes?.breakdown || []);
      setEvolution(evoRes?.evolution || []);

      const hasData = sumRes?.totalReceitas > 0 || sumRes?.totalDespesas > 0;
      setNoData(!hasData);
    } catch (err) {
      console.error('Erro ao carregar relatório:', err);
    } finally {
      setLoading(false);
    }
  }, [currentMonth, firstDay, lastDay]);

  useEffect(() => { loadData(); }, [loadData]);

  async function handleExportCSV() {
    try {
      const res = await api.exportCSV(firstDay, lastDay);
      if (!res) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `financas-${firstDay}-${lastDay}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Erro ao exportar CSV:', err);
    }
  }

  const evolutionData = evolution.map(e => ({
    name: e.mes,
    saldo: e.saldo / 100,
  }));

  return (
    <div className="flex flex-col h-full overflow-y-auto bg-gray-50">
      {/* Banner para viewport > 1920px (Req. 7.3) — sobreponível, não bloqueia */}
      {isWide && (
        <div
          role="status"
          className="sticky top-0 z-10 bg-yellow-100 border-b border-yellow-300 text-yellow-800 text-sm text-center py-2 px-4"
        >
          ⚠️ Esta tela foi otimizada para viewports até 1920px. Alguns elementos podem parecer esticados.
        </div>
      )}

      <div className="flex items-center justify-between px-4 py-3 bg-white border-b border-gray-200">
        <h2 className="text-base font-semibold text-gray-800">📊 Relatório — {currentMonth}</h2>
        <div className="flex gap-2">
          <button
            onClick={handleExportCSV}
            className="text-sm text-blue-600 hover:underline"
            aria-label="Exportar CSV"
          >
            ⬇ CSV
          </button>
          {onClose && (
            <button onClick={onClose} className="text-sm text-gray-400 hover:text-gray-600" aria-label="Fechar relatório">
              ✕
            </button>
          )}
        </div>
      </div>

      {loading && (
        <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">
          Carregando relatório…
        </div>
      )}

      {!loading && noData && (
        <div
          role="status"
          className="flex-1 flex items-center justify-center text-gray-400 text-sm"
        >
          Sem dados para o período selecionado. (Req. 6.6)
        </div>
      )}

      {!loading && !noData && (
        <div className="p-4 space-y-6">
          {/* Resumo mensal */}
          {summary && (
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white rounded-xl p-3 shadow-sm text-center">
                <p className="text-xs text-gray-500 mb-1">Receitas</p>
                <p className="text-sm font-semibold text-green-600">{formatBRL(summary.totalReceitas)}</p>
              </div>
              <div className="bg-white rounded-xl p-3 shadow-sm text-center">
                <p className="text-xs text-gray-500 mb-1">Despesas</p>
                <p className="text-sm font-semibold text-red-600">{formatBRL(summary.totalDespesas)}</p>
              </div>
              <div className="bg-white rounded-xl p-3 shadow-sm text-center">
                <p className="text-xs text-gray-500 mb-1">Saldo</p>
                <p className={`text-sm font-semibold ${summary.saldo >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                  {formatBRL(summary.saldo)}
                </p>
              </div>
            </div>
          )}

          {/* Gráfico de pizza — distribuição por categoria (Req. 6.3) */}
          {breakdown.length > 0 && (
            <div className="bg-white rounded-xl p-4 shadow-sm">
              <h3 className="text-sm font-medium text-gray-700 mb-3">Gastos por categoria</h3>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={breakdown}
                    dataKey="total"
                    nameKey="categoria"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ categoria, percentual }) => `${categoria} ${percentual}%`}
                  >
                    {breakdown.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => formatBRL(v)} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Gráfico de linha — evolução de saldo (Req. 6.3) */}
          {evolutionData.length > 0 && (
            <div className="bg-white rounded-xl p-4 shadow-sm">
              <h3 className="text-sm font-medium text-gray-700 mb-3">Evolução do saldo (6 meses)</h3>
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={evolutionData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `R$${v}`} />
                  <Tooltip formatter={(v) => formatBRL(v * 100)} />
                  <Line
                    type="monotone"
                    dataKey="saldo"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
