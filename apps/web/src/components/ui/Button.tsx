import React from 'react';
import { cn } from '../../lib/utils';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        'relative inline-flex items-center justify-center gap-2 font-semibold rounded-xl max-w-full text-center leading-tight sm:whitespace-nowrap transition-all duration-150 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hob-indigo disabled:opacity-60 disabled:cursor-not-allowed disabled:active:scale-100',
        variant === 'primary' && 'bg-hob-indigo text-white hover:bg-indigo-900',
        variant === 'secondary' && 'bg-hob-gold text-hob-charcoal hover:bg-yellow-400',
        variant === 'ghost' && 'bg-transparent text-hob-indigo border border-hob-indigo hover:bg-hob-indigo hover:text-white',
        variant === 'danger' && 'bg-red-600 text-white hover:bg-red-700',
        size === 'sm' && 'text-sm px-3 py-1.5',
        size === 'md' && 'text-sm px-4 py-2',
        size === 'lg' && 'text-base px-6 py-3',
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {/* The label stays (invisible) while loading, so the button keeps its width */}
      {loading && (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
        </span>
      )}
      <span className={cn('inline-flex items-center justify-center gap-2 transition-opacity', loading && 'opacity-0')}>{children}</span>
    </button>
  );
}
