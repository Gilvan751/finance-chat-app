/**
 * Bolha de confirmação de transação.
 *
 * Exibe valor, categoria inferida e tipo antes de persistir (Req. 2.4).
 * Permite corrigir categoria (Req. 3.3).
 */

import React, { useState } from 'react';

function formatCents(cents) {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function TransactionConfirm({ parseResult, categories, onConfirm, onCorrectCategory, onCancel }) {
  const [showCategories, setShowCategories] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);

  const categoria = selectedCategory
    ? categories.find(c => c.id === selectedCategory)?.nome
    : parseResult.categoriaSugerida;

  const tipoLabel = parseResult.tipo === 'receita' ? '💰 Receita' : '💸 Despesa';
  const tipoColor = parseResult.tipo === 'receita' ? 'text-green-600' : 'text-red-600';

  function handleConfirm() {
    onConfirm(parseResult, selectedCategory || null);
  }

  function handleSelectCategory(catId) {
    setSelectedCategory(catId);
    setShowCategories(false);
    onCorrectCategory?.(catId);
  }

  return (
    <div
      className="bg-blue-50 border border-blue-200 rounded-xl p-4 max-w-sm"
      role="region"
      aria-label="Confirmação de transação"
    >
      <p className="text-sm text-blue-700 font-medium mb-2">Confirmar transação?</p>

      <div className="space-y-1 mb-4">
        <div className="flex justify-between text-sm">
          <span className="text-gray-500">Valor</span>
          <span className="font-semibold text-gray-800">{formatCents(parseResult.cents)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-500">Tipo</span>
          <span className={`font-medium ${tipoColor}`}>{tipoLabel}</span>
        </div>
        <div className="flex justify-between text-sm items-center">
          <span className="text-gray-500">Categoria</span>
          <div className="flex items-center gap-2">
            <span className="font-medium text-gray-800">{categoria}</span>
            <button
              onClick={() => setShowCategories(v => !v)}
              className="text-xs text-blue-600 hover:underline"
              aria-label="Corrigir categoria"
            >
              Corrigir
            </button>
          </div>
        </div>
      </div>

      {/* Lista de categorias para seleção manual (Req. 3.3) */}
      {showCategories && (
        <div className="mb-3 bg-white border border-gray-200 rounded-lg max-h-40 overflow-y-auto" role="listbox" aria-label="Selecione uma categoria">
          {categories.map(cat => (
            <button
              key={cat.id}
              role="option"
              aria-selected={cat.id === selectedCategory}
              onClick={() => handleSelectCategory(cat.id)}
              className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50 transition-colors border-b last:border-b-0"
            >
              {cat.nome}
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <button
          onClick={handleConfirm}
          className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          Confirmar
        </button>
        <button
          onClick={onCancel}
          className="flex-1 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-medium rounded-lg transition-colors"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}
