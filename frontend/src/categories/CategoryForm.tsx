import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Input } from '../components/Input.tsx';
import { Textarea } from '../components/Textarea.tsx';
import {
  categoryFormSchema,
  type CategoryFormValues,
} from './category-schema.ts';
import styles from './CategoryForm.module.css';

type CategoryFormProps = {
  formId: string;
  defaultValues: CategoryFormValues;
  disabled?: boolean;
  nameError?: string;
  formError?: string | null;
  onSubmit: (values: CategoryFormValues) => Promise<void>;
};

export function CategoryForm({
  formId,
  defaultValues,
  disabled = false,
  nameError,
  formError,
  onSubmit,
}: CategoryFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues,
  });

  useEffect(() => {
    reset(defaultValues);
  }, [defaultValues, reset]);

  useEffect(() => {
    if (nameError) {
      setError('name', { type: 'server', message: nameError });
    }
  }, [nameError, setError]);

  return (
    <form
      id={formId}
      className={styles.form}
      noValidate
      onSubmit={handleSubmit(async (values) => {
        await onSubmit({
          name: values.name.trim(),
          description: values.description.trim(),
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
      {formError ? (
        <p className={styles.formError} role="alert">
          {formError}
        </p>
      ) : null}
    </form>
  );
}
