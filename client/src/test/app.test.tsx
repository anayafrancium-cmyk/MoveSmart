import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../context/AuthContext';
import { JourneyPlannerForm } from '../components/planner/JourneyPlannerForm';
import { RouteComparisonCards } from '../components/routes/RouteComparisonCards';
import { TransitMap } from '../components/map/TransitMap';
import { AiAssistantPanel } from '../components/assistant/AiAssistantPanel';
import { FeedbackForm } from '../components/feedback/FeedbackForm';
import { ReportForm } from '../components/reports/ReportsSection';
import { transitApi } from '../services/api';
import { ComputedRoute, RouteComputationResult, TransportMode, TransportStop } from '../types/transit';

const mockStops: TransportStop[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    code: 'stop_liberty',
    name: 'Liberty Market',
    area: 'Gulberg III',
    latitude: 31.5112,
    longitude: 74.3426,
    stopType: 'hub',
    description: 'Liberty stop',
    lightingInfo: 'Available',
    accessibilityInfo: 'Unavailable',
    isActive: true,
    dataSource: 'Demo',
    verificationStatus: 'demonstration',
    lastVerifiedAt: null,
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    code: 'stop_pu',
    name: 'PU New Campus',
    area: 'Canal Bank',
    latitude: 31.4988,
    longitude: 74.2966,
    stopType: 'hub',
    description: 'PU stop',
    lightingInfo: 'Available',
    accessibilityInfo: 'Unavailable',
    isActive: true,
    dataSource: 'Demo',
    verificationStatus: 'demonstration',
    lastVerifiedAt: null,
  },
];

const mockModes: TransportMode[] = [
  {
    id: '33333333-3333-4333-8333-333333333333',
    code: 'electric_bus',
    name: 'Electric Bus',
    description: 'Electric service',
    colorHex: '#0d9488',
    isPublicTransport: true,
    isActive: true,
  },
  {
    id: '44444444-4444-4444-8444-444444444444',
    code: 'feeder_bus',
    name: 'Feeder Bus',
    description: 'Feeder service',
    colorHex: '#2563eb',
    isPublicTransport: true,
    isActive: true,
  },
];

const makeRoute = (cat: 'cheapest' | 'fastest' | 'balanced', fare: number, dur: number): ComputedRoute => ({
  routeSignature: `sig_${cat}`,
  category: cat,
  categoryLabel: `${cat} Option`,
  originStop: mockStops[0],
  destinationStop: mockStops[1],
  totalFarePkr: fare,
  totalDurationMinutes: dur,
  totalDistanceKm: 5.4,
  walkingDistanceKm: 0,
  transferCount: cat === 'balanced' ? 1 : 0,
  modesUsed: [{ code: 'electric_bus', name: 'Electric Bus', colorHex: '#0d9488' }],
  estimatedArrivalTime: '2026-12-18T11:00:00.000Z',
  latestDepartureTime: null,
  deadlineStatus: 'not_applicable',
  uncertaintyBufferMinutes: 0,
  segments: [
    {
      sequence: 1,
      connectionId: `conn_${cat}`,
      fromStop: mockStops[0],
      toStop: mockStops[1],
      mode: {
        id: mockModes[0].id,
        code: 'electric_bus',
        name: 'Electric Bus',
        colorHex: '#0d9488',
        isPublicTransport: true,
      },
      routeLabel: 'E-04',
      farePkr: fare,
      travelDurationMinutes: dur,
      waitingDurationMinutes: 0,
      transferDurationMinutes: 0,
      totalSegmentDurationMinutes: dur,
      distanceKm: 5.4,
      isTransfer: false,
      geometryType: 'schematic',
      coordinates: [
        [31.5112, 74.3426],
        [31.4988, 74.2966],
      ],
      instruction: 'Board Electric Bus',
      dataSource: 'Demo',
      verificationStatus: 'demonstration',
    },
  ],
  warnings: [],
  verifiedDisruptions: [],
  communityAdvisories: [],
  dataDisclaimer: 'Demo disclaimer',
});

