/**
 * Chat_Interface — componente principal de chat financeiro.
 *
 * Requisitos cobertos:
 * - R2.4: exibir confirmação com valor, categoria e tipo antes de persistir
 * - R2.6: solicitar reformulação quando valor não encontrado
 * - R3.3: exibir lista de categorias ao corrigir
 * - R4.6: consultar metas via chat
 * - R5.6: exibir dicas do agente
 */

import React, { useState, useRef, useEffect } from 'react';
import ChatBubble from './ChatBubble.jsx';
import TransactionConfirm from './TransactionConfirm.jsx';
import AgentTip from './AgentTip.jsx';
import { useCategories } from '../hooks/useCategories.js';
import { api } from '../services/api.js';

// Importar NLP do módulo compartilhado (path relativo ao workspace)
// Na build, configurar alias em vite.config.js apontando para shared/
let parseNLP;
try {
  // Tenta importar o módulo compartilhado
  parseNLP = (await import('../../../../shared/nlp/index.js')).parse;
} catch {
  // Fallback: parse simples caso o import falhe no ambiente de dev
  parseNLP = (msg) => {
    const moneyMatch = msg.match(/R?\$?\s*(\d+(?:[,.]\d{1,2})?)\s*reais?/i)
      || msg.match(/R\$\s*(\d+(?:[,.]\d{1,2})?)/i);
    if (!moneyMatch) return { success: false, erro: 'VALUE_NOT_FOUND' };
    const cents = Math.round(parseFloat(moneyMatch[1].replace(',', '.')) * 100);
    const tipo = /gastei|paguei|comprei/i.test(msg) ? 'despesa' : 'receita';
    return { success: true, cents, tipo, descricao: msg, categoriaSugerida: 'Outros', intencao: 'registro' };
  };
}

const hoje = new Date();

function getDateStr() {
  return hoje.toISOString().split('T')[0];
}

