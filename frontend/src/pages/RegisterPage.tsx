import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';
import { ApiError } from '../api/types.ts';
import { useAuth } from '../auth/useAuth.ts';
import styles from './auth.module.css';

const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'El nombre debe tener al menos 2 caracteres')
      .max(120, 'El nombre es demasiado largo'),
    email: z.email('Ingresá un correo válido'),
    password: z
      .string()
      .min(8, 'La contraseña debe tener al menos 8 caracteres')
      .refine((value) => new TextEncoder().encode(value).length <= 72, {
        message: 'La contraseña no puede superar los 72 bytes',
      }),
    confirmPassword: z.string().min(1, 'Confirmá la contraseña'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Las contraseñas no coinciden',
  });

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      await registerUser({
        name: values.name,
        email: values.email,
        password: values.password,
      });
      await navigate('/dashboard');
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : 'No se pudo conectar con el servidor',
      );
    }
  });

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <h1 className={styles.title}>Crear cuenta</h1>
        <p className={styles.subtitle}>
          Registrate para empezar a usar Rentio.
        </p>
        <form className={styles.form} noValidate onSubmit={onSubmit}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="register-name">
              Nombre
            </label>
            <input
              id="register-name"
              className={styles.input}
              autoComplete="name"
              aria-invalid={errors.name ? true : undefined}
              {...register('name')}
            />
            {errors.name ? (
              <p className={styles.error} role="alert">
                {errors.name.message}
              </p>
            ) : null}
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="register-email">
              Correo electrónico
            </label>
            <input
              id="register-email"
              className={styles.input}
              type="email"
              autoComplete="email"
              aria-invalid={errors.email ? true : undefined}
              {...register('email')}
            />
            {errors.email ? (
              <p className={styles.error} role="alert">
                {errors.email.message}
              </p>
            ) : null}
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="register-password">
              Contraseña
            </label>
            <input
              id="register-password"
              className={styles.input}
              type="password"
              autoComplete="new-password"
              aria-invalid={errors.password ? true : undefined}
              {...register('password')}
            />
            {errors.password ? (
              <p className={styles.error} role="alert">
                {errors.password.message}
              </p>
            ) : null}
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="register-confirm">
              Confirmación de contraseña
            </label>
            <input
              id="register-confirm"
              className={styles.input}
              type="password"
              autoComplete="new-password"
              aria-invalid={errors.confirmPassword ? true : undefined}
              {...register('confirmPassword')}
            />
            {errors.confirmPassword ? (
              <p className={styles.error} role="alert">
                {errors.confirmPassword.message}
              </p>
            ) : null}
          </div>
          {formError ? (
            <p className={styles.formError} role="alert">
              {formError}
            </p>
          ) : null}
          <button
            className={styles.button}
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Creando cuenta…' : 'Crear cuenta'}
          </button>
        </form>
        <p className={styles.link}>
          ¿Ya tenés cuenta? <Link to="/login">Ingresar</Link>
        </p>
      </section>
    </main>
  );
}
