import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { Logo } from '../../components/common/Logo';
import { ThemeToggle } from '../../components/common/ThemeToggle';
import { AmbientCanvas } from '../../components/common/AmbientCanvas';
import { PageSceneGraphic } from '../../components/common/PageSceneGraphics';
import { KLInlineCoin } from '../../components/common/KLCoinLoader';
import { getHomePathForRole, useAuth } from '../../context/AuthContext';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useToast } from '../../context/ToastContext';
import { extractErrorMessage } from '../../services/api';

const SESSION_NOTICES = {
  idle: {
    tone: 'amber',
    title: 'Session Expired (Inactivity)',
    text: 'You were signed out automatically after 15 minutes of inactivity. Please sign in again to continue.',
  },
  max: {
    tone: 'amber',
    title: 'Session Expired (Max Duration)',
    text: 'Your session reached its maximum duration. Please sign in again.',
  },
  expired: {
    tone: 'amber',
    title: 'Session Expired',
    text: 'Your session has expired. Please sign in again to access your workspace.',
  },
  revoked: {
    tone: 'rose',
    title: 'Session Ended',
    text: 'Your session has ended. Please sign in again to continue.',
  },
  deactivated: {
    tone: 'rose',
    title: 'Account Deactivated',
    text: 'Your account has been deactivated by campus administration.',
  },
  logout: {
    tone: 'emerald',
    title: 'Signed Out',
    text: 'You have been signed out safely.',
  },
};

const schema = z.object({
  email: z.string().email('Enter a valid university email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export function LoginPage() {
  const { login, sessionEndReason, clearSessionEndReason } = useAuth();
  const { config } = useSiteConfig();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const toast = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const reasonKey = searchParams.get('reason') || sessionEndReason || null;
  const sessionNotice = reasonKey ? SESSION_NOTICES[reasonKey] : null;

  useEffect(() => {
    if (reasonKey === 'idle' || reasonKey === 'max' || reasonKey === 'expired') {
      toast.warning(SESSION_NOTICES[reasonKey].title);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reasonKey]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const user = await login(values.email.trim(), values.password);
      clearSessionEndReason?.();
      toast.success(`Welcome back, ${user.fullName.split(' ')[0]}!`);
      const from = location.state?.from;
      const target = from && from !== '/login' ? from : getHomePathForRole(user.role);
      navigate(target, { replace: true });
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Invalid email or password.'));
    }
  };

  return (
    <AmbientCanvas className="relative flex items-center justify-center p-4 sm:p-8">
      <div className="fixed right-4 top-4 z-40">
        <ThemeToggle showLabel />
      </div>
      <div className="grid w-full max-w-5xl items-stretch gap-6 lg:grid-cols-12">
        {/* Glossy Cobalt Showcase Panel */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="ss-cobalt-glass relative hidden flex-col justify-between overflow-hidden rounded-[32px] p-10 text-white lg:col-span-5 lg:flex"
        >
          <div className="ss-orbit pointer-events-none absolute -bottom-24 -right-24 h-64 w-64 rounded-full border border-dashed border-radium/35" />
          <Link to="/"><Logo light siteName={config.site_name} /></Link>
          <div className="relative z-10 my-4 flex justify-center rounded-3xl border border-white/15 bg-white/5 p-3 backdrop-blur-sm">
            <PageSceneGraphic scene="auth-login" className="h-[116px] w-[210px]" />
          </div>
          <div className="relative z-10">
            <h2 className="text-3xl font-extrabold leading-tight tracking-tight">
              Fluid Access to Every Campus Space.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-white/80">
              Book labs, halls, study spaces, and equipment — and manage your reservations from one place.
            </p>
          </div>
          <p className="relative z-10 text-[11px] font-semibold tracking-wide text-radium/90">
            KL University · Smart Campus Booking
          </p>
        </motion.div>

        {/* Frosted Snow White Form Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="ss-glass-strong flex flex-col justify-center rounded-[32px] p-8 sm:p-10 lg:col-span-7"
        >
          <div className="mb-6 lg:hidden">
            <Link to="/"><Logo siteName={config.site_name} /></Link>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-cobalt-ink">Sign in to {config.site_name}</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Enter your university email and password to continue.
          </p>

          {sessionNotice && !serverError && (
            <div
              role="status"
              className={`mt-5 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold ${
                sessionNotice.tone === 'emerald'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : sessionNotice.tone === 'rose'
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
              }`}
            >
              {sessionNotice.tone === 'emerald' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <div>
                <p className="font-extrabold">{sessionNotice.title}</p>
                <p className="mt-0.5 opacity-90">{sessionNotice.text}</p>
              </div>
            </div>
          )}

          {serverError && (
            <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm font-semibold text-rose-700">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-5" noValidate>
            <div>
              <label htmlFor="email" className="ss-label">University Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-4 top-3 h-4 w-4 text-cobalt/60" />
                <input id="email" type="email" autoComplete="email" placeholder="you@university.edu" className="ss-input pl-11" {...register('email')} />
              </div>
              {errors.email && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.email.message}</p>}
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="password" className="text-[11px] font-bold uppercase tracking-[0.09em] text-cobalt-deep/70">Password</label>
                <Link to="/forgot-password" className="text-xs font-bold text-cobalt hover:underline">Forgot password?</Link>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-4 top-3 h-4 w-4 text-cobalt/60" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="ss-input pl-11 pr-11"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3.5 top-2.5 rounded-lg p-1 text-cobalt/60 hover:text-cobalt"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.password.message}</p>}
            </div>

            <button type="submit" disabled={isSubmitting} className="ss-btn-primary w-full py-3.5">
              {isSubmitting && <KLInlineCoin size={18} />}
              {isSubmitting ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="h-4 w-4 text-radium" />
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            New to {config.site_name}?{' '}
            <Link to="/register" className="font-extrabold text-cobalt hover:underline">Create an account</Link>
          </p>
        </motion.div>
      </div>
    </AmbientCanvas>
  );
}
