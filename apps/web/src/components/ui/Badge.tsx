import React from 'react';
import { cn } from '../../lib/utils';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'active' | 'inactive' | 'default' | 'category';
  className?: string;
}

export default function Badge({ children, variant = 'default', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium',
        variant === 'active' && 'bg-green-100 text-green-700',
        variant === 'inactive' && 'bg-gray-100 text-gray-600',
        variant === 'default' && 'bg-hob-indigo/10 text-hob-indigo',
        variant === 'category' && 'bg-hob-gold/20 text-hob-charcoal',
        className,
      )}
    >
      {variant === 'active' && <span className="w-1.5 h-1.5 rounded-full bg-green-500" />}
      {variant === 'inactive' && <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />}
      {children}
    </span>
  );
}
