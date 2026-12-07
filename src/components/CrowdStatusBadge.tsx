import { AlertCircle, CheckCircle2, MinusCircle, ShieldAlert } from 'lucide-react';
import { CrowdCategory } from '../types/transport';
import { getCrowdStyle } from '../utils/crowdUtils';

interface CrowdStatusBadgeProps {
  category: CrowdCategory;
  percent?: number;
  compact?: boolean;
}

export function CrowdStatusBadge({ category, percent, compact = false }: CrowdStatusBadgeProps) {
  const style = getCrowdStyle(category);

  const Icon =
    category === 'LOW'
      ? CheckCircle2
      : category === 'MODERATE'
        ? MinusCircle
        : category === 'HIGH'
          ? AlertCircle
          : ShieldAlert;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap tabular-nums ${style.bgColor} ${style.textColor} ${style.borderColor}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{style.label}</span>
      {percent !== undefined && !compact && (
        <span className="font-mono text-[11px] opacity-85">{percent}%</span>
      )}
    </span>
  );
}
