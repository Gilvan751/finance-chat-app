/**
 * Formulário de Cadastro.
 * Validação de senha em tempo real (Requisito 1.7).
 */

import React, { useState } from 'react';

function validatePassword(password) {
  const errors = [];
  if (password.length < 8)         errors.push('Mínimo 8 caracteres');
  if (!/[A-Z]/.test(password))     errors.push('Ao menos uma letra maiúscula');
  if (!/[a-z]/.test(password))     errors.push('Ao menos uma letra minúscula');
  if (!/[0-9]/.test(password))     errors.push('Ao menos um número');
  return errors;
}

export default function RegisterForm({ onSubmit, loading, serverError }) {
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched]   = useState({ email: false, password: false });

  const passwordErrors = validatePassword(password);
  const emailError = touched.email && !email.trim()
    ? 'O campo e-mail é obrigatório.' : null;
  const passwordError = touched.password && passwordErrors.length > 0
    ? passwordErrors : null;

  function handleSubmit(e) {
    e.preventDefault();
    setTouched({ email: true, password: true });
    if (emailError || (passwordErrors.length > 0)) return;
    onSubmit(email, password);
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Formulário de cadastro">
      <div className="mb-4">
        <label htmlFor="reg-email" className="block text-sm font-medium text-gray-700 mb-1">
          E-mail
        </label>
        <input
          id="reg-email"
          type="email"
          value={email}
          onChange={e => { setEmail(e.target.value); setTouched(t => ({ ...t, email: true })); }}
          aria-invalid={!!emailError}
          className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500
            ${emailError ? 'border-red-500' : 'border-gray-300'}`}
          placeholder="seu@email.com"
          disabled={loading}
        />
        {emailError && (
          <p role="alert" className="mt-1 text-sm text-red-600">{emailError}</p>
        )}
      </div>

      <div className="mb-6">
        <label htmlFor="reg-password" className="block text-sm font-medium text-gray-700 mb-1">
          Senha
        </label>
        <input
          id="reg-password"
          type="password"
          value={password}
          onChange={e => { setPassword(e.target.value); setTouched(t => ({ ...t, password: true })); }}
          aria-invalid={touched.password && passwordErrors.length > 0}
          className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500
            ${touched.password && passwordErrors.length > 0 ? 'border-red-500' : 'border-gray-300'}`}
          placeholder="••••••••"
          disabled={loading}
        />
        {/* Indicadores de força da senha em tempo real */}
        {touched.password && (
          <ul className="mt-2 space-y-1" aria-live="polite">
            {['Mínimo 8 caracteres','Ao menos uma letra maiúscula','Ao menos uma letra minúscula','Ao menos um número'].map(rule => {
              const ok = !validatePassword(password).includes(rule);
              return (
                <li key={rule} className={`text-xs flex items-center gap-1 ${ok ? 'text-green-600' : 'text-red-500'}`}>
                  <span aria-hidden="true">{ok ? '✓' : '✗'}</span>
                  {rule}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {serverError && (
        <p role="alert" className="mb-4 text-sm text-red-600 text-center">{serverError}</p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full py-2 px-4 bg-primary-600 hover:bg-primary-700 text-white font-medium
                   rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? 'Criando conta…' : 'Criar conta'}
      </button>
    </form>
  );
}
