import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { LandingPage } from './pages/public/LandingPage';
import { LoginPage } from './pages/public/LoginPage';
import { RegisterPage } from './pages/public/RegisterPage';
import { FeedbackPage } from './pages/shared/FeedbackPage';
import { ScannerPage } from './pages/shared/ScannerPage';
import { WaitingListPage } from './pages/shared/WaitingListPage';
import { ResourceExplorerPage } from './pages/shared/ResourceExplorerPage';
import { ToastProvider } from './context/ToastContext';
import { SiteConfigProvider } from './context/SiteConfigContext';
import { ThemeProvider } from './context/ThemeContext';
import { ThemeToggle } from './components/common/ThemeToggle';
import { SessionTimeoutModal } from './components/common/SessionTimeoutModal';
import { StatusBadge } from './components/common/StatusBadge';
import { KLCoinLoader } from './components/common/KLCoinLoader';
import { PageSceneBanner } from './components/common/PageSceneGraphics';
import { CalendarPage } from './pages/shared/CalendarPage';
import { CampusMapPage } from './pages/shared/CampusMapPage';
import { ClubsEventsPage } from './pages/shared/ClubsEventsPage';

jest.mock('./services/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(() => Promise.resolve({ data: { success: true, data: {} } })),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
    interceptors: {
      request: { use: jest.fn() },
      response: { use: jest.fn() },
    },
  },
  refreshClient: { post: jest.fn() },
  setAccessToken: jest.fn(),
  getAccessToken: jest.fn(() => null),
  registerAuthClearedHandler: jest.fn(),
  extractErrorMessage: (err, fb) => err?.message || fb,
  resolveAssetUrl: (p) => p || '/images/meeting-space.jpg',
}));

jest.mock('./services/endpoints', () => ({
  slotSyncApi: {
    getPublicStats: jest.fn(),
    getDepartments: jest.fn(),
    getMyFeedback: jest.fn(),
    getMyWaitlist: jest.fn(),
    scannerVerify: jest.fn(),
    scannerCheckIn: jest.fn(),
    getCategories: jest.fn(),
    getBuildings: jest.fn(),
    getResources: jest.fn(),
    getMyBookings: jest.fn(),
    getCampusMapSummary: jest.fn(),
    getCampusClubs: jest.fn(),
    getCampusEvents: jest.fn(),
  },
}));

const { slotSyncApi } = require('./services/endpoints');