function withProviders(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

describe('MoveSmart Frontend Interactions', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(transitApi, 'getMe').mockResolvedValue({ user: null });
  });

  it('validates journey form, selects stops, swaps, and submits payload', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <JourneyPlannerForm
        stops={mockStops}
        modes={mockModes}
        onSubmitPlan={onSubmit}
      />
    );

    // Submitting without stops triggers validation errors
    await user.click(screen.getByRole('button', { name: /find routes/i }));
    expect(await screen.findByText(/please select a valid origin stop/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    // Select Origin and Destination via combobox
    const originInput = screen.getByRole('combobox', { name: /origin stop/i });
    await user.click(originInput);
    await user.click(screen.getByText('Liberty Market'));

    const destInput = screen.getByRole('combobox', { name: /destination stop/i });
    await user.click(destInput);
    await user.click(screen.getByText('PU New Campus'));

    // Swap origin and destination
    await user.click(screen.getByRole('button', { name: /swap origin and destination/i }));

    await user.click(screen.getByRole('button', { name: /find routes/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          originStopId: mockStops[1].id,
          destinationStopId: mockStops[0].id,
        })
      );
    });
  });

  it('renders route cards, switches selection, and updates map', async () => {
    const user = userEvent.setup();
    const result: RouteComputationResult = {
      originStop: mockStops[0],
      destinationStop: mockStops[1],
      sameOriginDestination: false,
      preferredPriority: 'balanced',
      alternatives: {
        cheapest: makeRoute('cheapest', 45, 38),
        fastest: makeRoute('fastest', 85, 19),
        balanced: makeRoute('balanced', 55, 25),
      },
      feasibleCandidateCount: 3,
      rejectedReasons: [],
      excludedByVerifiedClosures: 0,
      geometryDisclaimer: 'Schematic',
      dataDisclaimer: 'Demo',
    };

    const onSelect = vi.fn();
    const { rerender } = render(
      <>
        <RouteComparisonCards
          result={result}
          selectedCategory="balanced"
          onSelectCategory={onSelect}
          onInspectRoute={vi.fn()}
        />
        <TransitMap route={result.alternatives.balanced} />
      </>
    );

    expect(screen.getByText('PKR 45')).toBeInTheDocument();
    expect(screen.getByText('PKR 85')).toBeInTheDocument();
    expect(screen.getByText('PKR 55')).toBeInTheDocument();
    expect(screen.getByText(/Route Map — balanced Option/i)).toBeInTheDocument();

    await user.click(screen.getByText('PKR 45'));
    expect(onSelect).toHaveBeenCalledWith('cheapest');

    rerender(
      <>
        <RouteComparisonCards
          result={result}
          selectedCategory="cheapest"
          onSelectCategory={onSelect}
          onInspectRoute={vi.fn()}
        />
        <TransitMap route={result.alternatives.cheapest} />
      </>
    );
    expect(screen.getByText(/Route Map — cheapest Option/i)).toBeInTheDocument();
  });

  it('handles AI assistant clarification workflow', async () => {
    const user = userEvent.setup();
    vi.spyOn(transitApi, 'askAssistant').mockResolvedValueOnce({
      status: 'needs_clarification',
      message: 'Please select exact origin stop.',
      explanationSource: 'fallback',
      extractedConstraints: { priority: 'balanced' },
      clarification: {
        field: 'origin',
        originCandidates: mockStops,
        destinationCandidates: [mockStops[1]],
      },
    });

    render(withProviders(<AiAssistantPanel />));

    const input = screen.getByLabelText(/ask movesmart ai assistant/i);
    await user.type(input, 'Go from Gulberg to PU');
    await user.click(screen.getByRole('button', { name: /ask/i }));

    expect(await screen.findByText(/please select exact origin stop/i)).toBeInTheDocument();
    expect(screen.getByText(/Liberty Market \(Gulberg III\)/i)).toBeInTheDocument();
  });

  it('submits community report and feedback forms cleanly and shows errors on failure', async () => {
    const user = userEvent.setup();
    vi.spyOn(transitApi, 'submitReport').mockResolvedValueOnce({
      report: {
        id: 'rep-1',
        userId: null,
        category: 'unusual_delay',
        description: 'Feeder bus delayed 15 minutes at Canal.',
        modeId: null,
        modeName: null,
        modeCode: null,
        stopId: null,
        stopName: null,
        latitude: null,
        longitude: null,
        status: 'pending',
        verificationStatus: 'unverified',
        aiSuggestedCategory: null,
        reportCount: 1,
        provenance: 'community_submission',
        moderationNotes: null,
        moderatedAt: null,
        expiresAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      aggregated: false,
      notice: 'Report submitted as unverified.',
    });

    render(withProviders(<ReportForm modes={mockModes} stops={mockStops} onSubmitted={vi.fn()} />));
    await user.type(
      screen.getByLabelText(/description/i),
      'Feeder bus delayed 15 minutes at Canal.'
    );
    await user.click(screen.getByRole('button', { name: /submit unverified report/i }));
    expect(await screen.findByText(/report submitted as unverified/i)).toBeInTheDocument();

    // Feedback form error state test
    vi.spyOn(transitApi, 'submitFeedback').mockRejectedValueOnce(new Error('Server offline'));
    render(withProviders(<FeedbackForm modes={mockModes} />));
    await user.click(screen.getByRole('button', { name: /submit feedback/i }));
    expect(await screen.findByText(/server offline/i)).toBeInTheDocument();
  });
});
