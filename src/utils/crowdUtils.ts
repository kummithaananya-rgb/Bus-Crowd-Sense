import { CrowdCategory } from '../types/transport';

export function calculateOccupancyPercent(passengers: number, capacity: number): number {
  if (capacity <= 0) return 0;
  const clamped = Math.max(0, Math.min(passengers, capacity));
  return Math.round((clamped / capacity) * 100);
}

/**
 * Crowd categories per project specification:
 * LOW: Below 40%
 * MODERATE: 40-75%
 * HIGH: 75-90% (i.e., > 75% up to 90%)
 * FULL: Above 90%
 */
export function getCrowdCategory(occupancyPercent: number): CrowdCategory {
  if (occupancyPercent < 40) return 'LOW';
  if (occupancyPercent <= 75) return 'MODERATE';
  if (occupancyPercent <= 90) return 'HIGH';
  return 'FULL';
}

export interface CrowdStatusStyle {
  label: string;
  category: CrowdCategory;
  textColor: string;
  bgColor: string;
  borderColor: string;
  barColor: string;
  chartColor: string;
}

export function getCrowdStyle(category: CrowdCategory): CrowdStatusStyle {
  switch (category) {
    case 'LOW':
      return {
        label: 'Low',
        category: 'LOW',
        textColor: 'text-[#1F6A4A]',
        bgColor: 'bg-[#E8F4EE]',
        borderColor: 'border-[#B9DEC9]',
        barColor: 'bg-[#2E7D5B]',
        chartColor: '#2E7D5B',
      };
    case 'MODERATE':
      return {
        label: 'Moderate',
        category: 'MODERATE',
        textColor: 'text-[#8C650D]',
        bgColor: 'bg-[#FDF5DE]',
        borderColor: 'border-[#EBD391]',
        barColor: 'bg-[#E4BB53]',
        chartColor: '#E4BB53',
      };
    case 'HIGH':
      return {
        label: 'High',
        category: 'HIGH',
        textColor: 'text-[#A64B2A]',
        bgColor: 'bg-[#FCECE5]',
        borderColor: 'border-[#E8B8A5]',
        barColor: 'bg-[#C66A48]',
        chartColor: '#C66A48',
      };
    case 'FULL':
      return {
        label: 'Full',
        category: 'FULL',
        textColor: 'text-[#A62626]',
        bgColor: 'bg-[#FCE8E8]',
        borderColor: 'border-[#EAB5B5]',
        barColor: 'bg-[#C43B3B]',
        chartColor: '#C43B3B',
      };
  }
}

export function parseTimeToMinutes(timeLabel: string): number {
  const trimmed = timeLabel.trim().toUpperCase();
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/.exec(trimmed);
  if (!match) return 8 * 60;
  let hours = parseInt(match[1], 10);
  const mins = parseInt(match[2], 10);
  const period = match[3];
  if (period === 'PM' && hours !== 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;
  return hours * 60 + mins;
}

export function formatMinutesToTime(totalMinutes: number): string {
  const clamped = ((totalMinutes % 1440) + 1440) % 1440;
  const hours24 = Math.floor(clamped / 60);
  const mins = clamped % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${String(hours12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${period}`;
}

export function getDayOfWeekName(dateStr: string): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return 'Monday';
  }
  return parsed.toLocaleDateString('en-US', { weekday: 'long' });
}

export function clampPassengerCount(count: number, capacity: number): number {
  if (!Number.isFinite(count)) return 0;
  return Math.max(0, Math.min(Math.round(count), Math.max(1, capacity)));
}
