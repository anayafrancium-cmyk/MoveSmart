import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { MessageSquarePlus } from 'lucide-react';
import { transitApi } from '../../services/api';
import { TransportMode } from '../../types/transit';
import { Button } from '../common/Button';
import { AlertBanner } from '../common/AlertBanner';

const feedbackFormSchema = z.object({
  modeId: z.string().uuid('Please select a transport mode'),
  estimatedFarePkr: z.coerce.number().min(0, 'Cannot be negative'),
  actualFarePkr: z.coerce.number().min(0, 'Cannot be negative'),
  estimatedDurationMinutes: z.coerce.number().int().min(0, 'Cannot be negative'),
  actualDurationMinutes: z.coerce.number().int().min(0, 'Cannot be negative'),
  comments: z.string().max(1000).default(''),
});

type FeedbackFormValues = z.infer<typeof feedbackFormSchema>;

interface FeedbackFormProps {
  modes: TransportMode[];
  journeyId?: string;
  defaultEstimatedFare?: number;
  defaultEstimatedDuration?: number;
  defaultModeId?: string;
  onSubmitted?: () => void;
}

export function FeedbackForm({
  modes,
  journeyId,
  defaultEstimatedFare = 0,
  defaultEstimatedDuration = 0,
  defaultModeId = '',
  onSubmitted,
}: FeedbackFormProps) {
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FeedbackFormValues>({
    resolver: zodResolver(feedbackFormSchema),
    defaultValues: {
      modeId: defaultModeId || modes[0]?.id || '',
      estimatedFarePkr: defaultEstimatedFare,
      actualFarePkr: defaultEstimatedFare,
      estimatedDurationMinutes: defaultEstimatedDuration,
      actualDurationMinutes: defaultEstimatedDuration,
      comments: '',
    },
  });

  const onSubmit = async (values: FeedbackFormValues) => {
    setSubmitting(true);
    setSuccessMsg(null);
    setErrorMsg(null);
    try {
      const res = await transitApi.submitFeedback({
        journeyId,
        ...values,
      });
      setSuccessMsg(res.notice);
      reset({ ...values, comments: '' });
      onSubmitted?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit journey feedback');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center gap-2">
        <MessageSquarePlus className="h-5 w-5 text-teal-700" />
        <h3 className="text-base font-bold text-navy-900">Submit Journey Observation & Feedback</h3>
      </div>
      <p className="text-xs text-navy-600">
        Report the actual fare and duration you experienced. Observations are stored separately from
        official/verified schedules.
      </p>

      {successMsg && <AlertBanner tone="success">{successMsg}</AlertBanner>}
      {errorMsg && <AlertBanner tone="error">{errorMsg}</AlertBanner>}

      <div>
        <label htmlFor="fb-mode" className="block text-xs font-semibold text-navy-700">
          Transportation Mode
        </label>
        <select
          id="fb-mode"
          {...register('modeId')}
          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 focus:border-teal-600 focus:outline-none"
        >
          <option value="">Select mode…</option>
          {modes.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        {errors.modeId && <p className="mt-1 text-xs text-rose-600">{errors.modeId.message}</p>}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="fb-est-fare" className="block text-xs font-semibold text-navy-700">
            Estimated Fare (PKR)
          </label>
          <input
            id="fb-est-fare"
            type="number"
            min={0}
            {...register('estimatedFarePkr')}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-navy-900"
          />
        </div>
        <div>
          <label htmlFor="fb-act-fare" className="block text-xs font-semibold text-navy-700">
            Actual Fare Paid (PKR)
          </label>
          <input
            id="fb-act-fare"
            type="number"
            min={0}
            {...register('actualFarePkr')}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-navy-900"
          />
        </div>
        <div>
          <label htmlFor="fb-est-dur" className="block text-xs font-semibold text-navy-700">
            Estimated Duration (min)
          </label>
          <input
            id="fb-est-dur"
            type="number"
            min={0}
            {...register('estimatedDurationMinutes')}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-navy-900"
          />
        </div>
        <div>
          <label htmlFor="fb-act-dur" className="block text-xs font-semibold text-navy-700">
            Actual Duration (min)
          </label>
          <input
            id="fb-act-dur"
            type="number"
            min={0}
            {...register('actualDurationMinutes')}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-navy-900"
          />
        </div>
      </div>

      <div>
        <label htmlFor="fb-comments" className="block text-xs font-semibold text-navy-700">
          Optional Comments
        </label>
        <textarea
          id="fb-comments"
          rows={3}
          placeholder="Any notes on wait times, fare changes, or transfer conditions…"
          {...register('comments')}
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-navy-900"
        />
      </div>

      <Button type="submit" loading={submitting}>
        Submit Feedback
      </Button>
    </form>
  );
}
