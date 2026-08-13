/**
 * Testes do ChatBubble.
 */

import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import ChatBubble from '../components/ChatBubble.jsx';

describe('ChatBubble', () => {
  it('deve renderizar mensagem do usuário', () => {
    render(<ChatBubble message={{ id: 1, from: 'user', text: 'gastei 50 reais' }} />);
    expect(screen.getByText('gastei 50 reais')).toBeInTheDocument();
  });

  it('deve renderizar mensagem do agente', () => {
    render(<ChatBubble message={{ id: 2, from: 'agent', text: 'Transação registrada!' }} />);
    expect(screen.getByText('Transação registrada!')).toBeInTheDocument();
  });

  it('deve usar role="alert" para mensagens de erro', () => {
    render(<ChatBubble message={{ id: 3, from: 'agent', text: 'Erro!', type: 'error' }} />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('não deve usar role="alert" para mensagens normais', () => {
    render(<ChatBubble message={{ id: 4, from: 'agent', text: 'Ok!' }} />);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
