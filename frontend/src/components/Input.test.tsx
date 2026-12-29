import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Input } from './Input.tsx';

describe('Input', () => {
  it('associates the label with the field', () => {
    render(<Input id="email" label="Correo electrónico" />);

    expect(screen.getByLabelText('Correo electrónico')).toHaveAttribute(
      'id',
      'email',
    );
  });

  it('exposes the error message to assistive technology', () => {
    render(
      <Input
        id="email"
        label="Correo electrónico"
        error="Ingresá un correo válido"
      />,
    );

    const field = screen.getByLabelText('Correo electrónico');

    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ingresá un correo válido',
    );
  });
});
