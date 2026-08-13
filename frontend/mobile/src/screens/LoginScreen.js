/**
 * Tela de Login — mobile.
 * Validação inline ao perder foco (onBlur) — Requisito 1.6.
 */

import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { useAuth } from '../hooks/useAuth.js';

export default function LoginScreen({ navigation }) {
  const { login, loading, error } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState({ email: false, password: false });

  const emailError = touched.email && !email.trim()
    ? 'O campo e-mail é obrigatório.' : null;
  const passwordError = touched.password && !password
    ? 'O campo senha é obrigatório.' : null;

  async function handleLogin() {
    setTouched({ email: true, password: true });
    if (!email.trim() || !password) return;
    const ok = await login(email, password);
    if (ok) navigation.replace('Chat');
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Finance Chat</Text>
        <Text style={styles.subtitle}>Entre na sua conta</Text>

        {/* Campo e-mail */}
        <Text style={styles.label}>E-mail</Text>
        <TextInput
          style={[styles.input, emailError && styles.inputError]}
          value={email}
          onChangeText={setEmail}
          onBlur={() => setTouched(t => ({ ...t, email: true }))}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          placeholder="seu@email.com"
          placeholderTextColor="#9ca3af"
          accessibilityLabel="E-mail"
          accessibilityHint="Digite seu endereço de e-mail"
        />
        {emailError && (
          <Text style={styles.errorText} accessibilityRole="alert">{emailError}</Text>
        )}

        {/* Campo senha */}
        <Text style={styles.label}>Senha</Text>
        <TextInput
          style={[styles.input, passwordError && styles.inputError]}
          value={password}
          onChangeText={setPassword}
          onBlur={() => setTouched(t => ({ ...t, password: true }))}
          secureTextEntry
          autoComplete="password"
          placeholder="••••••••"
          placeholderTextColor="#9ca3af"
          accessibilityLabel="Senha"
          accessibilityHint="Digite sua senha"
        />
        {passwordError && (
          <Text style={styles.errorText} accessibilityRole="alert">{passwordError}</Text>
        )}

        {/* Erro do servidor */}
        {error && !loading && (
          <Text style={styles.serverError} accessibilityRole="alert">{error}</Text>
        )}

        {/* Botão Entrar — área mínima 44x44 pt (Req. 7.4) */}
        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleLogin}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel={loading ? 'Entrando…' : 'Entrar'}
          accessibilityState={{ disabled: loading }}
        >
          <Text style={styles.buttonText}>{loading ? 'Entrando…' : 'Entrar'}</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate('Register')} style={styles.link}>
          <Text style={styles.linkText}>Não tem conta? Cadastre-se</Text>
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
  errorText: { fontSize: 12, color: '#ef4444', marginBottom: 12 },
  serverError: { fontSize: 13, color: '#ef4444', textAlign: 'center', marginBottom: 12 },
  button: {
    backgroundColor: '#2563eb', borderRadius: 10,
    paddingVertical: 14, alignItems: 'center',  // >= 44pt (Req. 7.4)
    marginTop: 8,
  },
  buttonDisabled: { backgroundColor: '#93c5fd' },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  link: { marginTop: 16, alignItems: 'center', minHeight: 44, justifyContent: 'center' },
  linkText: { fontSize: 14, color: '#2563eb' },
});
