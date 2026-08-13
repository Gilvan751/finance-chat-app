import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import RegisterForm from '../components/RegisterForm.jsx';
import { useAuth } from '../hooks/useAuth.js';

export default function RegisterPage() {
  const { register, loading, error } = useAuth();
  const navigate = useNavigate();

  async function handleRegister(email, password) {
    const ok = await register(email, password);
    if (ok) navigate('/login');
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg p-8">
        <h1 className="text-2xl font-bold text-gray-800 mb-2 text-center">Finance Chat</h1>
        <p className="text-gray-500 text-center mb-8">Crie sua conta gratuita</p>
        <RegisterForm onSubmit={handleRegister} loading={loading} serverError={error} />
        <p className="mt-6 text-center text-sm text-gray-500">
          Já tem conta?{' '}
          <Link to="/login" className="text-primary-600 hover:underline font-medium">
            Entrar
          </Link>
        </p>
      </div>
    </div>
  );
}
