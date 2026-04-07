'use client';

import { Progress } from '@/components/ui/progress';

interface UsageMeterProps {
  label: string;
  used: number;
  limit: number;
  icon?: React.ReactNode;
}

export default function UsageMeter({ label, used, limit, icon }: UsageMeterProps) {
  const percentage = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const isWarning = percentage >= 80;
  const isExceeded = percentage >= 100;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {icon}
          <span className="text-sm text-gray-300">{label}</span>
        </div>
        <span className={`text-xs font-medium ${isExceeded ? 'text-red-400' : isWarning ? 'text-yellow-400' : 'text-gray-400'}`}>
          {used.toLocaleString()} / {limit.toLocaleString()}
        </span>
      </div>
      <Progress
        value={percentage}
        className={`h-1.5 ${isExceeded ? '[&>div]:bg-red-500' : isWarning ? '[&>div]:bg-yellow-500' : '[&>div]:bg-emerald-500'}`}
      />
    </div>
  );
}
