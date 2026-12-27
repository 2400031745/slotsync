import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, KeyRound, Mail } from 'lucide-react';
import { Logo } from '../../components/common/Logo';
import { ThemeToggle } from '../../components/common/ThemeToggle';
import { AmbientCanvas } from '../../components/common/AmbientCanvas';
import { PageSceneGraphic } from '../../components/common/PageSceneGraphics';
import { KLInlineCoin } from '../../components/common/KLCoinLoader';
import { slotSyncApi } from '../../services/endpoints';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const sendOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setBusy(true);
    try {
      const res = await slotSyncApi.forgotPassword(email.trim());
      setInfoMsg(res.data?.message || 'OTP dispatched if email exists.');
      setStep(2);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const resetPwd = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setBusy(true);
    try {
      await slotSyncApi.resetPasswordWithOtp({ email: email.trim(), otp: otp.trim(), newPassword });
      toast.success('Password updated! Sign in with your new password.');
      navigate('/login');
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AmbientCanvas className="relative flex items-center justify-center p-4">
      <div className="fixed right-4 top-4 z-40">
        <ThemeToggle showLabel />
      </div>
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Link to="/"><Logo /></Link>
        </div>
        <div className="ss-glass-strong rounded-[32px] p-8">
          <div className="mb-3 flex justify-center">
            <PageSceneGraphic scene="auth-forgot" className="h-[80px] w-[156px]" />
          </div>
          <h1 className="text-2xl font-extrabold text-cobalt-ink">
            {step === 1 ? 'Reset your password' : 'Enter Reset OTP'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {step === 1
              ? 'We will send a 6-digit verification code to your registered email address.'
              : infoMsg}
          </p>

          {errorMsg && (
            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
              {errorMsg}
            </div>
          )}

          {step === 1 ? (
            <form onSubmit={sendOtp} className="mt-6 space-y-4">
              <div>
                <label htmlFor="reset-email" className="ss-label">University Email</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-4 top-3 h-4 w-4 text-cobalt/60" />
                  <input id="reset-email" type="email" required placeholder="you@kluniversity.in" className="ss-input pl-11" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
              </div>
              <button type="submit" disabled={busy} className="ss-btn-primary w-full py-3">
                {busy && <KLInlineCoin size={18} />}
                {busy ? 'Sending OTP...' : 'Send 6-Digit Reset OTP'}
              </button>
            </form>
          ) : (
            <form onSubmit={resetPwd} className="mt-6 space-y-4">
              <div>
                <label htmlFor="reset-otp" className="ss-label">6-Digit OTP</label>
                <input id="reset-otp" type="text" maxLength={6} required placeholder="123456" className="ss-input text-center font-mono text-lg tracking-[0.25em]" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
              </div>
              <div>
                <label htmlFor="reset-new-pwd" className="ss-label">New Strong Password</label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-4 top-3 h-4 w-4 text-cobalt/60" />
                  <input id="reset-new-pwd" type="password" required placeholder="Upper, lower, digit, symbol" className="ss-input pl-11" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                </div>
              </div>
              <button type="submit" disabled={busy} className="ss-btn-radium w-full py-3">
                {busy ? <KLInlineCoin size={18} /> : <CheckCircle2 className="h-4 w-4" />}
                {busy ? 'Updating...' : 'Confirm Password Reset'}
              </button>
            </form>
          )}

          <div className="mt-6 text-center">
            <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-bold text-cobalt hover:underline">
              <ArrowLeft className="h-4 w-4" /> Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </AmbientCanvas>
  );
}
