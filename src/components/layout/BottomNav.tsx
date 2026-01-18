'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const navItems = [
  {
    href: '/tasks',
    label: 'Tasks',
    icon: (active: boolean) => (
      <svg
        className={`w-6 h-6 ${active ? 'text-amber-400' : 'text-slate-400'}`}
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={active ? 0 : 2}
          d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
        />
      </svg>
    ),
  },
  {
    href: '/plan',
    label: 'Plan',
    icon: (active: boolean) => (
      <svg
        className={`w-6 h-6 ${active ? 'text-amber-400' : 'text-slate-400'}`}
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={active ? 0 : 2}
          d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
        />
      </svg>
    ),
  },
  {
    href: '/now',
    label: 'Now',
    icon: (active: boolean) => (
      <div
        className={`
          relative w-14 h-14 -mt-6 rounded-full 
          flex items-center justify-center
          shadow-lg
          ${
            active
              ? 'bg-gradient-to-br from-amber-400 to-orange-500 shadow-amber-500/40'
              : 'bg-slate-700 shadow-slate-900/50'
          }
        `}
      >
        <svg
          className={`w-7 h-7 ${active ? 'text-slate-900' : 'text-slate-300'}`}
          fill="currentColor"
          viewBox="0 0 24 24"
        >
          <path d="M8 5v14l11-7z" />
        </svg>
      </div>
    ),
    isMain: true,
  },
  {
    href: '/settings',
    label: 'Settings',
    icon: (active: boolean) => (
      <svg
        className={`w-6 h-6 ${active ? 'text-amber-400' : 'text-slate-400'}`}
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={active ? 0 : 2}
          d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
        />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={active ? 0 : 2}
          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
        />
      </svg>
    ),
  },
];

export function BottomNav() {
  const pathname = usePathname();
  
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-slate-900/95 backdrop-blur-lg border-t border-slate-800">
      <div className="flex items-center justify-around h-16 max-w-lg mx-auto px-2">
        {navItems.map((item) => {
          const isActive = pathname === item.href || 
            (item.href !== '/' && pathname.startsWith(item.href));
          
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`
                flex flex-col items-center justify-center
                ${item.isMain ? 'flex-1 max-w-[80px]' : 'flex-1 py-2'}
                transition-all duration-200
              `}
            >
              {item.icon(isActive)}
              {!item.isMain && (
                <span
                  className={`
                    text-xs mt-1 font-medium
                    ${isActive ? 'text-amber-400' : 'text-slate-400'}
                  `}
                >
                  {item.label}
                </span>
              )}
            </Link>
          );
        })}
      </div>
      {/* Safe area for iOS */}
      <div className="h-safe-area-inset-bottom bg-slate-900" />
    </nav>
  );
}
