import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getProduct, listProducts, type Product } from '../api/products.ts';
import {
  applyCalculatedPrice,
  calculatePrice,
} from '../api/pricing.ts';
import { ApiError } from '../api/types.ts';
import { ToastProvider } from '../components/ToastProvider.tsx';
import { CalculatorPage } from './CalculatorPage.tsx';

vi.mock('../api/products.ts', () => ({
  listProducts: vi.fn(),
  getProduct: vi.fn(),
}));

vi.mock('../api/pricing.ts', () => ({
  calculatePrice: vi.fn(),
  applyCalculatedPrice: vi.fn(),
}));

const originalProduct: Product = {
  publicId: '11111111-1111-4111-8111-111111111111',
  name: 'Yerba mate',
  description: null,
  sku: 'YER-1',
  category: {
    publicId: '22222222-2222-4222-8222-222222222222',
    name: 'Almacén',
  },
  costPrice: 1000,
  salePrice: 1500,
  unitProfit: 500,
  profitMargin: 33.33,
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const mutatedProduct: Product = {
  ...originalProduct,
  costPrice: 2000,
  unitProfit: -500,
  profitMargin: -33.33,
  updatedAt: '2026-01-02T00:00:00.000Z',
};

function renderCalculator() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <CalculatorPage />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

async function selectProductAndOpenConfirm() {
  fireEvent.click(await screen.findByRole('radio', { name: /Yerba mate/ }));
  expect(await screen.findByText(/Costo actual/)).toBeVisible();
  expect(await screen.findByText('Precio recomendado')).toBeVisible();

  if (
    screen.queryByRole('dialog', { name: 'Aplicar precio recomendado' }) ===
    null
  ) {
    fireEvent.click(
      screen.getByRole('button', { name: 'Aplicar precio al producto' }),
    );
  }

  expect(
    await screen.findByRole('dialog', { name: 'Aplicar precio recomendado' }),
  ).toBeVisible();
}

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open');
  };
});

beforeEach(() => {
  vi.mocked(listProducts).mockResolvedValue({
    data: [originalProduct],
    meta: { total: 1, page: 1, limit: 8, totalPages: 1 },
  });
  vi.mocked(getProduct).mockResolvedValue(originalProduct);
  vi.mocked(calculatePrice).mockResolvedValue({
    costPrice: 1000,
    desiredMargin: 30,
    recommendedSalePrice: 1428.58,
    unitProfit: 428.58,
    effectiveMargin: 30,
    markup: 42.86,
  });
  vi.mocked(applyCalculatedPrice).mockResolvedValue({
    applied: true,
    product: {
      publicId: originalProduct.publicId,
      costPrice: 1000,
      salePrice: 1428.58,
      unitProfit: 428.58,
      profitMargin: 30,
      updatedAt: '2026-01-03T00:00:00.000Z',
    },
  });
});

describe('CalculatorPage', () => {
  it('applies the snapshot used for the calculation even if the product later changes', async () => {
    renderCalculator();
    await selectProductAndOpenConfirm();

    vi.mocked(getProduct).mockResolvedValue(mutatedProduct);

    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar aplicación' }),
    );

    await waitFor(() => {
      expect(applyCalculatedPrice).toHaveBeenCalled();
    });

    expect(vi.mocked(applyCalculatedPrice).mock.calls[0]?.[0]).toEqual({
      productId: originalProduct.publicId,
      desiredMargin: 30,
      expectedCostPrice: originalProduct.costPrice,
      expectedSalePrice: originalProduct.salePrice,
      expectedUpdatedAt: originalProduct.updatedAt,
    });
  });

  it('shows a conflict message when the product changed before confirmation', async () => {
    vi.mocked(applyCalculatedPrice).mockRejectedValue(
      new ApiError({
        statusCode: 409,
        message: 'El producto cambió. Realizá un nuevo cálculo.',
        error: 'Conflict',
      }),
    );

    renderCalculator();
    await selectProductAndOpenConfirm();

    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar aplicación' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Los datos del producto cambiaron. Volvé a calcular antes de aplicar el precio.',
    );
    expect(applyCalculatedPrice).toHaveBeenCalledTimes(1);
  });
});
