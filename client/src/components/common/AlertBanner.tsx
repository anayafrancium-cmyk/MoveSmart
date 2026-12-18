import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { clsx } from 'clsx';

interface AlertBannerProps {
  tone?: 'info' | 'warning' | 'error' | 'success';
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export function AlertBanner({ tone = 'info', title, children, className }: AlertBannerProps) {
  const styles = {
    info: 'bg-sky-50 border-sky-200 text-sky-900',
    warning: 'bg-amber-50 border-amber-200 text-amber-950',
    error: 'bg-rose-50 border-rose-200 text-rose-950',
    success: 'bg-emerald-50 border-emerald-200 text-emerald-950',
  };

  const icons = {
    info: <Info className="h-4 w-4 shrink-0 text-sky-600 mt-0.5" />,
    warning: <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />,
    error: <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />,
    success: <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />,
  };

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={clsx('flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm', styles[tone], className)}
    >
      {icons[tone]}
      <div className="flex-1 space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        <div className="text-xs sm:text-sm leading-relaxed">{children}</div>
      </div>
    </div>
  );
}
