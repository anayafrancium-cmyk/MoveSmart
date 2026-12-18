import { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowUpDown, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { clsx } from 'clsx';
import { OptimizationPriority, RoutePlanPayload, TransportMode, TransportStop } from '../../types/transit';
import { StopCombobox } from './StopCombobox';
import { Button } from '../common/Button';

const plannerFormSchema = z.object({
  originStopId: z.string().uuid('Please select a valid origin stop from the list'),
  destinationStopId: z.string().uuid('Please select a valid destination stop from the list'),
  maxBudgetPkr: z.union([z.literal(''), z.coerce.number().min(0, 'Cannot be negative').max(10000)]),
  maxDurationMinutes: z.union([z.literal(''), z.coerce.number().int().min(1, 'Min 1 minute').max(600)]),
  maxWalkingDistanceKm: z.union([z.literal(''), z.coerce.number().min(0, 'Cannot be negative').max(30)]),
  maxTransfers: z.union([z.literal(''), z.coerce.number().int().min(0, 'Cannot be negative').max(10)]),
  allowedModes: z.array(z.string()).min(1, 'Select at least one transport mode'),
  priority: z.enum(['cheapest', 'fastest', 'balanced']),
  arrivalDeadlineLocal: z.string().optional(),
  uncertaintyBufferMinutes: z.coerce.number().int().min(0).max(120),
});

export type PlannerFormValues = z.infer<typeof plannerFormSchema>;

interface JourneyPlannerFormProps {
  stops: TransportStop[];
  modes: TransportMode[];
  isLoadingStops?: boolean;
  isSubmitting?: boolean;
  initialValues?: Partial<RoutePlanPayload>;
  compact?: boolean;
  onSubmitPlan: (payload: RoutePlanPayload) => void;
}

export function JourneyPlannerForm({
  stops,
  modes,
  isLoadingStops = false,
  isSubmitting = false,
  initialValues,
  compact = false,
  onSubmitPlan,
}: JourneyPlannerFormProps) {
  const [showAdvanced, setShowAdvanced] = useState(!compact);
  const allModeCodes = modes.map((m) => m.code);

  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<PlannerFormValues>({
    resolver: zodResolver(plannerFormSchema),
    defaultValues: {
      originStopId: initialValues?.originStopId ?? '',
      destinationStopId: initialValues?.destinationStopId ?? '',
      maxBudgetPkr: initialValues?.maxBudgetPkr ?? '',
      maxDurationMinutes: initialValues?.maxDurationMinutes ?? '',
      maxWalkingDistanceKm: initialValues?.maxWalkingDistanceKm ?? '',
      maxTransfers: initialValues?.maxTransfers ?? '',
      allowedModes: initialValues?.allowedModes ?? allModeCodes,
      priority: initialValues?.priority ?? 'balanced',
      arrivalDeadlineLocal: '',
      uncertaintyBufferMinutes: initialValues?.uncertaintyBufferMinutes ?? 10,
    },
  });

  // Sync allowedModes when modes finish loading
  const currentAllowedModes = watch('allowedModes');
  useEffect(() => {
    if (modes.length > 0 && currentAllowedModes.length === 0 && !initialValues?.allowedModes) {
      setValue('allowedModes', modes.map((m) => m.code));
    }
  }, [modes, currentAllowedModes.length, initialValues?.allowedModes, setValue]);

  // Apply external initialValues updates (e.g. from AI Assistant handoff)
  useEffect(() => {
    if (!initialValues) return;
    if (initialValues.originStopId) setValue('originStopId', initialValues.originStopId);
    if (initialValues.destinationStopId) setValue('destinationStopId', initialValues.destinationStopId);
    if (initialValues.maxBudgetPkr !== undefined) setValue('maxBudgetPkr', initialValues.maxBudgetPkr);
    if (initialValues.maxDurationMinutes !== undefined)
      setValue('maxDurationMinutes', initialValues.maxDurationMinutes);
    if (initialValues.maxWalkingDistanceKm !== undefined)
      setValue('maxWalkingDistanceKm', initialValues.maxWalkingDistanceKm);
    if (initialValues.maxTransfers !== undefined) setValue('maxTransfers', initialValues.maxTransfers);
    if (initialValues.allowedModes?.length) setValue('allowedModes', initialValues.allowedModes);
    if (initialValues.priority) setValue('priority', initialValues.priority);
  }, [initialValues, setValue]);

  const originValue = watch('originStopId');
  const destValue = watch('destinationStopId');
  const priorityValue = watch('priority');

  const handleSwap = () => {
    setValue('originStopId', destValue, { shouldValidate: originValue !== '' || destValue !== '' });
    setValue('destinationStopId', originValue, { shouldValidate: originValue !== '' || destValue !== '' });
  };

  const handleClear = () => {
    reset({
      originStopId: '',
      destinationStopId: '',
      maxBudgetPkr: '',
      maxDurationMinutes: '',
      maxWalkingDistanceKm: '',
      maxTransfers: '',
      allowedModes: allModeCodes,
      priority: 'balanced',
      arrivalDeadlineLocal: '',
      uncertaintyBufferMinutes: 10,
    });
  };

  const toggleMode = (code: string) => {
    const next = currentAllowedModes.includes(code)
      ? currentAllowedModes.filter((m) => m !== code)
      : [...currentAllowedModes, code];
    setValue('allowedModes', next, { shouldValidate: true });
  };

  const onFormValid = (values: PlannerFormValues) => {
    let arrivalDeadlineIso: string | undefined;
    if (values.arrivalDeadlineLocal) {
      const parsedDate = new Date(values.arrivalDeadlineLocal);
      if (!Number.isNaN(parsedDate.getTime())) {
        arrivalDeadlineIso = parsedDate.toISOString();
      }
    }

    onSubmitPlan({
      originStopId: values.originStopId,
      destinationStopId: values.destinationStopId,
      maxBudgetPkr: values.maxBudgetPkr === '' ? undefined : Number(values.maxBudgetPkr),
      maxDurationMinutes:
        values.maxDurationMinutes === '' ? undefined : Number(values.maxDurationMinutes),
      maxWalkingDistanceKm:
        values.maxWalkingDistanceKm === '' ? undefined : Number(values.maxWalkingDistanceKm),
      maxTransfers: values.maxTransfers === '' ? undefined : Number(values.maxTransfers),
      allowedModes: values.allowedModes,
      priority: values.priority,
      arrivalDeadline: arrivalDeadlineIso,
      uncertaintyBufferMinutes: arrivalDeadlineIso ? values.uncertaintyBufferMinutes : 0,
    });
  };

  return (
    <form
      onSubmit={handleSubmit(onFormValid)}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      noValidate
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_auto_1fr] md:items-start">
        <Controller
          control={control}
          name="originStopId"
          render={({ field }) => (
            <StopCombobox
              id="origin-stop"
              label="Origin Stop"
              placeholder={isLoadingStops ? 'Loading Lahore stops…' : 'Search origin (e.g. Liberty Market)'}
              stops={stops}
              value={field.value}
              onChange={field.onChange}
              error={errors.originStopId?.message}
              allowGeolocation
              disabled={isLoadingStops}
            />
          )}
        />

        <div className="flex justify-center md:pt-6">
          <button
            type="button"
            onClick={handleSwap}
            title="Swap origin and destination"
            aria-label="Swap origin and destination"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-navy-700 transition-colors hover:bg-teal-50 hover:text-teal-700"
          >
            <ArrowUpDown className="h-4 w-4" />
          </button>
        </div>

        <Controller
          control={control}
          name="destinationStopId"
          render={({ field }) => (
            <StopCombobox
              id="destination-stop"
              label="Destination Stop"
              placeholder={isLoadingStops ? 'Loading Lahore stops…' : 'Search destination (e.g. PU New Campus)'}
              stops={stops}
              value={field.value}
              onChange={field.onChange}
              error={errors.destinationStopId?.message}
              disabled={isLoadingStops}
            />
          )}
        />
      </div>

      {/* Priority pills */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-navy-600">
            Priority:
          </span>
          {(['balanced', 'cheapest', 'fastest'] as OptimizationPriority[]).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setValue('priority', opt)}
              className={clsx(
                'rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors',
                priorityValue === opt
                  ? 'bg-navy-900 text-white'
                  : 'bg-slate-100 text-navy-700 hover:bg-slate-200'
              )}
            >
              {opt}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowAdvanced((s) => !s)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {showAdvanced ? 'Hide constraints & modes' : 'Constraints, deadline & modes'}
        </button>
      </div>

      {showAdvanced && (
        <div className="mt-4 space-y-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="maxBudgetPkr" className="block text-xs font-semibold text-navy-700">
                Max Budget (PKR)
              </label>
              <input
                id="maxBudgetPkr"
                type="number"
                min={0}
                step="5"
                placeholder="e.g. 100"
                {...register('maxBudgetPkr')}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              {errors.maxBudgetPkr && (
                <p className="mt-1 text-xs text-rose-600">{errors.maxBudgetPkr.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="maxDurationMinutes" className="block text-xs font-semibold text-navy-700">
                Max Duration (min)
              </label>
              <input
                id="maxDurationMinutes"
                type="number"
                min={1}
                placeholder="e.g. 45"
                {...register('maxDurationMinutes')}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              {errors.maxDurationMinutes && (
                <p className="mt-1 text-xs text-rose-600">{errors.maxDurationMinutes.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="maxWalkingDistanceKm" className="block text-xs font-semibold text-navy-700">
                Max Walking (km)
              </label>
              <input
                id="maxWalkingDistanceKm"
                type="number"
                min={0}
                step="0.1"
                placeholder="e.g. 1.5"
                {...register('maxWalkingDistanceKm')}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              {errors.maxWalkingDistanceKm && (
                <p className="mt-1 text-xs text-rose-600">{errors.maxWalkingDistanceKm.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="maxTransfers" className="block text-xs font-semibold text-navy-700">
                Max Transfers
              </label>
              <input
                id="maxTransfers"
                type="number"
                min={0}
                max={10}
                placeholder="e.g. 1"
                {...register('maxTransfers')}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              {errors.maxTransfers && (
                <p className="mt-1 text-xs text-rose-600">{errors.maxTransfers.message}</p>
              )}
            </div>
          </div>

          {/* Deadline + Uncertainty Buffer */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="arrivalDeadlineLocal" className="block text-xs font-semibold text-navy-700">
                Optional Arrival Deadline
              </label>
              <input
                id="arrivalDeadlineLocal"
                type="datetime-local"
                {...register('arrivalDeadlineLocal')}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div>
              <label htmlFor="uncertaintyBufferMinutes" className="block text-xs font-semibold text-navy-700">
                Uncertainty Buffer (minutes)
              </label>
              <input
                id="uncertaintyBufferMinutes"
                type="number"
                min={0}
                max={120}
                {...register('uncertaintyBufferMinutes')}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              <p className="mt-1 text-[11px] text-navy-500">
                Buffer subtracted from deadline to estimate latest recommended departure.
              </p>
            </div>
          </div>

          {/* Allowed transport modes */}
          <div>
            <span className="block text-xs font-semibold text-navy-700">
              Allowed Transportation Modes
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {modes.map((mode) => {
                const selected = currentAllowedModes.includes(mode.code);
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => toggleMode(mode.code)}
                    aria-pressed={selected}
                    className={clsx(
                      'inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all',
                      selected
                        ? 'border-teal-600 bg-white text-navy-900 shadow-sm ring-1 ring-teal-500/30'
                        : 'border-slate-200 bg-slate-100 text-slate-500 opacity-75 hover:opacity-100'
                    )}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: mode.colorHex }}
                    />
                    {mode.name}
                  </button>
                );
              })}
            </div>
            {errors.allowedModes && (
              <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.allowedModes.message}</p>
            )}
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
        <Button type="button" variant="outline" onClick={handleClear} disabled={isSubmitting}>
          <RotateCcw className="h-4 w-4" />
          Clear
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={isLoadingStops}>
          <Search className="h-4 w-4" />
          Find Routes
        </Button>
      </div>
    </form>
  );
}
