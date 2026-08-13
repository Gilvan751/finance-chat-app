/**
 * Bolha de mensagem do chat.
 * Suporta mensagens do usuário, do assistente e de erro.
 */

import React from 'react';

export default function ChatBubble({ message }) {
  const isUser = message.from === 'user';
  const isError = message.type === 'error';

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-3`}>
      <div
        className={`max-w-xs lg:max-w-md px-4 py-2.5 rounded-2xl text-sm
          ${isUser
            ? 'bg-primary-600 text-white rounded-br-sm'
            : isError
              ? 'bg-red-50 text-red-700 border border-red-200 rounded-bl-sm'
              : 'bg-white text-gray-800 shadow-sm border border-gray-100 rounded-bl-sm'
          }`}
        role={isError ? 'alert' : undefined}
      >
        {message.text}
      </div>
    </div>
  );
}
