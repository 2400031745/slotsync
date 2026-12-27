import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  MailCheck,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { Logo } from '../../components/common/Logo';
import { ThemeToggle } from '../../components/common/ThemeToggle';
import { AmbientCanvas } from '../../components/common/AmbientCanvas';
import { PageSceneGraphic } from '../../components/common/PageSceneGraphics';
import { KLInlineCoin } from '../../components/common/KLCoinLoader';
import { getHomePathForRole, useAuth } from '../../context/AuthContext';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useToast } from '../../context/ToastContext';
import { slotSyncApi } from '../../services/endpoints';
import api, { extractErrorMessage } from '../../services/api';
import { getPasswordStrength } from '../../utils/formatters';

const schema = z
  .object({
    fullName: z.string().min(2, 'Full name must be at least 2 characters.').max(120),
    email: z.string().email('Enter a valid university email address.'),
    universityId: z.string().min(3, 'KL ID / Employee ID is required.').max(60),
    departmentId: z.string().optional(),
    accountType: z.enum(['STUDENT', 'FACULTY']),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/,
        'Use uppercase, lowercase, number, and special character.'),
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export function RegisterPage() {
  const { establishSession } = useAuth();
  const { config } = useSiteConfig();
  const navigate = useNavigate();
  const toast = useToast();

  const [departments, setDepartments] = useState([]);
  const [showPwd, setShowPwd] = useState(false);
  const [serverError, setServerError] = useState('');

  // Step 2: OTP Verification state
  const [otpStage, setOtpStage] = useState(null); // { email, smtpConfigured, deliveryMode, deliveryMessage }
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [expirySec, setExpirySec] = useState(0);
  const [cooldownSec, setCooldownSec] = useState(0);
  const inputsRef = useRef([]);

  const regOpen = config.registration_open !== 'false';

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { accountType: 'STUDENT' },
  });

  const passwordVal = watch('password') || '';
  const strength = getPasswordStrength(passwordVal);

  useEffect(() => {
    slotSyncApi.getDepartments()
      .then((res) => setDepartments(res.data?.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!otpStage) return;
    const t = setInterval(() => {
      setExpirySec((s) => (s > 0 ? s - 1 : 0));
      setCooldownSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [otpStage]);

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const payload = {
        ...values,
        departmentId: values.departmentId ? Number(values.departmentId) : null,
      };
      const res = await api.post('/auth/register', payload);
      const data = res.data?.data;
      setOtpStage(data);
      setDigits(['', '', '', '', '', '']);
      setExpirySec(data?.expiresInSeconds || 600);
      setCooldownSec(data?.resendCooldownSeconds || 60);
      setTimeout(() => inputsRef.current[0]?.focus(), 120);
      if (data?.deliveryMode === 'BREVO_HTTPS' || data?.deliveryMode === 'SMTP') {
        toast.success(`6-digit OTP sent to ${data.email}! Check your inbox and spam folder.`);
      } else {
        toast.warning(data?.deliveryMessage || 'Verification email could not be delivered right now.');
      }
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Registration failed. Please review your details.'));
    }
  };

  const handleDigitChange = (index, value) => {
    const clean = value.replace(/\D/g, '');
    if (clean.length > 1) {
      // Handle full paste
      const next = [...digits];
      clean.slice(0, 6).split('').forEach((ch, idx) => { next[idx] = ch; });
      setDigits(next);
      inputsRef.current[Math.min(5, clean.length - 1)]?.focus();
      return;
    }
    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    if (clean && index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const code = digits.join('');
    if (code.length !== 6) {
      setServerError('Please enter all 6 digits of your verification code.');
      return;
    }
    setServerError('');
    setVerifying(true);
    try {
      const res = await slotSyncApi.verifyRegistrationOtp({ email: otpStage.email, otp: code });
      const payload = res.data?.data;
      establishSession(payload);
      toast.success('Email verified! Welcome to SlotSync · KL University.');
      navigate(getHomePathForRole(payload.user.role), { replace: true });
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Invalid verification code.'));
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (cooldownSec > 0 || !otpStage) return;
    setResending(true);
    setServerError('');
    try {
      const res = await slotSyncApi.resendRegistrationOtp(otpStage.email);
      const data = res.data?.data;
      setOtpStage(data);
      setDigits(['', '', '', '', '', '']);
      setExpirySec(data?.expiresInSeconds || 600);
      setCooldownSec(data?.resendCooldownSeconds || 60);
      if (data?.deliveryMode === 'BREVO_HTTPS' || data?.deliveryMode === 'SMTP') {
        toast.info('Fresh 6-digit verification code sent. Check your inbox and spam folder.');
      } else {
        toast.warning(data?.deliveryMessage || 'Verification email could not be delivered right now.');
      }
    } catch (err) {
      setServerError(extractErrorMessage(err));
    } finally {
      setResending(false);
    }
  };

  const fmtTimer = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <AmbientCanvas className="px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between gap-2">
          <Link to="/"><Logo siteName={config.site_name} /></Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link to="/login" className="ss-btn-secondary px-4 py-2 text-xs">Sign In</Link>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {!otpStage ? (
            <motion.div
              key="step-form"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              className="ss-glass-strong rounded-[32px] p-7 sm:p-10"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="ss-glass-pill inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-extrabold text-cobalt">
                    <span className="ss-radium-dot h-2 w-2 rounded-full" />
                    KL University · Green Fields, Vaddeswaram
                  </span>
                  <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-cobalt-ink">Create your account</h1>
                </div>
                <PageSceneGraphic scene="auth-register" className="hidden h-[82px] w-[150px] sm:block" />
              </div>
              <p className="mt-1.5 text-sm text-slate-500">
                First-time accounts require a 6-digit email verification code (OTP) sent to your email address.
              </p>

              {!regOpen && (
                <div className="mt-5 flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
                  <ShieldAlert className="h-5 w-5 shrink-0" />
                  Public registration is temporarily paused by the site developer.
                </div>
              )}

              {serverError && (
                <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
                  {serverError}
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="mt-6 grid gap-5 sm:grid-cols-2" noValidate>
                <div className="sm:col-span-2">
                  <label htmlFor="fullName" className="ss-label">Full Name</label>
                  <input id="fullName" type="text" placeholder="e.g., Sai Teja Reddy" className="ss-input" {...register('fullName')} />
                  {errors.fullName && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.fullName.message}</p>}
                </div>

                <div>
                  <label htmlFor="email" className="ss-label">Email Address (OTP Sent Here)</label>
                  <input id="email" type="email" placeholder="you@kluniversity.in" className="ss-input" {...register('email')} />
                  {errors.email && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.email.message}</p>}
                </div>

                <div>
                  <label htmlFor="universityId" className="ss-label">KL ID / Employee ID</label>
                  <input id="universityId" type="text" placeholder="e.g., KL2025001" className="ss-input font-mono" {...register('universityId')} />
                  {errors.universityId && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.universityId.message}</p>}
                </div>

                <div>
                  <label htmlFor="departmentId" className="ss-label">KL School / Department</label>
                  <select id="departmentId" className="ss-input" {...register('departmentId')}>
                    <option value="">Select department...</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="accountType" className="ss-label">Account Type</label>
                  <select id="accountType" className="ss-input" {...register('accountType')}>
                    <option value="STUDENT">Student</option>
                    <option value="FACULTY">Faculty</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="password" className="ss-label">Password</label>
                  <div className="relative">
                    <input id="password" type={showPwd ? 'text' : 'password'} placeholder="Strong password" className="ss-input pr-10" {...register('password')} />
                    <button type="button" onClick={() => setShowPwd((v) => !v)} className="absolute right-3 top-2.5 text-cobalt/60 hover:text-cobalt" aria-label="Toggle password visibility">
                      {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {passwordVal && (
                    <div className="mt-2">
                      <div className="flex gap-1">
                        {[1, 2, 3, 4].map((lvl) => (
                          <div key={lvl} className={`h-1.5 flex-1 rounded-full ${strength.score >= lvl ? (strength.score >= 3 ? 'bg-radium' : 'bg-cobalt') : 'bg-cobalt-ice'}`} />
                        ))}
                      </div>
                      <p className="mt-1 text-[11px] font-bold text-slate-500">Strength: {strength.label}</p>
                    </div>
                  )}
                  {errors.password && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.password.message}</p>}
                </div>

                <div>
                  <label htmlFor="confirmPassword" className="ss-label">Confirm Password</label>
                  <input id="confirmPassword" type={showPwd ? 'text' : 'password'} placeholder="Re-enter password" className="ss-input" {...register('confirmPassword')} />
                  {errors.confirmPassword && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.confirmPassword.message}</p>}
                </div>

                <div className="sm:col-span-2 pt-2">
                  <button type="submit" disabled={isSubmitting || !regOpen} className="ss-btn-primary w-full py-3.5">
                    {isSubmitting && <KLInlineCoin size={18} />}
                    {isSubmitting ? 'Sending Verification OTP...' : 'Send 6-Digit Email OTP'}
                    <ArrowRight className="h-4 w-4 text-radium" />
                  </button>
                </div>
              </form>
            </motion.div>
          ) : (
            <motion.div
              key="step-otp"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="ss-glass-strong mx-auto max-w-lg rounded-[32px] p-8 text-center sm:p-10"
            >
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-cobalt to-cobalt-bright text-radium shadow-cobalt-glow">
                <MailCheck className="h-8 w-8" />
              </div>

              {(() => {
                const delivered = otpStage.deliveryMode === 'BREVO_HTTPS' || otpStage.deliveryMode === 'SMTP';
                return (
                  <>
                    <h1 className="text-2xl font-extrabold text-cobalt-ink">
                      {delivered ? 'Verify your email' : 'Verification email not sent'}
                    </h1>
                    <p className="mt-2 text-sm text-slate-600">
                      {delivered ? (
                        <>Enter the 6-digit code sent to <strong className="text-cobalt">{otpStage.email}</strong></>
                      ) : (
                        <>We could not email a code to <strong className="text-cobalt">{otpStage.email}</strong> yet.</>
                      )}
                    </p>

                    <div className={`mt-4 rounded-2xl border px-4 py-3 text-left text-xs font-medium ${
                      delivered
                        ? 'border-radium/60 bg-radium/15 text-cobalt-deep'
                        : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}>
                      {otpStage.deliveryMessage}
                    </div>
                  </>
                );
              })()}

              {serverError && (
                <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
                  {serverError}
                </div>
              )}

              <form onSubmit={handleVerifyOtp} className="mt-6 space-y-6">
                <div className="flex justify-center gap-2.5 sm:gap-3">
                  {digits.map((digit, i) => (
                    <input
                      key={i}
                      ref={(el) => { inputsRef.current[i] = el; }}
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={digit}
                      onChange={(e) => handleDigitChange(i, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(i, e)}
                      aria-label={`OTP digit ${i + 1}`}
                      className="h-14 w-11 rounded-2xl border-2 border-cobalt/20 bg-white/85 text-center font-mono text-2xl font-extrabold text-cobalt-ink shadow-sm focus:border-cobalt focus:outline-none focus:ring-4 focus:ring-radium/35 sm:w-12"
                    />
                  ))}
                </div>

                <div className="flex items-center justify-center gap-4 text-xs font-bold text-slate-500">
                  <span>Expires in <strong className="font-mono text-cobalt">{fmtTimer(expirySec)}</strong></span>
                  <span>•</span>
                  <button
                    type="button"
                    disabled={cooldownSec > 0 || resending}
                    onClick={handleResend}
                    className="inline-flex items-center gap-1 text-cobalt hover:underline disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
                    {cooldownSec > 0 ? `Resend in ${cooldownSec}s` : 'Resend OTP'}
                  </button>
                </div>

                <button type="submit" disabled={verifying || expirySec === 0} className="ss-btn-radium w-full py-3.5">
                  {verifying ? <KLInlineCoin size={18} /> : <CheckCircle2 className="h-4 w-4" />}
                  {verifying ? 'Verifying Code...' : 'Verify & Activate Account'}
                </button>
              </form>

              <button
                type="button"
                onClick={() => { setOtpStage(null); setServerError(''); }}
                className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-cobalt"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Edit registration details
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AmbientCanvas>
  );
}
