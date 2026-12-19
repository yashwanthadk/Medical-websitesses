import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Info,
  ShieldCheck,
} from 'lucide-react';
import type { ConfidenceLevel, RangeStatus } from '../types/medical.ts';

export function RangeStatusBadge({
  status,
  compact = false,
}: {
  status: RangeStatus;
  compact?: boolean;
}) {
  if (status === 'within') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-sage-soft text-sage border border-sage-border whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Within range</span>
      </span>
    );
  }
  if (status === 'outside') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-soft text-amber border border-amber-border whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Outside range</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-soft text-slate-status border border-slate-border whitespace-nowrap">
      <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{compact ? 'Cannot determine' : 'Cannot determine (no reference range)'}</span>
    </span>
  );
}

export function PrintedRangeStatusBadge({ status }: { status: RangeStatus }) {
  if (status === 'within') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-sage-soft text-sage border border-sage-border whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Within printed range</span>
      </span>
    );
  }
  if (status === 'outside') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-soft text-amber border border-amber-border whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Outside printed range</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-soft text-slate-status border border-slate-border whitespace-nowrap">
      <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Cannot determine</span>
    </span>
  );
}

export function ConfidenceBadge({ level }: { level: ConfidenceLevel }) {
  if (level === 'high') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium bg-sage-soft text-sage border border-sage-border whitespace-nowrap">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>High</span>
      </span>
    );
  }
  if (level === 'medium') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-soft text-slate-status border border-slate-border whitespace-nowrap">
        <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Medium</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium bg-amber-soft text-amber border border-amber-border whitespace-nowrap">
      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Low</span>
    </span>
  );
}

export function NotFoundWarning() {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-amber-soft text-amber border border-amber-border whitespace-nowrap">
      <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>Not found</span>
    </span>
  );
}
