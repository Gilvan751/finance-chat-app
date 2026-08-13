/**
 * Bolha de dica do Agente Financeiro.
 */

import React from 'react';

const tipColors = {
  alerta:    'bg-yellow-50 border-yellow-200 text-yellow-800',
  economia:  'bg-green-50 border-green-200 text-green-800',
  destaque:  'bg-blue-50 border-blue-200 text-blue-800',
  orientacao:'bg-gray-50 border-gray-200 text-gray-700',
  neutro:    'bg-gray-50 border-gray-200 text-gray-700',
};

export default function AgentTip({ tip }) {
  const colorClass = tipColors[tip.tipo] || tipColors.neutro;

  return (
    <div className={`flex justify-start mb-3`}>
      <div className={`max-w-xs lg:max-w-md px-4 py-2.5 rounded-2xl rounded-bl-sm text-sm border ${colorClass}`}>
        {tip.mensagem}
      </div>
    </div>
  );
}
