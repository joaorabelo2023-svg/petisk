import clsx from 'clsx';

interface SpinnerProps {
  className?: string;
  size?: number;
  color?: 'primary' | 'gold';
}

export const Spinner = ({ className, size = 4, color = 'primary' }: SpinnerProps) => {
  const sizeClass = `h-${size} w-${size}` as const;
  const colorClass = color === 'gold' ? 'text-gold' : 'text-primary';
  return (
    <svg
      className={clsx('animate-spin', sizeClass, colorClass, className, 'focus-visible:ring-2 focus-visible:ring-gold')}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      aria-label="Carregando"
      role="status"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      ></circle>
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
      ></path>
    </svg>
  );
}; 