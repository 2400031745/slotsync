import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { LandingPage } from './pages/public/LandingPage';
import { LoginPage } from './pages/public/LoginPage';
import { RegisterPage } from './pages/public/RegisterPage';
import { FeedbackPage } from './pages/shared/FeedbackPage';
import { ToastProvider } from './context/ToastContext';
import { SiteConfigProvider } from './context/SiteConfigContext';
import { StatusBadge } from './components/common/StatusBadge';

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
});

jest.mock('./context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    isAuthenticated: false,
    initializing: false,
    login: jest.fn(),
    register: jest.fn(),
    logout: jest.fn(),
    establishSession: jest.fn(),
    setUser: jest.fn(),
  }),
  getHomePathForRole: (r) => `/${(r || 'student').toLowerCase()}/overview`,
}));

function renderWithProviders(ui) {
  return render(
    <ToastProvider>
      <SiteConfigProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </SiteConfigProvider>
    </ToastProvider>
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
});
