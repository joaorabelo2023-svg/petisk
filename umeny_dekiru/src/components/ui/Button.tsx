import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import clsx from 'clsx';
import { Spinner } from './Spinner';
import React from 'react';

const buttonVariants = cva(
  'inline-flex items-center justify-center font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-50 disabled:pointer-events-none',
  {
    variants: {
      variant: {
        default: 'bg-primary text-white hover:bg-primary-700 rounded-full shadow',
        gold: 'bg-gold text-primary-900 hover:bg-primary hover:text-white rounded-full shadow',
        outline: 'border-2 border-primary text-primary bg-white hover:bg-primary-50 rounded-full',
        ghost: 'hover:bg-primary/10 text-primary',
        destructive: 'bg-danger text-white hover:bg-danger/90 rounded-full',
      },
      size: {
        sm: 'h-9 px-4 text-sm',
        md: 'h-11 px-6 text-base',
        lg: 'h-14 px-8 text-lg',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  isLoading?: boolean;
}

const ButtonComponent = ({ className, variant, size, isLoading, children, disabled, ...props }: ButtonProps) => {
  return (
    <button
      className={clsx(
        buttonVariants({ variant, size }),
        className,
        {
        'opacity-70 cursor-not-allowed': isLoading,
          'focus-visible:ring-4 focus-visible:ring-gold focus-visible:ring-offset-2': true,
        },
        'focus-visible:ring-2 focus-visible:ring-gold',
      )}
      aria-label={typeof children === 'string' ? children : 'Botão'}
      disabled={disabled || isLoading}
      tabIndex={0}
      {...props}
    >
      {isLoading && <Spinner className="mr-2" size={4} />}
      {children}
    </button>
  );
};

export const Button = React.memo(ButtonComponent); 