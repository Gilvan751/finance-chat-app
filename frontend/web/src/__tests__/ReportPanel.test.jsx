/**
 * Testes do ReportPanel.
 *
 * Requisitos cobertos:
 * - R6.5: botão de exportação CSV presente
 * - R6.6: mensagem "sem dados" quando período vazio
 * - R7.3: banner para viewport > 1920px (sobreponível)
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ReportPanel from '../components/ReportPanel.jsx';

// Mock do módulo api
vi.mock('../services/api.js', () => ({
  api: {
    getSummary: vi.fn(),
    getByCategory: vi.fn(),
    getBalanceEvolution: vi.fn(),
    exportCSV: vi.fn(),
  },
}));

// Recharts usa ResizeObserver — mockar para jsdom
global.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

import { api } from '../services/api.js';

function makeResponse(data) {
  return Promise.resolve({ json: () => Promise.resolve(data), ok: true });
}

describe('ReportPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deve exibir mensagem "sem dados" quando período está vazio (Req. 6.6)', async () => {
    api.getSummary.mockReturnValue(makeResponse({ totalReceitas: 0, totalDespesas: 0, saldo: 0, mes: '2025-06' }));
    api.getByCategory.mockReturnValue(makeResponse({ breakdown: [] }));
    api.getBalanceEvolution.mockReturnValue(makeResponse({ evolution: [] }));

    render(<ReportPanel />);

    await waitFor(() => {
      expect(screen.getByText(/sem dados para o período/i)).toBeInTheDocument();
    });
  });

  it('deve exibir resumo mensal com receitas, despesas e saldo', async () => {
    api.getSummary.mockReturnValue(makeResponse({ totalReceitas: 300000, totalDespesas: 50000, saldo: 250000, mes: '2025-06' }));
    api.getByCategory.mockReturnValue(makeResponse({ breakdown: [{ categoria: 'Alimentação', total: 50000, percentual: 100 }] }));
    api.getBalanceEvolution.mockReturnValue(makeResponse({ evolution: [] }));

    render(<ReportPanel />);

    await waitFor(() => {
      expect(screen.getByText('R$ 3.000,00')).toBeInTheDocument();
      expect(screen.getByText('R$ 500,00')).toBeInTheDocument();
      expect(screen.getByText('R$ 2.500,00')).toBeInTheDocument();
    });
  });

  it('deve exibir botão de exportação CSV (Req. 6.5)', async () => {
    api.getSummary.mockReturnValue(makeResponse({ totalReceitas: 100000, totalDespesas: 50000, saldo: 50000, mes: '2025-06' }));
    api.getByCategory.mockReturnValue(makeResponse({ breakdown: [] }));
    api.getBalanceEvolution.mockReturnValue(makeResponse({ evolution: [] }));

    render(<ReportPanel />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /exportar csv/i })).toBeInTheDocument();
    });
  });

  it('deve chamar api.exportCSV ao clicar no botão CSV', async () => {
    const user = userEvent.setup();

    api.getSummary.mockReturnValue(makeResponse({ totalReceitas: 100000, totalDespesas: 50000, saldo: 50000, mes: '2025-06' }));
    api.getByCategory.mockReturnValue(makeResponse({ breakdown: [] }));
    api.getBalanceEvolution.mockReturnValue(makeResponse({ evolution: [] }));
    api.exportCSV.mockReturnValue(Promise.resolve({
      blob: () => Promise.resolve(new Blob(['csv'], { type: 'text/csv' })),
    }));

    // Mock URL.createObjectURL
    const mockUrl = 'blob:mock';
    global.URL.createObjectURL = vi.fn(() => mockUrl);
    global.URL.revokeObjectURL = vi.fn();

    render(<ReportPanel />);

    await waitFor(() => screen.getByRole('button', { name: /exportar csv/i }));
    await user.click(screen.getByRole('button', { name: /exportar csv/i }));

    await waitFor(() => {
      expect(api.exportCSV).toHaveBeenCalled();
    });
  });

  it('deve exibir banner sobreponível para viewport > 1920px (Req. 7.3)', async () => {
    // Simular viewport > 1920px
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 2000 });
    window.dispatchEvent(new Event('resize'));

    api.getSummary.mockReturnValue(makeResponse({ totalReceitas: 0, totalDespesas: 0, saldo: 0, mes: '2025-06' }));
    api.getByCategory.mockReturnValue(makeResponse({ breakdown: [] }));
    api.getBalanceEvolution.mockReturnValue(makeResponse({ evolution: [] }));

    render(<ReportPanel />);

    await waitFor(() => {
      const banner = screen.getByRole('status');
      expect(banner.textContent).toMatch(/1920px/i);
    });

    // Restaurar viewport
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1024 });
    window.dispatchEvent(new Event('resize'));
  });

  it('deve chamar onClose ao clicar no botão fechar', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    api.getSummary.mockReturnValue(makeResponse({ totalReceitas: 0, totalDespesas: 0, saldo: 0, mes: '2025-06' }));
    api.getByCategory.mockReturnValue(makeResponse({ breakdown: [] }));
    api.getBalanceEvolution.mockReturnValue(makeResponse({ evolution: [] }));

    render(<ReportPanel onClose={onClose} />);

    await waitFor(() => screen.getByRole('button', { name: /fechar relatório/i }));
    await user.click(screen.getByRole('button', { name: /fechar relatório/i }));

    expect(onClose).toHaveBeenCalled();
  });
});