beforeEach(() => {
  slotSyncApi.getPublicStats.mockResolvedValue({
    data: { success: true, data: { activeResources: 12, categories: 6, departments: 6, totalBookings: 11 } },
  });
  slotSyncApi.getDepartments.mockResolvedValue({
    data: { success: true, data: [{ id: 1, code: 'CSE', name: 'Computer Science' }] },
  });
  slotSyncApi.getMyFeedback.mockResolvedValue({
    data: { success: true, data: { content: [] } },
  });
  slotSyncApi.getMyWaitlist.mockResolvedValue({
    data: {
      success: true,
      data: [
        {
          id: 99,
          resourceName: 'Peacock Hall',
          building: 'Central Block',
          requestedDate: '2027-01-15',
          requestedStartTime: '10:00:00',
          requestedEndTime: '11:00:00',
          seatsRequested: 1,
          purpose: 'Guest talk',
          urgencyLevel: 'HIGH',
          priorityScore: 54.0,
          fairnessAdjustmentScore: 100,
          previousFailedAttempts: 0,
          status: 'WAITING',
          queuePosition: 1,
          waitDurationScore: 20,
          urgencyScore: 80,
          failedAttemptsScore: 0,
          fairnessScore: 100,
        },
      ],
    },
  });
  slotSyncApi.scannerVerify.mockResolvedValue({
    data: {
      success: true,
      data: {
        outcome: 'TOO_EARLY',
        message: 'Too early. Check-in opens 15 min prior.',
        bookingReference: 'SYN-ABCD1234',
        resourceName: 'Rose Hall',
        building: 'C-Block',
        bookingDate: '2027-01-15',
        startTime: '10:00:00',
        endTime: '11:00:00',
        seatsReserved: 1,
        attendeeName: 'Test Student',
        status: 'CONFIRMED',
      },
    },
  });
  slotSyncApi.getCategories.mockResolvedValue({
    data: {
      success: true,
      data: [
        { id: 1, name: 'Seminar Halls', slug: 'seminar-halls' },
        { id: 2, name: 'Computer Laboratories', slug: 'computer-labs' },
      ],
    },
  });
  slotSyncApi.getMyBookings.mockResolvedValue({
    data: { success: true, data: { content: [] } },
  });
  slotSyncApi.getCampusMapSummary.mockResolvedValue({
    data: {
      success: true,
      data: [
        { building: 'Central Block', activeResources: 4, totalCapacity: 2800, currentlyOccupied: 1, upcomingEvents: 2, topResourceNames: ['Peacock Hall'] },
        { building: 'C-Block', activeResources: 6, totalCapacity: 420, currentlyOccupied: 0, upcomingEvents: 0, topResourceNames: ['CODE AI Lab'] },
      ],
    },
  });
  slotSyncApi.getCampusClubs.mockResolvedValue({
    data: {
      success: true,
      data: [
        { id: 1, code: 'ZEROONE', name: 'ZeroOne Code Club', category: 'Technical', building: 'C-Block', description: 'Competitive coding & dev club.', memberCount: 340, joined: false },
      ],
    },
  });
  slotSyncApi.getCampusEvents.mockResolvedValue({
    data: { success: true, data: [] },
  });
  slotSyncApi.getBuildings.mockResolvedValue({
    data: { success: true, data: ['Central Block', 'C-Block'] },
  });
  slotSyncApi.getResources.mockResolvedValue({
    data: {
      success: true,
      data: {
        content: [
          {
            id: 10,
            name: 'Peacock Hall',
            code: 'HALL-PEA-01',
            categoryId: 1,
            categoryName: 'Seminar Halls',
            categorySlug: 'seminar-halls',
            building: 'Central Block',
            floor: 'Ground Floor',
            roomNumber: 'CB-G01',
            capacity: 1200,
            bookingMode: 'EXCLUSIVE',
            description: 'Flagship campus convention hall with acoustic baffling.',
            facilities: ['4K LED Wall', 'Line Array Audio'],
            imageUrl: '/images/convention-center.jpg',
            minBookingMinutes: 60,
            maxBookingMinutes: 480,
            slotIncrementMinutes: 30,
            requiresApproval: true,
            status: 'ACTIVE',
          },
          {
            id: 11,
            name: 'CODE AI & Deep Learning Lab',
            code: 'LAB-CODE-C401',
            categoryId: 2,
            categoryName: 'Computer Laboratories',
            categorySlug: 'computer-labs',
            building: 'C-Block',
            floor: '4th Floor',
            roomNumber: 'C-401',
            capacity: 60,
            bookingMode: 'SHARED_CAPACITY',
            description: 'GPU workstation cluster for research and coding.',
            facilities: ['RTX Nodes', 'Dual Displays'],
            imageUrl: '/images/computer-lab.jpg',
            minBookingMinutes: 60,
            maxBookingMinutes: 240,
            slotIncrementMinutes: 30,
            requiresApproval: false,
            status: 'ACTIVE',
          },
        ],
        page: 0,
        totalPages: 1,
        totalElements: 2,
      },
    },
  });
});

jest.mock('./context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    isAuthenticated: false,
    initializing: false,
    sessionEndReason: null,
    clearSessionEndReason: jest.fn(),
    login: jest.fn(),
    register: jest.fn(),
    logout: jest.fn(),
    establishSession: jest.fn(),
    setUser: jest.fn(),
  }),
  getHomePathForRole: (r) => `/${(r || 'student').toLowerCase()}/overview`,
}));

