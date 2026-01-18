'use client';

import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  variant?: 'default' | 'interactive' | 'highlighted';
  onClick?: () => void;
}

export function Card({
  children,
  className = '',
  variant = 'default',
  onClick,
}: CardProps) {
  const variants = {
    default: 'bg-slate-800/60 border border-slate-700/50',
    interactive: 'bg-slate-800/60 border border-slate-700/50 cursor-pointer hover:bg-slate-700/60 hover:border-slate-600 active:scale-[0.98]',
    highlighted: 'bg-gradient-to-br from-amber-500/10 to-orange-500/10 border border-amber-500/30',
  };
  
  return (
    <div
      className={`
        rounded-2xl p-4 
        transition-all duration-200
        ${variants[variant]}
        ${className}
      `}
      onClick={onClick}
    >
      {children}
    </div>
  );
}

interface CardHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export function CardHeader({ title, subtitle, action }: CardHeaderProps) {
  return (
    <div className="flex items-start justify-between mb-3">
      <div>
        <h3 className="text-lg font-semibold text-slate-100">{title}</h3>
        {subtitle && (
          <p className="text-sm text-slate-400 mt-0.5">{subtitle}</p>
        )}
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
}
