import { Check } from 'lucide-react';

export type StepId = 'consent' | 'upload' | 'review' | 'result';

const STEPS: { id: StepId; label: string }[] = [
  { id: 'consent', label: 'Consent' },
  { id: 'upload', label: 'Upload' },
  { id: 'review', label: 'Review' },
  { id: 'result', label: 'Result' },
];

export function ProgressStepper({ current }: { current: StepId }) {
  const activeIdx = STEPS.findIndex((s) => s.id === current);

  return (
    <nav aria-label="Report analysis progress" className="mb-8 no-print">
      <ol className="flex items-center justify-between gap-2 sm:gap-4 max-w-xl">
        {STEPS.map((step, idx) => {
          const isComplete = idx < activeIdx;
          const isCurrent = idx === activeIdx;
          return (
            <li
              key={step.id}
              className="flex items-center flex-1 last:flex-none gap-2"
              aria-current={isCurrent ? 'step' : undefined}
            >
              <span
                className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-medium shrink-0 transition-colors ${
                  isComplete
                    ? 'bg-teal text-white'
                    : isCurrent
                      ? 'bg-teal-soft text-teal border border-teal'
                      : 'bg-surface-muted text-ink-muted border border-line'
                }`}
              >
                {isComplete ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : idx + 1}
              </span>
              <span
                className={`text-xs sm:text-sm whitespace-nowrap ${
                  isCurrent
                    ? 'font-semibold text-ink'
                    : isComplete
                      ? 'font-medium text-teal'
                      : 'text-ink-muted'
                }`}
              >
                {step.label}
              </span>
              {idx < STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`hidden sm:block h-px flex-1 mx-1 ${
                    isComplete ? 'bg-teal/40' : 'bg-line'
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
