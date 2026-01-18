'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Button, Input } from '@/components/ui';

interface QuickCaptureProps {
  onSubmit: (title: string) => Promise<void>;
  placeholder?: string;
}

export function QuickCapture({
  onSubmit,
  placeholder = 'Add a task...',
}: QuickCaptureProps) {
  const [title, setTitle] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isSubmitting) return;
    
    setIsSubmitting(true);
    try {
      await onSubmit(title.trim());
      setTitle('');
    } finally {
      setIsSubmitting(false);
    }
  };
  
  return (
    <div className="fixed bottom-16 left-0 right-0 z-30 bg-slate-900/95 backdrop-blur-lg border-t border-slate-800">
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 px-4 py-3 max-w-lg mx-auto"
      >
        <div className="flex-1">
          <input
            ref={inputRef}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={placeholder}
            className="
              w-full px-4 py-3 
              bg-slate-800 
              border-2 border-slate-700 
              rounded-xl 
              text-slate-100 
              placeholder:text-slate-500
              focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20
              transition-all duration-200
            "
          />
        </div>
        <Button
          type="submit"
          variant="primary"
          size="md"
          loading={isSubmitting}
          disabled={!title.trim()}
          className="flex-shrink-0"
          icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 4v16m8-8H4"
              />
            </svg>
          }
        >
          Add
        </Button>
      </form>
      {/* Extra padding for home indicator */}
      <div className="h-safe-area-inset-bottom" />
    </div>
  );
}
