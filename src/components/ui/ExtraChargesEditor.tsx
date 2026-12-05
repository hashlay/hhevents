import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { getBookingExtraCharges } from '../../services/bookingStorage';

export interface ExtraChargeDraftRow {
  id: string;
  label: string;
  amount: number | '';
}

export function createEmptyExtraChargeRow(): ExtraChargeDraftRow {
  return {
    id: `extra-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label: '',
    amount: '',
  };
}

export function draftRowsFromBooking(booking: any): ExtraChargeDraftRow[] {
  const existing = getBookingExtraCharges(booking);
  if (existing.length > 0) {
    return existing.map((item, idx) => ({
      id: item.id || `extra-${idx + 1}`,
      label: item.label === 'Extra Charge' ? '' : item.label,
      amount: item.amount,
    }));
  }
  return [createEmptyExtraChargeRow()];
}

export interface ExtraChargesEditorProps {
  items: ExtraChargeDraftRow[];
  onChange: (items: ExtraChargeDraftRow[]) => void;
  showPresets?: boolean;
  compact?: boolean;
}

const ROW_PLACEHOLDERS = [
  'e.g. AC Extra, Extra cleaning',
  'e.g. Water Supply, Generator',
  'e.g. Catering, Kitchen, Stage',
];

export const ExtraChargesEditor: React.FC<ExtraChargesEditorProps> = ({
  items,
  onChange,
  showPresets = false,
  compact = false,
}) => {
  const safeItems = items.length > 0 ? items : [createEmptyExtraChargeRow()];
  const totalExtra = safeItems.reduce((sum, r) => sum + Math.max(0, Number(r.amount) || 0), 0);
  const activeCount = safeItems.filter((r) => (Number(r.amount) || 0) > 0).length;

  const updateRow = (idx: number, patch: Partial<ExtraChargeDraftRow>) => {
    const next = safeItems.map((row, i) => (i === idx ? { ...row, ...patch } : row));
    onChange(next);
  };

  const addRow = () => {
    onChange([...safeItems, createEmptyExtraChargeRow()]);
  };

  const removeRow = (idx: number) => {
    if (safeItems.length <= 1) {
      onChange([createEmptyExtraChargeRow()]);
      return;
    }
    onChange(safeItems.filter((_, i) => i !== idx));
  };

  const applyPreset = (amt: number, reason: string) => {
    const emptyIdx = safeItems.findIndex(
      (r) => !(Number(r.amount) > 0) && !r.label.trim()
    );
    if (emptyIdx !== -1) {
      updateRow(emptyIdx, { amount: amt, label: reason });
    } else {
      onChange([
        ...safeItems,
        {
          id: `extra-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          label: reason,
          amount: amt,
        },
      ]);
    }
  };

  return (
    <div
      className={`rounded-xl border space-y-2.5 ${
        compact
          ? 'p-3 bg-amber-50/70 border-amber-200'
          : 'p-3 bg-slate-50 border-slate-200'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-200/80">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
            Extra Charges {activeCount > 0 ? `(${activeCount})` : '(Optional)'}
          </span>
          {totalExtra > 0 && (
            <span className="text-[11px] font-mono font-bold text-amber-800 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-full">
              +₹{totalExtra.toLocaleString('en-IN')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {totalExtra > 0 && (
            <button
              type="button"
              onClick={() => onChange([createEmptyExtraChargeRow()])}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:text-rose-800 bg-white hover:bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg transition-colors cursor-pointer"
              title="Clear all extra charges"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#173D35] hover:text-white bg-white hover:bg-[#173D35] border border-[#173D35]/30 px-2.5 py-1 rounded-lg transition-colors cursor-pointer shadow-2xs"
            title="Add another extra charge item"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Extra Charge</span>
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {safeItems.map((row, idx) => {
          const placeholderText =
            ROW_PLACEHOLDERS[idx] || 'e.g. Next extra charge (water, catering, stage...)';
          const hasData = (Number(row.amount) || 0) > 0 || row.label.trim().length > 0;

          return (
            <div
              key={row.id}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end bg-white p-2 rounded-xl border border-slate-200/90"
            >
              <div className="sm:col-span-4">
                <label className="block text-[10.5px] font-bold text-slate-600 mb-0.5">
                  #{idx + 1} Amount (₹)
                </label>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-amber-700 font-mono">
                    ₹
                  </span>
                  <input
                    type="number"
                    min="0"
                    placeholder="0 (if none)"
                    value={row.amount === 0 ? '' : row.amount}
                    onChange={(e) =>
                      updateRow(idx, {
                        amount:
                          e.target.value === ''
                            ? ''
                            : Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full pl-6 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-600 font-mono font-semibold text-slate-900 bg-white"
                  />
                </div>
              </div>

              <div className={safeItems.length > 1 || hasData ? 'sm:col-span-7' : 'sm:col-span-8'}>
                <label className="block text-[10.5px] font-bold text-slate-600 mb-0.5">
                  #{idx + 1} Charge Reason / Message
                </label>
                <input
                  type="text"
                  placeholder={placeholderText}
                  value={row.label}
                  onChange={(e) => updateRow(idx, { label: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#173D35] bg-white text-slate-900"
                />
              </div>

              {(safeItems.length > 1 || hasData) && (
                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeRow(idx)}
                    className="p-1.5 rounded-lg text-rose-600 hover:text-rose-800 hover:bg-rose-50 border border-rose-200/80 transition-colors cursor-pointer"
                    title="Remove this extra charge"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {showPresets && (
        <div className="flex items-center gap-1 flex-wrap pt-0.5">
          <span className="text-[9.5px] text-amber-900/70 font-semibold mr-1">Quick Add:</span>
          {[
            { amt: 5000, label: '+₹5k (AC Extra)', reason: 'AC Extra' },
            { amt: 2000, label: '+₹2k (Water)', reason: 'Water' },
            { amt: 10000, label: '+₹10k (AC Charges)', reason: 'AC Charges' },
          ].map((preset) => (
            <button
              key={preset.reason}
              type="button"
              onClick={() => applyPreset(preset.amt, preset.reason)}
              className="text-[10px] px-1.5 py-0.5 rounded border bg-white text-amber-900 border-amber-200 hover:bg-amber-100/70 font-semibold transition-colors cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
