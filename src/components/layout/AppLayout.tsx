'use client';

import React from 'react';
import { BottomNav } from './BottomNav';

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <div className="min-h-screen bg-slate-950">
      {/* Main content area with bottom padding for nav */}
      <main className="pb-20 min-h-screen">
        {children}
      </main>
      
      <BottomNav />
    </div>
  );
}
