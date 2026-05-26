import React from 'react';

export default function Spinner({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <div
      className={`border-4 border-hob-indigo/20 border-t-hob-indigo rounded-full animate-spin ${className}`}
    />
  );
}