export default function ChatInterface() {
  const [messages, setMessages] = useState([
    { id: 1, from: 'agent', text: '👋 Olá! Registre uma transação como "gastei 50 reais no almoço" ou pergunte "como estão minhas metas?"', type: 'text' }
  ]);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(null); // ParseResult aguardando confirmação
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);
  const { categories } = useCategories();

  // Scroll automático ao adicionar mensagens
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, pending]);

  function addMessage(from, text, type = 'text') {
    setMessages(prev => [...prev, { id: Date.now() + Math.random(), from, text, type }]);
  }

  async function handleSend(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    setInput('');
    addMessage('user', text);

    const result = parseNLP(text);

    // Intenções que não precisam de valor
    if (result.intencao === 'consulta_meta') {
      return handleGoalQuery();
    }
    if (result.intencao === 'consulta_relatorio') {
      return handleReportQuery();
    }
    if (result.intencao === 'dica') {
      return handleTipsQuery();
    }
    if (result.intencao === 'criar_meta') {
      return handleCreateGoal(result);
    }

    // Falha de extração (Req. 2.6)
    if (!result.success) {
      addMessage('agent', '🤔 Não entendi o valor. Tente algo como "gastei 50 reais no almoço".', 'error');
      return;
    }

    // Exibir confirmação antes de persistir (Req. 2.4)
    setPending(result);
  }

  async function handleConfirm(parseResult, categoryOverrideId) {
    setPending(null);
    setLoading(true);

    // Encontrar category_id pelo nome sugerido ou override
    let categoryId = categoryOverrideId;
    if (!categoryId) {
      const found = categories.find(c => c.nome === parseResult.categoriaSugerida);
      categoryId = found?.id || categories.find(c => c.nome === 'Outros')?.id;
    }

    try {
      const res = await api.createTransaction({
        tipo: parseResult.tipo,
        valor: parseResult.cents,
        descricao: parseResult.descricao,
        category_id: categoryId,
        data: getDateStr(),
      });

      if (!res) return;
      const data = await res.json();

      if (!res.ok) {
        addMessage('agent', `❌ Erro ao salvar: ${data.error}`, 'error');
        return;
      }

      const valorFmt = (parseResult.cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      addMessage('agent', `✅ ${parseResult.tipo === 'receita' ? 'Receita' : 'Despesa'} de ${valorFmt} registrada!`);

      // Buscar dicas do agente após registrar
      fetchTips();
    } catch {
      addMessage('agent', '❌ Ocorreu um problema ao salvar. Tente novamente.', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoalQuery() {
    setLoading(true);
    try {
      const res = await api.getGoals('ativa');
      if (!res) return;
      const data = await res.json();
      if (!res.ok || !data.goals?.length) {
        addMessage('agent', 'Você não tem metas ativas no momento. Diga "quero economizar X reais até DD/MM" para criar uma!');
        return;
      }
      const lines = data.goals.map(g =>
        `📌 ${g.descricao}: ${g.percentual}% (${(g.valor_acumulado / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} de ${(g.valor_alvo / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })})`
      );
      addMessage('agent', lines.join('\n'));
    } finally {
      setLoading(false);
    }
  }

  async function handleReportQuery() {
    const mes = hoje.toISOString().slice(0, 7);
    setLoading(true);
    try {
      const res = await api.getSummary(mes);
      if (!res) return;
      const data = await res.json();
      const receitas = (data.totalReceitas / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      const despesas = (data.totalDespesas / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      const saldo    = (data.saldo / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      addMessage('agent', `📊 Resumo de ${mes}:\n💰 Receitas: ${receitas}\n💸 Despesas: ${despesas}\n📈 Saldo: ${saldo}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleTipsQuery() {
    await fetchTips();
  }

  async function fetchTips() {
    try {
      const res = await api.getTips();
      if (!res) return;
      const data = await res.json();
      if (data.tips?.length) {
        setMessages(prev => [
          ...prev,
          ...data.tips.map(tip => ({ id: Date.now() + Math.random(), from: 'agent', type: 'tip', tip }))
        ]);
      }
    } catch {
      // silencioso — dicas são opcionais
    }
  }

  async function handleCreateGoal(result) {
    if (!result.cents || !result.prazo) {
      addMessage('agent', '❓ Para criar uma meta, diga algo como "quero economizar 500 reais até o fim do mês".');
      return;
    }
    setLoading(true);
    try {
      const res = await api.createGoal({
        descricao: 'Meta de economia',
        valor_alvo: result.cents,
        prazo: result.prazo,
      });
      if (!res) return;
      const data = await res.json();
      if (!res.ok) {
        addMessage('agent', `❌ ${data.error}`, 'error');
        return;
      }
      const valor = (result.cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      addMessage('agent', `🎯 Meta criada! Economizar ${valor} até ${result.prazo}.`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Lista de mensagens */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1" role="log" aria-label="Conversa financeira" aria-live="polite">
        {messages.map(msg =>
          msg.type === 'tip'
            ? <AgentTip key={msg.id} tip={msg.tip} />
            : <ChatBubble key={msg.id} message={msg} />
        )}

        {/* Confirmação pendente (Req. 2.4) */}
        {pending && (
          <div className="flex justify-start mb-3">
            <TransactionConfirm
              parseResult={pending}
              categories={categories}
              onConfirm={handleConfirm}
              onCancel={() => setPending(null)}
            />
          </div>
        )}

        {loading && (
          <div className="flex justify-start mb-3">
            <div className="bg-white border border-gray-100 rounded-2xl rounded-bl-sm px-4 py-2.5 text-sm text-gray-400 shadow-sm">
              …
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Campo de entrada */}
      <form onSubmit={handleSend} className="border-t border-gray-200 bg-white px-4 py-3 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder='Ex: "gastei 50 reais no almoço"'
          disabled={loading || !!pending}
          className="flex-1 px-4 py-2 border border-gray-300 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-gray-50"
          aria-label="Digite sua mensagem"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading || !!pending}
          className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium rounded-full transition-colors disabled:opacity-50"
          aria-label="Enviar mensagem"
        >
          Enviar
        </button>
      </form>
    </div>
  );
}
