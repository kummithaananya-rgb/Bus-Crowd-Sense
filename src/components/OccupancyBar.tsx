import { CrowdCategory } from '../types/transport';
import { getCrowdStyle } from '../utils/crowdUtils';

interface OccupancyBarProps {
  percent: number;
  category: CrowdCategory;
  heightClass?: string;
}

export function OccupancyBar({
  percent,
  category,
  heightClass = 'h-2',
}: OccupancyBarProps) {
  const style = getCrowdStyle(category);
  const clamped = Math.max(0, Math.min(100, percent));

  return (
    <div
      className={`w-full overflow-hidden rounded-full bg-[#EAE3D5] ${heightClass}`}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`Occupancy ${clamped}%`}
    >
      <div
        className={`${heightClass} rounded-full transition-all duration-200 ${style.barColor}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
