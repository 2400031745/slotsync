import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SiteConfigProvider } from './context/SiteConfigContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { GlobalTaskCoinIndicator } from './components/common/KLCoinLoader';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { DashboardLayout } from './layouts/DashboardLayout';

import { LandingPage } from './pages/public/LandingPage';
import { LoginPage } from './pages/public/LoginPage';
import { RegisterPage } from './pages/public/RegisterPage';
import { ForgotPasswordPage } from './pages/public/ForgotPasswordPage';

import { ResourceExplorerPage } from './pages/shared/ResourceExplorerPage';
import { ResourceDetailPage } from './pages/shared/ResourceDetailPage';
import { UserDashboardPage } from './pages/shared/UserDashboardPage';
import { MyBookingsPage } from './pages/shared/MyBookingsPage';
import { WaitingListPage } from './pages/shared/WaitingListPage';
import { CalendarPage } from './pages/shared/CalendarPage';
import { NotificationsPage } from './pages/shared/NotificationsPage';
import { ProfilePage } from './pages/shared/ProfilePage';

import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminResourcesPage } from './pages/admin/AdminResourcesPage';
import { AdminBookingsPage } from './pages/admin/AdminBookingsPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminWaitlistPage } from './pages/admin/AdminWaitlistPage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { DevStudioPage } from './pages/dev/DevStudioPage';
import { CampusMapPage } from './pages/shared/CampusMapPage';
import { ClubsEventsPage } from './pages/shared/ClubsEventsPage';
import { FeedbackPage } from './pages/shared/FeedbackPage';
import { AdminFeedbackPage } from './pages/admin/AdminFeedbackPage';
import { ScannerPage } from './pages/shared/ScannerPage';

function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <SiteConfigProvider>
          <AuthProvider>
          <GlobalTaskCoinIndicator />
          <BrowserRouter>
            <Routes>
              {/* Public Pages */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/explore" element={<ResourceExplorerPage standalone detailPrefix="/resources" />} />
              <Route path="/resources/:id" element={<ResourceDetailPage standalone backTo="/explore" />} />
              <Route path="/campus-map" element={<CampusMapPage standalone />} />
              <Route path="/clubs-events" element={<ClubsEventsPage standalone />} />

              {/* Exclusive DEV Control Studio (strictly 1 DEV account) */}
              <Route
                path="/dev"
                element={
                  <ProtectedRoute allowedRoles={['DEV']}>
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="studio" replace />} />
                <Route path="studio" element={<DevStudioPage />} />
              </Route>

              {/* Student Portal */}
              <Route
                path="/student"
                element={
                  <ProtectedRoute allowedRoles={['STUDENT', 'ADMIN', 'DEV']}>
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<UserDashboardPage variant="STUDENT" />} />
                <Route path="resources" element={<ResourceExplorerPage detailPrefix="/student/resources" />} />
                <Route path="resources/:id" element={<ResourceDetailPage backTo="/student/resources" />} />
                <Route path="bookings" element={<MyBookingsPage />} />
                <Route path="waiting-list" element={<WaitingListPage />} />
                <Route path="calendar" element={<CalendarPage />} />
                <Route path="campus-map" element={<CampusMapPage />} />
                <Route path="clubs-events" element={<ClubsEventsPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="feedback" element={<FeedbackPage />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>

              {/* Faculty Portal */}
              <Route
                path="/faculty"
                element={
                  <ProtectedRoute allowedRoles={['FACULTY', 'ADMIN', 'DEV']}>
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<UserDashboardPage variant="FACULTY" />} />
                <Route path="resources" element={<ResourceExplorerPage detailPrefix="/faculty/resources" />} />
                <Route path="resources/:id" element={<ResourceDetailPage backTo="/faculty/resources" />} />
                <Route path="bookings" element={<MyBookingsPage />} />
                <Route path="waiting-list" element={<WaitingListPage />} />
                <Route path="calendar" element={<CalendarPage />} />
                <Route path="campus-map" element={<CampusMapPage />} />
                <Route path="clubs-events" element={<ClubsEventsPage />} />
                <Route path="scanner" element={<ScannerPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="feedback" element={<FeedbackPage />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>

              {/* Admin & DEV Portal */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN', 'DEV']}>
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<AdminOverviewPage />} />
                <Route path="resources" element={<AdminResourcesPage />} />
                <Route path="bookings" element={<AdminBookingsPage />} />
                <Route path="scanner" element={<ScannerPage />} />
                <Route path="users" element={<AdminUsersPage />} />
                <Route path="waiting-list" element={<AdminWaitlistPage />} />
                <Route path="feedback" element={<AdminFeedbackPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="analytics" element={<AdminAnalyticsPage />} />
                <Route path="audit-logs" element={<AdminAuditLogsPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </SiteConfigProvider>
    </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
