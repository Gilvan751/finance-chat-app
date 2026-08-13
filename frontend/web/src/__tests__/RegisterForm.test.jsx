/**
 * Testes do RegisterForm.
 * Cobre Requisito 1.7: validação de senha em tempo real.
 */

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RegisterForm from '../components/RegisterForm.jsx';

describe('RegisterForm', () => {
  it('deve renderizar campos de e-mail e senha', () => {
    render(<RegisterForm onSubmit={vi.fn()} loading={false} serverError={null} />);
    expect(screen.getByLabelText(/e-mail/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/senha/i)).toBeInTheDocument();
  });

  it('deve mostrar indicadores de força da senha ao digitar (Req. 1.7)', async () => {
    const user = userEvent.setup();
    render(<RegisterForm onSubmit={vi.fn()} loading={false} serverError={null} />);

    await user.type(screen.getByLabelText(/senha/i), 'abc');

    expect(screen.getByText(/mínimo 8 caracteres/i)).toBeInTheDocument();
    expect(screen.getByText(/ao menos uma letra maiúscula/i)).toBeInTheDocument();
    expect(screen.getByText(/ao menos um número/i)).toBeInTheDocument();
  });

  it('deve marcar como ✓ os requisitos atendidos', async () => {
    const user = userEvent.setup();
    render(<RegisterForm onSubmit={vi.fn()} loading={false} serverError={null} />);

    await user.type(screen.getByLabelText(/senha/i), 'Senha1');

    // Maiúscula e minúscula e número estão presentes
    const items = screen.getAllByRole('listitem');
    const maiuscula = items.find(i => i.textContent.includes('maiúscula'));
    const numero    = items.find(i => i.textContent.includes('número'));

    expect(maiuscula?.textContent).toContain('✓');
    expect(numero?.textContent).toContain('✓');
  });

  it('não deve chamar onSubmit com senha inválida', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<RegisterForm onSubmit={onSubmit} loading={false} serverError={null} />);

    await user.type(screen.getByLabelText(/e-mail/i), 'user@test.com');
    await user.type(screen.getByLabelText(/senha/i), 'fraca');
    await user.click(screen.getByRole('button', { name: /criar conta/i }));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('deve chamar onSubmit com senha válida', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<RegisterForm onSubmit={onSubmit} loading={false} serverError={null} />);

    await user.type(screen.getByLabelText(/e-mail/i), 'user@test.com');
    await user.type(screen.getByLabelText(/senha/i), 'Senha123');
    await user.click(screen.getByRole('button', { name: /criar conta/i }));

    expect(onSubmit).toHaveBeenCalledWith('user@test.com', 'Senha123');
  });

  it('deve exibir erro de servidor quando fornecido', () => {
    render(<RegisterForm onSubmit={vi.fn()} loading={false} serverError="E-mail já cadastrado." />);
    expect(screen.getByText('E-mail já cadastrado.')).toBeInTheDocument();
  });
});
