/**
 * Testes do TransactionConfirm.
 * Cobre Requisito 2.4: confirmação com valor, categoria e tipo.
 * Cobre Requisito 3.3: seleção manual de categoria.
 * Cobre Property 7: confirmação contém valor, categoria e tipo.
 */

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TransactionConfirm from '../components/TransactionConfirm.jsx';

const mockParseResult = {
  success: true,
  cents: 5000,
  tipo: 'despesa',
  descricao: 'Almoço no restaurante',
  categoriaSugerida: 'Alimentação',
  intencao: 'registro',
};

const mockCategories = [
  { id: 1, nome: 'Alimentação', is_system: 1 },
  { id: 2, nome: 'Transporte', is_system: 1 },
  { id: 3, nome: 'Lazer', is_system: 1 },
];

describe('TransactionConfirm', () => {
  // Feature: finance-chat-app, Property 7: confirmação contém valor, categoria e tipo
  it('[Property 7] deve exibir valor, categoria e tipo (Req. 2.4)', () => {
    render(
      <TransactionConfirm
        parseResult={mockParseResult}
        categories={mockCategories}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    expect(screen.getByText('R$ 50,00')).toBeInTheDocument();
    expect(screen.getByText('Alimentação')).toBeInTheDocument();
    expect(screen.getByText(/despesa/i)).toBeInTheDocument();
  });

  it('deve exibir receita quando tipo é receita', () => {
    render(
      <TransactionConfirm
        parseResult={{ ...mockParseResult, tipo: 'receita', cents: 300000 }}
        categories={mockCategories}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    expect(screen.getByText(/receita/i)).toBeInTheDocument();
    expect(screen.getByText('R$ 3.000,00')).toBeInTheDocument();
  });

  it('deve chamar onConfirm ao clicar em Confirmar', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(
      <TransactionConfirm
        parseResult={mockParseResult}
        categories={mockCategories}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />
    );
    await user.click(screen.getByRole('button', { name: /confirmar/i }));
    expect(onConfirm).toHaveBeenCalledWith(mockParseResult, null);
  });

  it('deve chamar onCancel ao clicar em Cancelar', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    render(
      <TransactionConfirm
        parseResult={mockParseResult}
        categories={mockCategories}
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />
    );
    await user.click(screen.getByRole('button', { name: /cancelar/i }));
    expect(onCancel).toHaveBeenCalled();
  });

  it('deve exibir lista de categorias ao clicar em Corrigir (Req. 3.3)', async () => {
    const user = userEvent.setup();
    render(
      <TransactionConfirm
        parseResult={mockParseResult}
        categories={mockCategories}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /corrigir categoria/i }));
    expect(screen.getByRole('listbox', { name: /selecione uma categoria/i })).toBeInTheDocument();
    expect(screen.getByText('Transporte')).toBeInTheDocument();
    expect(screen.getByText('Lazer')).toBeInTheDocument();
  });

  it('deve atualizar categoria ao selecionar manualmente', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(
      <TransactionConfirm
        parseResult={mockParseResult}
        categories={mockCategories}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /corrigir categoria/i }));
    await user.click(screen.getByRole('option', { name: 'Transporte' }));

    // Categoria atualizada na UI
    const transporteEls = screen.getAllByText('Transporte');
    expect(transporteEls.length).toBeGreaterThan(0);

    // Confirmar com categoria corrigida
    await user.click(screen.getByRole('button', { name: /confirmar/i }));
    expect(onConfirm).toHaveBeenCalledWith(mockParseResult, 2); // id da Transporte
  });
});
