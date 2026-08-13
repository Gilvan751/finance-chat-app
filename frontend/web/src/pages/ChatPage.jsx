/**
 * ChatPage — página principal do app.
 * Layout responsivo: chat à esquerda, relatórios à direita em telas grandes.
 * Requisito 7.3: responsivo 320px–1920px.
 */

import React, { useState } from 'react';
import { useAuth } from '../hooks/useAuth.js';
import ChatInterface from '../components/ChatInterface.jsx';
import ReportPanel from '../components/ReportPanel.jsx';

export default function ChatPage() {
  const { logout } = useAuth();
  const [showReport, setShowReport] = useState(false);

  return (
    /* min-w-[320px] garante funcionalidade em viewport mínimo (Req. 7.3) */
    <div className="flex flex-col h-screen bg-gray-50 min-w-[320px] max-w-[1920px] mx-auto">
      {/* Header */}
      <header className="bg-white shadow-sm px-4 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-xl" aria-hidden="true">💬</span>
          <h1 className="text-lg font-bold text-gray-800">Finance Chat</h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowReport(v => !v)}
            className="text-sm text-blue-600 hover:underline"
            aria-label={showReport ? 'Voltar ao chat' : 'Ver relatórios'}
            aria-pressed={showReport}
          >
            {showReport ? '💬 Chat' : '📊 Relatórios'}
          </button>
          <button
            onClick={logout}
            className="text-sm text-gray-500 hover:text-red-600 transition-colors"
            aria-label="Sair da conta"
          >
            Sair
          </button>
        </div>
      </header>

      {/* Conteúdo principal */}
      <main className="flex-1 overflow-hidden">
        {/* Em telas lg+: layout dividido (chat | relatórios) */}
        <div className="flex h-full">
          <div className={`flex-1 overflow-hidden ${showReport ? 'hidden lg:flex' : 'flex'} flex-col`}>
            <ChatInterface onShowReport={() => setShowReport(true)} />
          </div>

          {(showReport) && (
            <div className="flex-1 overflow-hidden border-l border-gray-200">
              <ReportPanel onClose={() => setShowReport(false)} />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