function renderWithProviders(ui, initialEntries = ['/']) {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <SiteConfigProvider>
          <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
        </SiteConfigProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('SlotSync Frontend Core Workflows', () => {
  test('renders landing page heading and live stats from API', async () => {
    renderWithProviders(<LandingPage />);
    expect(screen.getByText(/Campus Resources\./i)).toBeInTheDocument();
    expect(screen.getByText(/Fluidly Orchestrated\./i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('12')).toBeInTheDocument();
    });
  });

  test('validates login form inputs before submission', async () => {
    renderWithProviders(<LoginPage />);
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    await waitFor(() => {
      expect(screen.getByText(/valid university email/i)).toBeInTheDocument();
      expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    });
  });

  test('register page restricts account types to STUDENT and FACULTY (no ADMIN)', () => {
    renderWithProviders(<RegisterPage />);
    const accountSelect = screen.getByLabelText(/account type/i);
    const options = Array.from(accountSelect.options).map((o) => o.value);
    expect(options).toEqual(['STUDENT', 'FACULTY']);
    expect(options).not.toContain('ADMIN');
  });

  test('status badge formats enum labels cleanly', () => {
    render(<StatusBadge value="PENDING_APPROVAL" />);
    expect(screen.getByText(/pending approval/i)).toBeInTheDocument();
  });

  test('feedback page renders categories, severity, and file upload control', async () => {
    renderWithProviders(<FeedbackPage />);
    expect(screen.getByText(/Feedback & Bug Reports/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Bug Report/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Severity/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/No feedback submitted yet/i)).toBeInTheDocument();
    });
  });

  test('waiting list page renders transparent 40/30/20/10 score breakdown and policy notice', async () => {
    renderWithProviders(<WaitingListPage />);
    await waitFor(() => {
      expect(screen.getByText(/Peacock Hall/i)).toBeInTheDocument();
      expect(screen.getByText(/Wait Time \(40%\)/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Urgency \(30%\)/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/Exact wait times cannot be promised/i)).toBeInTheDocument();
    });
  });

  test('QR scanner verifies booking reference and renders clear TOO_EARLY status', async () => {
    renderWithProviders(<ScannerPage />);
    const input = screen.getByLabelText(/Booking Reference or Scanned QR Payload/i);
    await userEvent.type(input, 'SYN-ABCD1234');
    await userEvent.click(screen.getByRole('button', { name: /^Verify Pass$/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/TOO EARLY/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/Rose Hall/i).length).toBeGreaterThanOrEqual(1);
    });
  });

  test('dark and light mode toggle updates document class and persists to localStorage', async () => {
    window.localStorage.removeItem('slotsync-theme');
    document.documentElement.classList.remove('dark');
    renderWithProviders(<ThemeToggle showLabel />);
    const btn = screen.getByRole('button', { name: /switch to dark mode/i });
    await userEvent.click(btn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem('slotsync-theme')).toBe('dark');
    await userEvent.click(screen.getByRole('button', { name: /switch to light mode/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(window.localStorage.getItem('slotsync-theme')).toBe('light');
  });

  test('login page displays clear session-expired banners for idle and max timeout reasons', () => {
    const { unmount } = renderWithProviders(<LoginPage />, ['/login?reason=idle']);
    expect(screen.getAllByText(/Session Expired \(Inactivity\)/i).length).toBeGreaterThanOrEqual(1);
    unmount();

    renderWithProviders(<LoginPage />, ['/login?reason=max']);
    expect(screen.getAllByText(/Session Expired \(Max Duration\)/i).length).toBeGreaterThanOrEqual(1);
  });

  test('session timeout warning modal renders countdown and extend/logout actions', async () => {
    const onExtend = jest.fn();
    const onLogout = jest.fn();
    renderWithProviders(
      <SessionTimeoutModal
        open
        kind="idle"
        remainingSeconds={45}
        onExtend={onExtend}
        onLogout={onLogout}
      />
    );
    expect(screen.getByText(/0:45/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Stay Signed In/i }));
    expect(onExtend).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: /Sign Out Now/i }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  test('explore resources page renders interactive constellation, view switcher, and compare dock', async () => {
    renderWithProviders(<ResourceExplorerPage />);
    await waitFor(() => {
      expect(screen.getAllByText(/Living Spaces/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/Peacock Hall/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/CODE AI & Deep Learning Lab/i).length).toBeGreaterThanOrEqual(1);
    });

    // Spotlight featured badge visible by default
    expect(screen.getByText(/Featured Space/i)).toBeInTheDocument();

    // Switch layout to Blueprint architectural strips
    await userEvent.click(screen.getByRole('tab', { name: /Blueprint/i }));
    await waitFor(() => {
      expect(screen.queryByText(/Featured Space/i)).not.toBeInTheDocument();
      expect(screen.getAllByText(/Peacock Hall/i).length).toBeGreaterThanOrEqual(1);
    });

    // Select a venue to compare and confirm dock appears
    await userEvent.click(screen.getByRole('button', { name: /Compare Peacock Hall/i }));
    expect(screen.getByText(/1\/3 selected/i)).toBeInTheDocument();

    // Click constellation orbital node for Computer Laboratories
    await userEvent.click(screen.getByRole('button', { name: /Computer Laboratories \(1 space\)/i }));
    await waitFor(() => {
      expect(slotSyncApi.getResources).toHaveBeenCalledWith(
        expect.objectContaining({ categoryId: '2' })
      );
    });
  });

  test('renders KL rotating coin vault loader and page scene banner cleanly', () => {
    renderWithProviders(
      <>
        <KLCoinLoader size="lg" label="Syncing KL campus…" sublabel="Updating room schedules" />
        <PageSceneBanner scene="bookings" eyebrow="Live" title="Booking Scene" subtitle="Animated artwork active" />
      </>
    );
    expect(screen.getAllByText('KL').length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText(/Syncing KL campus/i)).toBeInTheDocument();
    expect(screen.getByText(/Booking Scene/i)).toBeInTheDocument();
  });

  test('academic calendar filters by KL year and batch across Year Atlas and Timeline views', async () => {
    renderWithProviders(<CalendarPage />);
    expect(screen.getByText(/Academic Calendar & Planner/i)).toBeInTheDocument();
    // Switch to 2025-26 and confirm Y22 graduating batch appears
    await userEvent.click(screen.getByRole('button', { name: '2025–26' }));
    expect(screen.getByRole('button', { name: /Y22 · 4th Year/i })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Y22 · 4th Year/i }));
    // Switch to Timeline view and confirm Convocation milestone renders
    await userEvent.click(screen.getByRole('tab', { name: /Timeline/i }));
    expect(screen.getByText(/Annual Convocation Ceremony \(Y22\)/i)).toBeInTheDocument();
  });

  test('campus 3D map and SAC clubs hub render real KL data and interactive controls', async () => {
    const { unmount } = renderWithProviders(<CampusMapPage />);
    expect(screen.getByText(/KL University 3D Campus Twin/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /C-Block:/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/CODE AI Lab/i).length).toBeGreaterThanOrEqual(1);
    });
    unmount();

    renderWithProviders(<ClubsEventsPage />);
    expect(screen.getAllByText(/SURABHI/i).length).toBeGreaterThanOrEqual(1);
    const clubsBtn = await screen.findByRole('button', { name: /SAC Clubs \(1\)/i });
    await userEvent.click(clubsBtn);
    await waitFor(() => {
      expect(screen.getByText(/ZeroOne Code Club/i)).toBeInTheDocument();
    });
  });
});
