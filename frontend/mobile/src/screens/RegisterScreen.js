/**
 * Tela de Cadastro — mobile.
 * Validação de senha em tempo real (Req. 1.7).
 */

import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { useAuth } from '../hooks/useAuth.js';

const PASSWORD_RULES = [
  { label: 'Mínimo 8 caracteres', test: p => p.length >= 8 },
  { label: 'Ao menos uma letra maiúscula', test: p => /[A-Z]/.test(p) },
  { label: 'Ao menos uma letra minúscula', test: p => /[a-z]/.test(p) },
  { label: 'Ao menos um número', test: p => /[0-9]/.test(p) },
];

export default function RegisterScreen({ navigation }) {
  const { register, loading, error } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState({ email: false, password: false });

  const passwordRuleResults = PASSWORD_RULES.map(r => ({ ...r, ok: r.test(password) }));
  const passwordValid = passwordRuleResults.every(r => r.ok);

  async function handleRegister() {
    setTouched({ email: true, password: true });
    if (!email.trim() || !passwordValid) return;
    const ok = await register(email, password);
    if (ok) navigation.replace('Login');
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Finance Chat</Text>
        <Text style={styles.subtitle}>Crie sua conta gratuita</Text>

        <Text style={styles.label}>E-mail</Text>
        <TextInput
          style={[styles.input, touched.email && !email.trim() && styles.inputError]}
          value={email}
          onChangeText={setEmail}
          onBlur={() => setTouched(t => ({ ...t, email: true }))}
          keyboardType="email-address"
          autoCapitalize="none"
          placeholder="seu@email.com"
          placeholderTextColor="#9ca3af"
          accessibilityLabel="E-mail"
        />
        {touched.email && !email.trim() && (
          <Text style={styles.errorText} accessibilityRole="alert">O campo e-mail é obrigatório.</Text>
        )}

        <Text style={styles.label}>Senha</Text>
        <TextInput
          style={[styles.input, touched.password && !passwordValid && styles.inputError]}
          value={password}
          onChangeText={text => { setPassword(text); setTouched(t => ({ ...t, password: true })); }}
          secureTextEntry
          placeholder="••••••••"
          placeholderTextColor="#9ca3af"
          accessibilityLabel="Senha"
        />

        {/* Indicadores de força da senha em tempo real (Req. 1.7) */}
        {touched.password && (
          <View style={styles.rulesContainer} accessibilityLabel="Requisitos da senha">
            {passwordRuleResults.map(r => (
              <Text key={r.label} style={[styles.ruleText, r.ok ? styles.ruleOk : styles.ruleFail]}>
                {r.ok ? '✓' : '✗'} {r.label}
              </Text>
            ))}
          </View>
        )}

        {error && !loading && (
          <Text style={styles.serverError} accessibilityRole="alert">{error}</Text>
        )}

        {/* Área mínima 44pt (Req. 7.4) */}
        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleRegister}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel={loading ? 'Criando conta…' : 'Criar conta'}
        >
          <Text style={styles.buttonText}>{loading ? 'Criando conta…' : 'Criar conta'}</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate('Login')} style={styles.link}>
          <Text style={styles.linkText}>Já tem conta? Entrar</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#f9fafb' },
  container: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#1f2937', textAlign: 'center', marginBottom: 6 },
  subtitle: { fontSize: 14, color: '#6b7280', textAlign: 'center', marginBottom: 28 },
  label: { fontSize: 14, fontWeight: '500', color: '#374151', marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 15,
    backgroundColor: '#fff', color: '#111827', marginBottom: 4,
  },
  inputError: { borderColor: '#ef4444' },
  errorText: { fontSize: 12, color: '#ef4444', marginBottom: 8 },
  rulesContainer: { marginBottom: 12 },
  ruleText: { fontSize: 12, marginVertical: 1 },
  ruleOk: { color: '#16a34a' },
  ruleFail: { color: '#ef4444' },
  serverError: { fontSize: 13, color: '#ef4444', textAlign: 'center', marginBottom: 12 },
  button: {
    backgroundColor: '#2563eb', borderRadius: 10,
    paddingVertical: 14, alignItems: 'center', marginTop: 8,
  },
  buttonDisabled: { backgroundColor: '#93c5fd' },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  link: { marginTop: 16, alignItems: 'center', minHeight: 44, justifyContent: 'center' },
  linkText: { fontSize: 14, color: '#2563eb' },
});
