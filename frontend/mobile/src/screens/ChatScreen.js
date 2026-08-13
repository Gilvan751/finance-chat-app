/**
 * ChatScreen — tela de chat financeiro para mobile.
 *
 * Requisitos cobertos:
 * - R7.1: usa módulo compartilhado NLP_Engine
 * - R7.4: suporte a teclado nativo (KeyboardAvoidingView)
 * - R7.4: componentes de confirmação com área mínima 44x44 pontos
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  StyleSheet, KeyboardAvoidingView, Platform,
  Alert, ScrollView,
} from 'react-native';
import { useAuth } from '../hooks/useAuth.js';
import { api } from '../services/api.js';

// Importar NLP do módulo compartilhado (Req. 7.1)
let parseNLP;
try {
  parseNLP = require('../../../../shared/nlp/index.js').parse;
} catch {
  // Fallback simples para dev sem módulo compartilhado linkado
  parseNLP = (msg) => {
    const match = msg.match(/R?\$?\s*(\d+(?:[,.]\d{1,2})?)\s*reais?/i)
      || msg.match(/R\$\s*(\d+(?:[,.]\d{1,2})?)/i);
    if (!match) return { success: false, erro: 'VALUE_NOT_FOUND' };
    const cents = Math.round(parseFloat(match[1].replace(',', '.')) * 100);
    const tipo = /gastei|paguei|comprei/i.test(msg) ? 'despesa' : 'receita';
    return { success: true, cents, tipo, descricao: msg, categoriaSugerida: 'Outros', intencao: 'registro' };
  };
}

function formatBRL(cents) {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

const TODAY = new Date().toISOString().split('T')[0];

export default function ChatScreen() {
  const { logout } = useAuth();
  const [messages, setMessages] = useState([
    { id: '0', from: 'agent', text: '👋 Olá! Registre uma transação como "gastei 50 reais no almoço".' },
  ]);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showCategories, setShowCategories] = useState(false);
  const flatListRef = useRef(null);

  // Buscar categorias ao montar
  useEffect(() => {
    api.getCategories()
      .then(r => r.json())
      .then(data => { if (data?.categories) setCategories(data.categories); })
      .catch(() => {});
  }, []);

  function addMsg(from, text) {
    setMessages(prev => [...prev, { id: String(Date.now() + Math.random()), from, text }]);
  }

  async function handleSend() {
    const text = input.trim();
    if (!text || loading) return;
    setInput('');
    addMsg('user', text);

    const result = parseNLP(text);

    if (result.intencao === 'consulta_meta') return handleGoals();
    if (result.intencao === 'consulta_relatorio') return handleReport();
    if (result.intencao === 'dica') return handleTips();

    if (!result.success) {
      addMsg('agent', '🤔 Não entendi o valor. Tente algo como "gastei 50 reais no almoço".');
      return;
    }

    // Exibir confirmação (Req. 2.4)
    setPending(result);
  }

  // Confirmar transação — área mínima 44x44pt nos botões (Req. 7.4)
  async function handleConfirm(catOverride) {
    setPending(null);
    setShowCategories(false);
    setLoading(true);
    const catId = catOverride
      || categories.find(c => c.nome === pending?.categoriaSugerida)?.id
      || categories.find(c => c.nome === 'Outros')?.id;

    try {
      const res = await api.createTransaction({
        tipo: pending.tipo,
        valor: pending.cents,
        descricao: pending.descricao,
        category_id: catId,
        data: TODAY,
      });
      const data = await res.json();
      if (!res.ok) {
        addMsg('agent', `❌ Erro: ${data.error}`);
        return;
      }
      addMsg('agent', `✅ ${pending.tipo === 'receita' ? 'Receita' : 'Despesa'} de ${formatBRL(pending.cents)} registrada!`);
      fetchTips();
    } catch {
      addMsg('agent', '❌ Problema ao salvar. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoals() {
    setLoading(true);
    try {
      const res = await api.getGoals('ativa');
      const data = await res.json();
      if (!data.goals?.length) {
        addMsg('agent', 'Sem metas ativas. Diga "quero economizar X reais até DD/MM".');
      } else {
        addMsg('agent', data.goals.map(g =>
          `📌 ${g.descricao}: ${g.percentual}% (${formatBRL(g.valor_acumulado)} de ${formatBRL(g.valor_alvo)})`
        ).join('\n'));
      }
    } finally { setLoading(false); }
  }

  async function handleReport() {
    const mes = new Date().toISOString().slice(0, 7);
    setLoading(true);
    try {
      const res = await api.getSummary(mes);
      const d = await res.json();
      addMsg('agent', `📊 ${mes}:\n💰 ${formatBRL(d.totalReceitas)}\n💸 ${formatBRL(d.totalDespesas)}\n📈 ${formatBRL(d.saldo)}`);
    } finally { setLoading(false); }
  }

  async function fetchTips() {
    try {
      const res = await api.getTips();
      const data = await res.json();
      data.tips?.forEach(t => addMsg('agent', t.mensagem));
    } catch { /* silencioso */ }
  }

  async function handleTips() {
    await fetchTips();
  }

  function renderMessage({ item }) {
    const isUser = item.from === 'user';
    return (
      <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAgent]}>
        <Text style={[styles.bubbleText, isUser && styles.bubbleTextUser]}>
          {item.text}
        </Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>💬 Finance Chat</Text>
        <TouchableOpacity
          onPress={logout}
          style={styles.logoutBtn}
          accessibilityRole="button"
          accessibilityLabel="Sair da conta"
        >
          <Text style={styles.logoutText}>Sair</Text>
        </TouchableOpacity>
      </View>

      {/* Lista de mensagens */}
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={item => item.id}
        renderItem={renderMessage}
        contentContainerStyle={styles.messageList}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        accessibilityLabel="Conversa financeira"
      />

      {/* Confirmação de transação (Req. 2.4, 7.4) */}
      {pending && (
        <View style={styles.confirmBox}>
          <Text style={styles.confirmTitle}>Confirmar transação?</Text>
          <View style={styles.confirmRow}>
            <Text style={styles.confirmLabel}>Valor</Text>
            <Text style={styles.confirmValue}>{formatBRL(pending.cents)}</Text>
          </View>
          <View style={styles.confirmRow}>
            <Text style={styles.confirmLabel}>Tipo</Text>
            <Text style={[styles.confirmValue, pending.tipo === 'receita' ? styles.receita : styles.despesa]}>
              {pending.tipo === 'receita' ? '💰 Receita' : '💸 Despesa'}
            </Text>
          </View>
          <View style={styles.confirmRow}>
            <Text style={styles.confirmLabel}>Categoria</Text>
            <TouchableOpacity
              onPress={() => setShowCategories(v => !v)}
              style={styles.catBtn}
              accessibilityRole="button"
              accessibilityLabel="Selecionar categoria"
            >
              <Text style={styles.catBtnText}>{pending.categoriaSugerida} ▾</Text>
            </TouchableOpacity>
          </View>

          {/* Lista de categorias (Req. 3.3) — área mínima 44pt */}
          {showCategories && (
            <ScrollView style={styles.catList} nestedScrollEnabled>
              {categories.map(cat => (
                <TouchableOpacity
                  key={cat.id}
                  style={styles.catItem}
                  onPress={() => {
                    setPending(p => ({ ...p, categoriaSugerida: cat.nome, _catId: cat.id }));
                    setShowCategories(false);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Selecionar ${cat.nome}`}
                >
                  <Text style={styles.catItemText}>{cat.nome}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}

          {/* Botões de confirmação — área mínima 44x44pt (Req. 7.4) */}
          <View style={styles.confirmBtns}>
            <TouchableOpacity
              style={[styles.btnConfirm, styles.btnPrimary]}
              onPress={() => handleConfirm(pending._catId)}
              accessibilityRole="button"
              accessibilityLabel="Confirmar transação"
            >
              <Text style={styles.btnTextWhite}>Confirmar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btnConfirm, styles.btnSecondary]}
              onPress={() => { setPending(null); setShowCategories(false); }}
              accessibilityRole="button"
              accessibilityLabel="Cancelar transação"
            >
              <Text style={styles.btnTextGray}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Campo de entrada com teclado nativo (Req. 7.4) */}
      <View style={styles.inputRow}>
        <TextInput
          style={styles.textInput}
          value={input}
          onChangeText={setInput}
          placeholder='Ex: "gastei 50 reais no almoço"'
          placeholderTextColor="#9ca3af"
          editable={!loading && !pending}
          returnKeyType="send"
          onSubmitEditing={handleSend}
          accessibilityLabel="Digite sua mensagem"
        />
        <TouchableOpacity
          style={[styles.sendBtn, (!input.trim() || loading || !!pending) && styles.sendBtnDisabled]}
          onPress={handleSend}
          disabled={!input.trim() || loading || !!pending}
          accessibilityRole="button"
          accessibilityLabel="Enviar mensagem"
        >
          <Text style={styles.sendBtnText}>→</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#f9fafb' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: '#e5e7eb',
    minHeight: 56,
  },
  headerTitle: { fontSize: 17, fontWeight: 'bold', color: '#1f2937' },
  logoutBtn: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'flex-end' },
  logoutText: { fontSize: 14, color: '#6b7280' },
  messageList: { padding: 16, paddingBottom: 8 },
  bubble: { maxWidth: '80%', borderRadius: 16, padding: 12, marginBottom: 8 },
  bubbleUser: { alignSelf: 'flex-end', backgroundColor: '#2563eb', borderBottomRightRadius: 4 },
  bubbleAgent: { alignSelf: 'flex-start', backgroundColor: '#fff', borderBottomLeftRadius: 4, borderWidth: 1, borderColor: '#e5e7eb' },
  bubbleText: { fontSize: 14, color: '#1f2937', lineHeight: 20 },
  bubbleTextUser: { color: '#fff' },
  confirmBox: {
    backgroundColor: '#eff6ff', borderTopWidth: 1, borderTopColor: '#bfdbfe',
    padding: 16, marginHorizontal: 12, marginBottom: 8, borderRadius: 12,
  },
  confirmTitle: { fontSize: 14, fontWeight: '600', color: '#1e40af', marginBottom: 8 },
  confirmRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  confirmLabel: { fontSize: 13, color: '#6b7280' },
  confirmValue: { fontSize: 13, fontWeight: '600', color: '#1f2937' },
  receita: { color: '#16a34a' },
  despesa: { color: '#dc2626' },
  catBtn: { minHeight: 44, justifyContent: 'center' },
  catBtnText: { fontSize: 13, color: '#2563eb', fontWeight: '500' },
  catList: { maxHeight: 120, backgroundColor: '#fff', borderRadius: 8, marginBottom: 8 },
  catItem: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  catItemText: { fontSize: 14, color: '#1f2937' },
  confirmBtns: { flexDirection: 'row', gap: 8, marginTop: 8 },
  btnConfirm: { flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }, // Req. 7.4
  btnPrimary: { backgroundColor: '#2563eb' },
  btnSecondary: { backgroundColor: '#f3f4f6' },
  btnTextWhite: { color: '#fff', fontWeight: '600', fontSize: 14 },
  btnTextGray: { color: '#374151', fontWeight: '600', fontSize: 14 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 12, paddingVertical: 10,
    backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e5e7eb',
  },
  textInput: {
    flex: 1, borderWidth: 1, borderColor: '#d1d5db', borderRadius: 22,
    paddingHorizontal: 16, paddingVertical: 10, fontSize: 14,
    backgroundColor: '#f9fafb', color: '#111827', minHeight: 44, // Req. 7.4
  },
  sendBtn: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: '#2563eb', // Req. 7.4
    alignItems: 'center', justifyContent: 'center',
  },
  sendBtnDisabled: { backgroundColor: '#93c5fd' },
  sendBtnText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
});
