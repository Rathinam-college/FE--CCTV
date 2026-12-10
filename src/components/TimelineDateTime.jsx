import { Calendar, Clock } from 'lucide-react';

const TONE_CLASSES = {
  emerald: {
    date: 'text-emerald-400',
    time: 'text-emerald-400/80',
  },
  red: {
    date: 'text-red-400',
    time: 'text-red-400/80',
  },
};

/**
 * Displays a stacked date + time cell with matching color tone for ticket start/end columns.
 */
export default function TimelineDateTime({ date, time, tone = 'emerald', size = 'sm' }) {
  const palette = TONE_CLASSES[tone] || TONE_CLASSES.emerald;
  const textSize = size === 'xs' ? 'text-[9px]' : 'text-[10px]';

  return (
    <div className={`flex flex-col font-mono ${textSize} space-y-0.5 whitespace-nowrap`}>
      <div className={`flex items-center ${palette.date} whitespace-nowrap`}>
        <Calendar size={10} className="mr-1 shrink-0" />
        <span className="whitespace-nowrap">{date || '--'}</span>
      </div>
      <div className={`flex items-center ${palette.time} whitespace-nowrap`}>
        <Clock size={10} className="mr-1 shrink-0" />
        <span className="whitespace-nowrap">{time || '--:--'}</span>
      </div>
    </div>
  );
}
