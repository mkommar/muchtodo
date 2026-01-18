'use client';

import React from 'react';

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`
        flex items-center justify-between w-full p-3 rounded-xl
        transition-all duration-200
        ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:bg-slate-800/50'}
      `}
    >
      <div className="flex-1 text-left">
        {label && (
          <div className="text-base font-medium text-slate-200">{label}</div>
        )}
        {description && (
          <div className="text-sm text-slate-400 mt-0.5">{description}</div>
        )}
      </div>
      <div
        className={`
          relative w-14 h-8 rounded-full transition-colors duration-200
          ${checked ? 'bg-amber-500' : 'bg-slate-700'}
        `}
      >
        <div
          className={`
            absolute top-1 w-6 h-6 rounded-full bg-white shadow-lg
            transition-transform duration-200
            ${checked ? 'translate-x-7' : 'translate-x-1'}
          `}
        />
      </div>
    </button>
  );
}
