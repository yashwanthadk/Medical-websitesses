import { useEffect, useState } from 'react';
import { X, CheckCircle2 } from 'lucide-react';
import type { FeedbackCategory } from '../types/medical.ts';

const CATEGORIES: FeedbackCategory[] = [
  'Extraction error',
  'Unclear explanation',
  'Safety concern',
  'Other',
];

interface FeedbackModalProps {
  open: boolean;
  reportId: string | null;
  onClose: () => void;
  onSubmit: (payload: {
    reportId: string | null;
    category: FeedbackCategory;
    message: string;
  }) => void;
}

export function FeedbackModal({
  open,
  reportId,
  onClose,
  onSubmit,
}: FeedbackModalProps) {
  const [category, setCategory] = useState<FeedbackCategory>('Unclear explanation');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (open) {
      setCategory('Unclear explanation');
      setMessage('');
      setError('');
      setSubmitted(false);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setError('Please describe your feedback briefly before submitting.');
      return;
    }
    onSubmit({ reportId, category, message: message.trim() });
    setSubmitted(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-md bg-surface rounded-2xl border border-line shadow-modal p-6 animate-panel">
        <div className="flex items-start justify-between gap-4 mb-4">
          <h2 id="feedback-title" className="text-xl font-semibold text-ink">
            Give feedback
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close feedback dialog"
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submitted ? (
          <div className="py-4 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-sage mx-auto" aria-hidden="true" />
            <p className="text-base font-medium text-ink">Thank you for your feedback.</p>
            <p className="text-sm text-ink-secondary">
              Your note has been saved locally on this device for this prototype.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-sm text-ink-secondary">
              Help improve clarity and accuracy. Feedback in this prototype is stored only
              on your device.
            </p>

            <div>
              <label
                htmlFor="feedback-category"
                className="block text-sm font-medium text-ink mb-1.5"
              >
                Category
              </label>
              <select
                id="feedback-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
                className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2.5 text-sm text-ink"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="feedback-message"
                className="block text-sm font-medium text-ink mb-1.5"
              >
                Details
              </label>
              <textarea
                id="feedback-message"
                rows={4}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Tell us what looked unclear, incorrect, or concerning..."
                className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-ink-muted resize-y"
              />
              <div role="alert" aria-live="polite" className="min-h-[1.25rem] mt-1">
                {error && <p className="text-xs text-emergency">{error}</p>}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-line-strong text-sm font-medium text-ink hover:bg-surface-muted transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors cursor-pointer"
              >
                Save feedback
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
