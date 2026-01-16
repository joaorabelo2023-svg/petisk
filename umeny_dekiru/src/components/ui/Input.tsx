import type { InputHTMLAttributes } from 'react';
import clsx from 'clsx';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export const Input = ({ className, error, ...props }: InputProps) => {
  return (
    <input
      className={clsx(
        'border-2 rounded-lg p-3 w-full mb-3 font-medium text-primary-900 focus:outline-none focus:ring-2 focus:border-gold focus:ring-gold transition',
        error ? 'border-danger focus:ring-danger' : 'border-primary-100',
        className,
        'focus-visible:ring-2 focus-visible:ring-gold',
      )}
      aria-label={props.placeholder || 'Campo de entrada'}
      tabIndex={0}
      {...props}
    />
  );
}; 