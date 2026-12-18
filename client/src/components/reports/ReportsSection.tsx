import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle, Navigation, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { transitApi } from '../../services/api';
import { DisruptionReportRecord, TransportMode, TransportStop } from '../../types/transit';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { AlertBanner } from '../common/AlertBanner';
import { useAuth } from '../../context/AuthContext';

const reportFormSchema = z.object({
  category: z.enum([
    'service_disruption',
    'route_closure',
    'unusual_delay',
    'crowding',
    'accessibility_issue',
    'other',
  ]),
  description: z.string().trim().min(8, 'Please enter at least 8 characters').max(1000),
  modeId: z.string().optional(),
  stopId: z.string().optional(),
  latitude: z.union([z.literal(''), z.coerce.number().min(-90).max(90)]).optional(),
  longitude: z.union([z.literal(''), z.coerce.number().min(-180).max(180)]).optional(),
  useAiClassification: z.boolean().default(false),
});

type ReportFormValues = z.infer<typeof reportFormSchema>;

const CATEGORY_LABELS: Record<DisruptionReportRecord['category'], string> = {
  service_disruption: 'Service disruption',
  route_closure: 'Route closure',
  unusual_delay: 'Unusual delay',
  crowding: 'Crowding',
  accessibility_issue: 'Accessibility issue',
  other: 'Other transportation problem',
};

export function ReportForm({
  modes,
  stops,
  onSubmitted,
}: {
  modes: TransportMode[];
  stops: TransportStop[];
  onSubmitted: () => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ReportFormValues>({
    resolver: zodResolver(reportFormSchema),
    defaultValues: {
      category: 'unusual_delay',
      description: '',
      modeId: '',
      stopId: '',
      latitude: '',
      longitude: '',
      useAiClassification: false,
    },
  });

  const handleAttachLocation = () => {
    setGeoStatus(null);
    if (!('geolocation' in navigator)) {
      setGeoStatus('Browser geolocation is unavailable.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValue('latitude', Number(pos.coords.latitude.toFixed(6)));
        setValue('longitude', Number(pos.coords.longitude.toFixed(6)));
        setGeoStatus('Current coordinates attached for this report only.');
      },
      () => {
        setGeoStatus('Location permission denied or unavailable.');
      }
    );
  };

  const onSubmit = async (values: ReportFormValues) => {
    setSubmitting(true);
    setNotice(null);
    setError(null);
    try {
      const res = await transitApi.submitReport({
        category: values.category,
        description: values.description,
        modeId: values.modeId || undefined,
        stopId: values.stopId || undefined,
        latitude: values.latitude === '' || values.latitude === undefined ? undefined : Number(values.latitude),
        longitude: values.longitude === '' || values.longitude === undefined ? undefined : Number(values.longitude),
        useAiClassification: values.useAiClassification,
      });
      setNotice(res.notice);
      reset();
      onSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit report');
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
        <AlertTriangle className="h-5 w-5 text-amber-600" />
        <h2 className="text-base font-bold text-navy-900">Report a Transit Disruption</h2>
      </div>
      <p className="text-xs text-navy-600">
        New community reports are automatically marked <strong>unverified</strong> and expire after 24
        hours unless verified by a moderator.
      </p>

      {notice && <AlertBanner tone="success">{notice}</AlertBanner>}
      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="rep-cat" className="block text-xs font-semibold text-navy-700">
            Category
          </label>
          <select
            id="rep-cat"
            {...register('category')}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900"
          >
            {Object.entries(CATEGORY_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="rep-mode" className="block text-xs font-semibold text-navy-700">
            Transport Mode (Optional)
          </label>
          <select
            id="rep-mode"
            {...register('modeId')}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900"
          >
            <option value="">Not specified</option>
            {modes.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="rep-stop" className="block text-xs font-semibold text-navy-700">
          Nearby Stop (Optional)
        </label>
        <select
          id="rep-stop"
          {...register('stopId')}
          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900"
        >
          <option value="">Not tied to a specific stop</option>
          {stops.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.area})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="rep-desc" className="block text-xs font-semibold text-navy-700">
          Description
        </label>
        <textarea
          id="rep-desc"
          rows={3}
          placeholder="Describe the delay, crowding, closure, or accessibility issue…"
          {...register('description')}
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-navy-900"
        />
        {errors.description && (
          <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
        <button
          type="button"
          onClick={handleAttachLocation}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline"
        >
          <Navigation className="h-3.5 w-3.5" />
          Attach optional GPS coordinates
        </button>

        <label className="inline-flex items-center gap-2 text-xs text-navy-700">
          <input type="checkbox" {...register('useAiClassification')} className="rounded" />
          Suggest category tag with Gemini (stays unverified)
        </label>
      </div>

      {geoStatus && <p className="text-xs text-navy-600">{geoStatus}</p>}

      <Button type="submit" loading={submitting}>
        Submit Unverified Report
      </Button>
    </form>
  );
}

export function ReportList({
  reports,
  onModerated,
}: {
  reports: DisruptionReportRecord[];
  onModerated: () => void;
}) {
  const { user } = useAuth();
  const [moderatingId, setModeratingId] = useState<string | null>(null);
  const [modError, setModError] = useState<string | null>(null);

  const handleModerate = async (id: string, status: 'verified' | 'rejected') => {
    setModeratingId(id);
    setModError(null);
    try {
      await transitApi.moderateReport(id, {
        status,
        moderationNotes: status === 'verified' ? 'Verified by moderator' : 'Rejected by moderator',
      });
      onModerated();
    } catch (err) {
      setModError(err instanceof Error ? err.message : 'Moderation failed');
    } finally {
      setModeratingId(null);
    }
  };

  return (
    <div className="space-y-3">
      {modError && <AlertBanner tone="error">{modError}</AlertBanner>}

      {reports.map((report) => (
        <div
          key={report.id}
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={report.verificationStatus === 'verified' ? 'emerald' : 'amber'}>
                {report.verificationStatus === 'verified' ? 'Verified' : 'Unverified'}
              </Badge>
              <Badge tone="navy">{CATEGORY_LABELS[report.category] ?? report.category}</Badge>
              {report.modeName && <Badge tone="slate">{report.modeName}</Badge>}
              {report.stopName && <Badge tone="slate">{report.stopName}</Badge>}
              {report.reportCount > 1 && (
                <Badge tone="teal">{report.reportCount} similar reports</Badge>
              )}
            </div>

            <span className="inline-flex items-center gap-1 text-xs text-navy-500">
              <Clock className="h-3.5 w-3.5" />
              {new Date(report.createdAt).toLocaleString([], {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>

          <p className="mt-2.5 text-sm text-navy-900">{report.description}</p>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-navy-500">
            <span>
              Status: <strong className="capitalize">{report.status}</strong> · Expires{' '}
              {new Date(report.expiresAt).toLocaleDateString()}
              {report.aiSuggestedCategory && ` · AI tag: ${report.aiSuggestedCategory}`}
            </span>

            {user?.role === 'admin' && report.status === 'pending' && (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  loading={moderatingId === report.id}
                  onClick={() => handleModerate(report.id, 'verified')}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Verify
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  loading={moderatingId === report.id}
                  onClick={() => handleModerate(report.id, 'rejected')}
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject
                </Button>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
