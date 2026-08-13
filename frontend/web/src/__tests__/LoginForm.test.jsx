/**
 * Testes do LoginForm.
 * Cobre Requisito 1.6: validação inline imediata ao esvaziar campo.
 */

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoginForm from '../components/LoginForm.jsx';

describe('LoginForm', () => {
  it('deve renderizar campos de e-mail e senha', () => {
    render(<LoginForm onSubmit={vi.fn()} loading={false} serverError={null} />);
    expect(screen.getByLabelText(/e-mail/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/senha/i)).toBeInTheDocument();
  });

  it('deve exibir erro inline ao esvaziar o campo e-mail (Req. 1.6)', async () => {
    const user = userEvent.setup();
    render(<LoginForm onSubmit={vi.fn()} loading={false} serverError={null} />);

    const emailInput = screen.getByLabelText(/e-mail/i);
    await user.type(emailInput, 'a');
    await user.clear(emailInput);

    expect(await screen.findByText(/campo e-mail é obrigatório/i)).toBeInTheDocument();
  });

  it('deve exibir erro inline ao esvaziar o campo senha (Req. 1.6)', async () => {
    const user = userEvent.setup();
    render(<LoginForm onSubmit={vi.fn()} loading={false} serverError={null} />);

    const passwordInput = screen.getByLabelText(/senha/i);
    await user.type(passwordInput, 'a');
    await user.clear(passwordInput);

    expect(await screen.findByText(/campo senha é obrigatório/i)).toBeInTheDocument();
  });

  it('deve exibir erros para ambos os campos ao submeter vazio', async () => {
    const user = userEvent.setup();
    render(<LoginForm onSubmit={vi.fn()} loading={false} serverError={null} />);

    await user.click(screen.getByRole('button', { name: /entrar/i }));

    expect(await screen.findByText(/campo e-mail é obrigatório/i)).toBeInTheDocument();
    expect(await screen.findByText(/campo senha é obrigatório/i)).toBeInTheDocument();
  });

  it('não deve chamar onSubmit quando campos estão vazios', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<LoginForm onSubmit={onSubmit} loading={false} serverError={null} />);

    await user.click(screen.getByRole('button', { name: /entrar/i }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('deve chamar onSubmit com email e senha quando preenchidos', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<LoginForm onSubmit={onSubmit} loading={false} serverError={null} />);

    await user.type(screen.getByLabelText(/e-mail/i), 'user@test.com');
    await user.type(screen.getByLabelText(/senha/i), 'Senha123');
    await user.click(screen.getByRole('button', { name: /entrar/i }));

    expect(onSubmit).toHaveBeenCalledWith('user@test.com', 'Senha123');
  });

  it('deve exibir erro de servidor quando fornecido', () => {
    render(<LoginForm onSubmit={vi.fn()} loading={false} serverError="Credenciais inválidas." />);
    expect(screen.getByText('Credenciais inválidas.')).toBeInTheDocument();
  });

  it('deve desabilitar botão durante loading', () => {
    render(<LoginForm onSubmit={vi.fn()} loading={true} serverError={null} />);
    expect(screen.getByRole('button')).toBeDisabled();
  });
});
