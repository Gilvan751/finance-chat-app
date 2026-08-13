/**
 * Formulário de Login.
 *
 * Requisito 1.6: validação inline imediata ao esvaziar campo (onChange).
 * Exibe mensagens para ambos os campos quando ambos estiverem vazios.
 */

import React, { useState } from 'react';

export default function LoginForm({ onSubmit, loading, serverError }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState({ email: false, password: false });

  // Validação inline imediata — dispara ao esvaziar o campo (Requisito 1.6)
  const emailError = touched.email && !email.trim()
    ? 'O campo e-mail é obrigatório.'
    : null;

  const passwordError = touched.password && !password
    ? 'O campo senha é obrigatório.'
    : null;

  function handleEmailChange(e) {
    setEmail(e.target.value);
    if (!touched.email) setTouched(t => ({ ...t, email: true }));
  }

  function handlePasswordChange(e) {
    setPassword(e.target.value);
    if (!touched.password) setTouched(t => ({ ...t, password: true }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    // Marcar ambos como tocados para exibir erros
    setTouched({ email: true, password: true });
    if (!email.trim() || !password) return;
    onSubmit(email, password);
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Formulário de login">
      <div className="mb-4">
        <label
          htmlFor="email"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          E-mail
        </label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={handleEmailChange}
          aria-describedby={emailError ? 'email-error' : undefined}
          aria-invalid={!!emailError}
          className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500
            ${emailError ? 'border-red-500 focus:ring-red-300' : 'border-gray-300'}`}
          placeholder="seu@email.com"
          disabled={loading}
        />
        {emailError && (
          <p id="email-error" role="alert" className="mt-1 text-sm text-red-600">
            {emailError}
          </p>
        )}
      </div>

      <div className="mb-6">
        <label
          htmlFor="password"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          Senha
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={handlePasswordChange}
          aria-describedby={passwordError ? 'password-error' : undefined}
          aria-invalid={!!passwordError}
          className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500
            ${passwordError ? 'border-red-500 focus:ring-red-300' : 'border-gray-300'}`}
          placeholder="••••••••"
          disabled={loading}
        />
        {passwordError && (
          <p id="password-error" role="alert" className="mt-1 text-sm text-red-600">
            {passwordError}
          </p>
        )}
      </div>

      {serverError && (
        <p role="alert" className="mb-4 text-sm text-red-600 text-center">
          {serverError}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full py-2 px-4 bg-primary-600 hover:bg-primary-700 text-white font-medium
                   rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? 'Entrando…' : 'Entrar'}
      </button>
    </form>
  );
}
