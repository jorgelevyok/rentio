import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Input } from '../components/Input.tsx';
import { Select } from '../components/Select.tsx';
import { Textarea } from '../components/Textarea.tsx';
import {
  formatCurrency,
  formatPercent,
  parseMoneyInput,
} from './product-money.ts';
import { calculateProfitability } from './product-profitability.ts';
import { productFormSchema, type ProductFormValues } from './product-schema.ts';
import styles from './ProductForm.module.css';

type CategoryOption = {
  publicId: string;
  name: string;
};

type ProductFormProps = {
  formId: string;
  defaultValues: ProductFormValues;
  categories: CategoryOption[];
  disabled?: boolean;
  skuError?: string;
  formError?: string | null;
  onSubmit: (values: ProductFormValues) => Promise<void>;
};

const STATUS_OPTIONS = [
  { value: 'true', label: 'Activo' },
  { value: 'false', label: 'Inactivo' },
] as const;

export function ProductForm({
  formId,
  defaultValues,
  categories,
  disabled = false,
  skuError,
  formError,
  onSubmit,
}: ProductFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    control,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues,
  });

  const costPrice = useWatch({ control, name: 'costPrice' }) ?? '';
  const salePrice = useWatch({ control, name: 'salePrice' }) ?? '';
  const parsedCost = parseMoneyInput(costPrice);
  const parsedSale = parseMoneyInput(salePrice);
  const preview =
    parsedCost !== null && parsedSale !== null
      ? calculateProfitability(parsedCost, parsedSale)
      : null;
  const showLossWarning =
    parsedCost !== null && parsedSale !== null && parsedSale < parsedCost;

  useEffect(() => {
    reset(defaultValues);
  }, [defaultValues, reset]);

  useEffect(() => {
    if (skuError) {
      setError('sku', { type: 'server', message: skuError });
    }
  }, [skuError, setError]);

  return (
    <form
      id={formId}
      className={styles.form}
      noValidate
      onSubmit={handleSubmit(async (values) => {
        await onSubmit({
          name: values.name.trim(),
          description: values.description.trim(),
          sku: values.sku.trim(),
          categoryId: values.categoryId,
          costPrice: values.costPrice.trim(),
          salePrice: values.salePrice.trim(),
          isActive: values.isActive,
        });
      })}
    >
      <Input
        id={`${formId}-name`}
        label="Nombre"
        autoComplete="off"
        disabled={disabled}
        error={errors.name?.message}
        {...register('name')}
      />
      <Textarea
        id={`${formId}-description`}
        label="Descripción (opcional)"
        disabled={disabled}
        error={errors.description?.message}
        {...register('description')}
      />
      <Input
        id={`${formId}-sku`}
        label="SKU (opcional)"
        autoComplete="off"
        disabled={disabled}
        error={errors.sku?.message}
        {...register('sku')}
      />
      <Select
        id={`${formId}-category`}
        label="Categoría"
        placeholder="Seleccioná una categoría"
        disabled={disabled}
        error={errors.categoryId?.message}
        options={categories.map((category) => ({
          value: category.publicId,
          label: category.name,
        }))}
        {...register('categoryId')}
      />
      <div className={styles.moneyRow}>
        <Input
          id={`${formId}-cost`}
          label="Costo"
          inputMode="decimal"
          autoComplete="off"
          disabled={disabled}
          error={errors.costPrice?.message}
          {...register('costPrice')}
        />
        <Input
          id={`${formId}-sale`}
          label="Precio de venta"
          inputMode="decimal"
          autoComplete="off"
          disabled={disabled}
          error={errors.salePrice?.message}
          {...register('salePrice')}
        />
      </div>
      <Select
        id={`${formId}-status`}
        label="Estado"
        disabled={disabled}
        error={errors.isActive?.message}
        options={STATUS_OPTIONS}
        {...register('isActive')}
      />
      <section className={styles.preview} aria-live="polite">
        <h3 className={styles.previewTitle}>Vista previa de rentabilidad</h3>
        {preview && parsedCost !== null && parsedSale !== null ? (
          <dl className={styles.previewGrid}>
            <div>
              <dt>Costo</dt>
              <dd>{formatCurrency(parsedCost)}</dd>
            </div>
            <div>
              <dt>Precio de venta</dt>
              <dd>{formatCurrency(parsedSale)}</dd>
            </div>
            <div>
              <dt>Ganancia unitaria</dt>
              <dd>{formatCurrency(preview.unitProfit)}</dd>
            </div>
            <div>
              <dt>Margen de ganancia</dt>
              <dd>{formatPercent(preview.profitMargin)}</dd>
            </div>
          </dl>
        ) : (
          <p className={styles.previewEmpty}>
            Completá el costo y el precio de venta para ver la rentabilidad.
          </p>
        )}
        {showLossWarning ? (
          <p className={styles.warning} role="status">
            El precio de venta es inferior al costo. El producto genera pérdida,
            pero podés guardarlo igual.
          </p>
        ) : null}
      </section>
      {formError ? (
        <p className={styles.formError} role="alert">
          {formError}
        </p>
      ) : null}
    </form>
  );
}
