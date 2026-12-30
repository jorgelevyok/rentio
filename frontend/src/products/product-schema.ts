import { z } from 'zod';
import { MAX_MONEY_AMOUNT, parseMoneyInput } from './product-money.ts';

function moneyField(options: {
  requiredMessage: string;
  invalidMessage: string;
  min: number;
  minMessage: string;
}) {
  return z
    .string()
    .trim()
    .min(1, options.requiredMessage)
    .superRefine((value, context) => {
      const amount = parseMoneyInput(value);

      if (amount === null) {
        context.addIssue({
          code: 'custom',
          message: options.invalidMessage,
        });
        return;
      }

      if (amount < options.min) {
        context.addIssue({
          code: 'custom',
          message: options.minMessage,
        });
      }

      if (amount > MAX_MONEY_AMOUNT) {
        context.addIssue({
          code: 'custom',
          message: 'El valor supera el máximo permitido',
        });
      }
    });
}

export const productFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'El nombre es obligatorio')
    .max(150, 'El nombre no puede superar los 150 caracteres'),
  description: z
    .string()
    .trim()
    .max(500, 'La descripción no puede superar los 500 caracteres'),
  sku: z.string().trim().max(50, 'El SKU no puede superar los 50 caracteres'),
  categoryId: z.uuid('La categoría es obligatoria'),
  costPrice: moneyField({
    requiredMessage: 'El costo es obligatorio',
    invalidMessage: 'El costo debe ser un número con hasta 2 decimales',
    min: 0,
    minMessage: 'El costo debe ser mayor o igual a cero',
  }),
  salePrice: moneyField({
    requiredMessage: 'El precio de venta es obligatorio',
    invalidMessage:
      'El precio de venta debe ser un número con hasta 2 decimales',
    min: 0.01,
    minMessage: 'El precio de venta debe ser mayor a cero',
  }),
  isActive: z.enum(['true', 'false'], {
    message: 'El estado debe ser activo o inactivo',
  }),
});

export type ProductFormValues = z.infer<typeof productFormSchema>;
