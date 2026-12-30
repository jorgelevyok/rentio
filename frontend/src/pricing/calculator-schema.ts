import { z } from 'zod';
import {
  MAX_MONEY_AMOUNT,
  parseMoneyInput,
} from '../products/product-money.ts';

export const calculatorFormSchema = z.object({
  productId: z.string(),
  costPrice: z
    .string()
    .trim()
    .min(1, 'El costo es obligatorio')
    .superRefine((value, context) => {
      const amount = parseMoneyInput(value);

      if (amount === null) {
        context.addIssue({
          code: 'custom',
          message: 'El costo debe ser un número con hasta 2 decimales',
        });
        return;
      }

      if (amount <= 0) {
        context.addIssue({
          code: 'custom',
          message: 'El costo debe ser mayor a cero',
        });
      }

      if (amount > MAX_MONEY_AMOUNT) {
        context.addIssue({
          code: 'custom',
          message: 'El costo supera el máximo permitido',
        });
      }
    }),
  desiredMargin: z
    .string()
    .trim()
    .min(1, 'El margen deseado es obligatorio')
    .superRefine((value, context) => {
      const amount = parseMoneyInput(value);

      if (amount === null) {
        context.addIssue({
          code: 'custom',
          message: 'El margen debe ser un número con hasta 2 decimales',
        });
        return;
      }

      if (amount < 0) {
        context.addIssue({
          code: 'custom',
          message: 'El margen deseado debe ser mayor o igual a cero',
        });
      }

      if (amount >= 100) {
        context.addIssue({
          code: 'custom',
          message: 'El margen deseado debe ser menor a 100%',
        });
      }
    }),
});

export type CalculatorFormValues = z.infer<typeof calculatorFormSchema>;
