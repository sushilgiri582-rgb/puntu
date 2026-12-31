import { X, Plane } from 'lucide-react';
import { HISTORICAL_FLIGHTS, HISTORICAL_TICKET_META, PRIVATE_DESTINATION } from '../types/journey';

interface BoardingPassModalProps {
  open: boolean;
  onClose: () => void;
  onJumpToLeg: (index: number) => void;
}

export function BoardingPassModal({ open, onClose, onJumpToLeg }: BoardingPassModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/72"
      role="dialog"
      aria-modal="true"
      aria-label="Flight Itinerary Reference"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-xl bg-[#0e1422] border border-amber-200/20 p-6 sm:p-8 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs tracking-wide text-amber-300/90 font-medium">
              Historical Reference · Recreated for New Year 2027
            </p>
            <h2 className="mt-1 font-display text-3xl sm:text-4xl font-semibold text-white">
              Kathmandu to Vermillion
            </h2>
            <p className="mt-1.5 text-sm text-slate-400">
              {HISTORICAL_TICKET_META.passengers.join(' · ')}
              <span className="mx-2 text-slate-600">/</span>
              Issued {HISTORICAL_TICKET_META.issuedDate}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close boarding pass"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-6 space-y-5">
          {HISTORICAL_FLIGHTS.map((leg, i) => {
            const chapterIdx = i === 0 ? 2 : i === 1 ? 4 : 6;
            return (
              <div
                key={leg.id}
                className="rounded-lg bg-[#141c2e] border border-white/10 p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="font-mono text-sm font-semibold text-amber-300 tabular-nums">
                      {leg.code}
                    </span>
                    {leg.operatedBy && (
                      <span className="ml-2 text-xs text-slate-400">· {leg.operatedBy}</span>
                    )}
                  </div>
                  <span className="text-xs text-slate-400">{leg.aircraft}</span>
                </div>

                <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                  <div>
                    <div className="font-display text-2xl sm:text-3xl font-semibold text-white leading-none">
                      {leg.fromCode}
                    </div>
                    <div className="mt-1 text-xs text-slate-300">{leg.fromCity}</div>
                    <div className="text-[11px] text-slate-500">{leg.fromTerminal}</div>
                    <div className="mt-1 font-mono text-[11px] text-amber-200/80 tabular-nums">
                      {leg.depTimeLabel}
                    </div>
                  </div>

                  <div className="flex flex-col items-center px-2">
                    <Plane className="w-4 h-4 text-amber-300/80" />
                    <div className="mt-1 w-14 sm:w-20 h-px bg-white/15" />
                    <span className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
                      {leg.durationLabel}
                    </span>
                  </div>

                  <div className="text-right">
                    <div className="font-display text-2xl sm:text-3xl font-semibold text-white leading-none">
                      {leg.toCode}
                    </div>
                    <div className="mt-1 text-xs text-slate-300">{leg.toCity}</div>
                    <div className="text-[11px] text-slate-500">{leg.toTerminal}</div>
                    <div className="mt-1 font-mono text-[11px] text-amber-200/80 tabular-nums">
                      {leg.arrTimeLabel}
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>
                    {leg.cabin} · {leg.baggage} · {leg.meal}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onJumpToLeg(chapterIdx);
                      onClose();
                    }}
                    className="text-amber-300 hover:text-amber-200 font-medium transition-colors whitespace-nowrap"
                  >
                    Watch flight segment →
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-400">
          <div>
            Final stop (private):{' '}
            <span className="text-slate-200">
              {PRIVATE_DESTINATION.line1}, {PRIVATE_DESTINATION.line2}
            </span>
          </div>
          <span className="font-mono tabular-nums text-slate-500">
            Est. {HISTORICAL_TICKET_META.co2PerPerson} CO₂
          </span>
        </div>

        <p className="mt-3 text-[11px] text-slate-500">{HISTORICAL_TICKET_META.note}</p>
      </div>
    </div>
  );
}
