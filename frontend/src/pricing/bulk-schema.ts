import { z } from 'zod';
import { parseMoneyInput } from '../products/product-money.ts';

export const bulkFormSchema = z
  .object({
    scope: z.enum(['ALL_ACTIVE', 'CATEGORY', 'PRODUCTS'], {
      message: 'Seleccioná el alcance de la operación',
    }),
    categoryId: z.string(),
    productIds: z.array(z.string()),
    operation: z.enum(['INCREASE', 'DECREASE'], {
      message: 'Seleccioná incremento o reducción',
    }),
    percentage: z
      .string()
      .trim()
      .min(1, 'El porcentaje es obligatorio')
      .superRefine((value, context) => {
        const amount = parseMoneyInput(value);

        if (amount === null) {
          context.addIssue({
            code: 'custom',
            message: 'El porcentaje debe ser un número con hasta 2 decimales',
          });
          return;
        }

        if (amount <= 0) {
          context.addIssue({
            code: 'custom',
            message: 'El porcentaje debe ser mayor a cero',
          });
        }

        if (amount > 1000) {
          context.addIssue({
            code: 'custom',
            message: 'El porcentaje no puede superar 1000%',
          });
        }
      }),
    reason: z
      .string()
      .trim()
      .max(255, 'El motivo no puede superar los 255 caracteres'),
  })
  .superRefine((values, context) => {
    const percentage = parseMoneyInput(values.percentage);

    if (values.scope === 'CATEGORY' && values.categoryId.length === 0) {
      context.addIssue({
        code: 'custom',
        path: ['categoryId'],
        message: 'Seleccioná una categoría',
      });
    }

    if (values.scope === 'PRODUCTS' && values.productIds.length === 0) {
      context.addIssue({
        code: 'custom',
        path: ['productIds'],
        message: 'Seleccioná al menos un producto',
      });
    }

    if (
      values.operation === 'DECREASE' &&
      percentage !== null &&
      percentage >= 100
    ) {
      context.addIssue({
        code: 'custom',
        path: ['percentage'],
        message: 'La reducción debe ser estrictamente menor a 100%',
      });
    }
  });

export type BulkFormValues = z.infer<typeof bulkFormSchema>;
