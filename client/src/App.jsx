import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthProvider';
import { ThemeProvider } from './context/ThemeProvider';
import { GuestRoute, ProtectedRoute } from './components/RouteGuards';
import ErrorBoundary from './components/ErrorBoundary';
import { PageLoader } from './components/Spinner';
import AppLayout from './layouts/AppLayout';
import AuthLayout from './layouts/AuthLayout';

// Each page is its own chunk, so the first load only downloads what it shows.
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Interviews = lazy(() => import('./pages/Interviews'));
const AddInterview = lazy(() => import('./pages/AddInterview'));
const InterviewDetail = lazy(() => import('./pages/InterviewDetail'));
const EditInterview = lazy(() => import('./pages/EditInterview'));
const ApplicationDetail = lazy(() => import('./pages/ApplicationDetail'));
const Questions = lazy(() => import('./pages/Questions'));
const Insights = lazy(() => import('./pages/Insights'));
const Settings = lazy(() => import('./pages/Settings'));
const NotFound = lazy(() => import('./pages/NotFound'));

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <ErrorBoundary>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route element={<AuthLayout />}>
                  <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
                  <Route path="/register" element={<GuestRoute><Register /></GuestRoute>} />
                  <Route path="/forgot-password" element={<GuestRoute><ForgotPassword /></GuestRoute>} />
                  <Route path="/reset-password" element={<ResetPassword />} />
                </Route>

                <Route
                  element={
                    <ProtectedRoute>
                      <AppLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/interviews" element={<Interviews />} />
                  <Route path="/interviews/new" element={<AddInterview />} />
                  <Route path="/interviews/:id" element={<InterviewDetail />} />
                  <Route path="/interviews/:id/edit" element={<EditInterview />} />
                  <Route path="/applications/:id" element={<ApplicationDetail />} />
                  <Route path="/questions" element={<Questions />} />
                  <Route path="/insights" element={<Insights />} />
                  <Route path="/settings" element={<Settings />} />
                </Route>

                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
