import React from 'react';
import { Clock } from 'lucide-react';
import { getDefaultTimingForSlot } from '../../services/bookingStorage';

export interface CustomTimingFieldProps {
  slot: 'day' | 'evening';
  enabled: boolean;
  value: string;
  onToggle: (enabled: boolean) => void;
  onChange: (value: string) => void;
}

const DAY_VARIATION_PRESETS = [
  '10:00 AM – 3:00 PM',
  '11:00 AM – 4:00 PM',
  '2:00 PM – 5:00 PM',
  '9:00 AM – 2:00 PM',
];

const EVENING_VARIATION_PRESETS = [
  '6:00 PM – 10:00 PM',
  '5:00 PM – 9:00 PM',
  '5:30 PM – 9:30 PM',
  '6:30 PM – 10:30 PM',
];

export const CustomTimingField: React.FC<CustomTimingFieldProps> = ({
  slot,
  enabled,
  value,
  onToggle,
  onChange,
}) => {
  const defaultTiming = getDefaultTimingForSlot(slot);
  const presets = slot === 'evening' ? EVENING_VARIATION_PRESETS : DAY_VARIATION_PRESETS;

  return (
    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/90 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] text-slate-600">
          <Clock className="w-3.5 h-3.5 text-[#173D35] shrink-0" />
          <span>
            Timing:{' '}
            <strong className="text-slate-900 font-mono">
              {enabled && value.trim() ? value.trim() : defaultTiming}
            </strong>
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            const nextEnabled = !enabled;
            onToggle(nextEnabled);
            if (nextEnabled && !value.trim()) {
              onChange(defaultTiming);
            }
          }}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors border cursor-pointer shrink-0 ${
            enabled
              ? 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200/70'
              : 'bg-white text-[#173D35] border-slate-300 hover:bg-slate-100'
          }`}
        >
          {enabled ? 'Use Standard Timing' : 'Customize Timings'}
        </button>
      </div>

      {enabled && (
        <div className="space-y-1.5 pt-1 border-t border-slate-200/80 animate-in fade-in duration-150">
          <input
            type="text"
            placeholder={slot === 'evening' ? 'e.g. 5:30 PM – 9:30 PM' : 'e.g. 2:00 PM – 5:00 PM'}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-amber-300 bg-white font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[9.5px] text-slate-500 font-semibold mr-0.5">Quick pick:</span>
            {presets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onChange(preset)}
                className={`text-[10px] px-1.5 py-0.5 rounded border font-mono transition-colors cursor-pointer ${
                  value.trim() === preset
                    ? 'bg-[#173D35] text-white border-[#173D35] font-bold'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
          <p className="text-[10px] text-slate-500">
            Applies only to this specific booking&apos;s Event Order, Bill &amp; records.
          </p>
        </div>
      )}
    </div>
  );
};
