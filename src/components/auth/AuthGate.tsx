import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import firebaseConfig from '../../../firebase-applet-config.json';
import courtyardHeroImg from '../../assets/images/luxury_society_courtyard_1795778096513.jpg';
import appIconImg from '../../assets/images/housingpilot_app_icon_1795776232958.jpg';
import type { InviteLinkContext, PortalMode } from '../../context/SocietyContext';
import { apiRequest } from '../../lib/apiClient';
import { resolveAuthGateStep, shouldAutoDispatchSmsOtp } from '../../lib/authGateFlow';
import {
  auth,
  createUserWithEmailAndPassword,
  linkWithPhoneNumber,
  RecaptchaVerifier,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signOut,
  updateProfile,
  type ConfirmationResult,
} from '../../lib/firebase';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { INPUT_CLS, PrimaryButton, SecondaryButton } from '../ui/Primitives';
import type { User } from 'firebase/auth';

interface AuthGateProps {
  firebaseUser: User | null;
  authLoading: boolean;
  bootstrapCompleted: boolean;
  bootstrapChecking: boolean;
  requiresBootstrapSecret: boolean;
  isSuperAdmin: boolean;
  portalMode: PortalMode;
  inviteLinkContext: InviteLinkContext | null;
  otpVerified: boolean;
  registeredPhone: string;
  onCompleteOtp: (token: string) => void;
  onClaimBootstrap: (secret?: string) => Promise<{ ok: boolean; error?: string }>;
}

function normalizePhoneInput(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '';
  const digits = cleaned.replace(/[^0-9]/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return `+${digits}`;
  return cleaned;
}

export function AuthGate({
  firebaseUser,
  authLoading,
  bootstrapCompleted,
  bootstrapChecking,
  requiresBootstrapSecret,
  isSuperAdmin,
  portalMode,
  inviteLinkContext,
  otpVerified,
  registeredPhone,
  onCompleteOtp,
  onClaimBootstrap,
}: AuthGateProps) {
  const [currentPortal, setCurrentPortal] = useState<PortalMode>(portalMode);
  const [superTab, setSuperTab] = useState<'signin' | 'register' | 'reset'>('signin');
  const [societyTab, setSocietyTab] = useState<'signin' | 'activate' | 'reset'>(
    inviteLinkContext?.inviteId ? 'activate' : 'signin'
  );

  // Step 1 form state
  const [name, setName] = useState('');
  const [username, setUsername] = useState(inviteLinkContext?.username || '');
  const [identifier, setIdentifier] = useState(
    inviteLinkContext?.username || inviteLinkContext?.email || ''
  );
  const [email, setEmail] = useState(inviteLinkContext?.email || '');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState(registeredPhone || '+91');
  const [bootstrapSecret, setBootstrapSecret] = useState('');

  // Step 2 Mandatory SMS OTP Gate state (Society Admin & Society Users only)
  const [otpChannelMode, setOtpChannelMode] = useState<'server' | 'firebase-phone'>('server');
  const [otpPhone, setOtpPhone] = useState(registeredPhone || '+91');
  const [serverChallengeId, setServerChallengeId] = useState<string | null>(null);
  const [serverOtpDestination, setServerOtpDestination] = useState<string | null>(null);
  const [serverGatewayUnconfigured, setServerGatewayUnconfigured] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpConfirmation, setOtpConfirmation] = useState<ConfirmationResult | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const autoOtpRequestedUidRef = useRef<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showFirebaseProviderLink, setShowFirebaseProviderLink] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const firebaseProvidersUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

  useEffect(() => {
    setCurrentPortal(portalMode);
  }, [portalMode]);

  useEffect(() => {
    if (registeredPhone && (!otpPhone || otpPhone === '+91')) {
      setOtpPhone(registeredPhone);
    }
    if (registeredPhone && (!phone || phone === '+91')) {
      setPhone(registeredPhone);
    }
  }, [registeredPhone, otpPhone, phone]);

  const authStep = resolveAuthGateStep({
    hasUser: Boolean(firebaseUser),
    email: firebaseUser?.email,
    emailVerified: Boolean(firebaseUser?.emailVerified),
    authLoading,
    bootstrapChecking,
    bootstrapCompleted,
    isSuperAdmin,
    otpVerified,
  });

  const canAutoDispatchOtp = shouldAutoDispatchSmsOtp({
    hasUser: Boolean(firebaseUser),
    email: firebaseUser?.email,
    emailVerified: Boolean(firebaseUser?.emailVerified),
    authLoading,
    bootstrapChecking,
    bootstrapCompleted,
    isSuperAdmin,
    otpVerified,
  });

  useEffect(() => {
    if (!firebaseUser) {
      autoOtpRequestedUidRef.current = null;
      setServerChallengeId(null);
      setServerOtpDestination(null);
      setServerGatewayUnconfigured(false);
      setOtpCode('');
      setOtpConfirmation(null);
      return;
    }
    if (autoOtpRequestedUidRef.current && autoOtpRequestedUidRef.current !== firebaseUser.uid) {
      autoOtpRequestedUidRef.current = null;
      setServerChallengeId(null);
      setServerOtpDestination(null);
      setServerGatewayUnconfigured(false);
      setOtpCode('');
      setOtpConfirmation(null);
    }
    if (!canAutoDispatchOtp) {
      return;
    }
    const normalizedRegPhone = normalizePhoneInput(registeredPhone);
    if (!normalizedRegPhone || normalizedRegPhone.length < 10) return;
    if (autoOtpRequestedUidRef.current === firebaseUser.uid) return;
    autoOtpRequestedUidRef.current = firebaseUser.uid;
    setOtpPhone(normalizedRegPhone);

    // Automatically dispatch SMS OTP to the registered mobile number right after Username + Password login
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    setServerGatewayUnconfigured(false);
    apiRequest<{
      ok: boolean;
      challengeId?: string;
      maskedDestination?: string;
      channels?: Array<'sms' | 'email'>;
    }>('/api/auth/otp/request', {
      method: 'POST',
      body: {
        phone: normalizedRegPhone,
        societyId: inviteLinkContext?.societyId,
        channel: 'sms',
      },
    })
      .then((res) => {
        if (res.challengeId) {
          setServerChallengeId(res.challengeId);
          setServerOtpDestination(res.maskedDestination || normalizedRegPhone);
          setInfoMsg(
            `6-digit SMS OTP sent automatically to your registered mobile number (${res.maskedDestination || normalizedRegPhone}). Valid for 5 minutes.`
          );
        }
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : 'Unable to send SMS OTP.';
        if (msg.includes('not configured')) {
          setServerGatewayUnconfigured(true);
        }
        setErrorMsg(msg);
      })
      .finally(() => {
        setBusy(false);
      });
  }, [
    firebaseUser,
    canAutoDispatchOtp,
    registeredPhone,
    inviteLinkContext?.societyId,
  ]);

  useEffect(() => {
    return () => {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // Ignore cleanup errors
        }
        recaptchaRef.current = null;
      }
    };
  }, []);

  const switchPortalView = (target: PortalMode) => {
    setCurrentPortal(target);
    setErrorMsg(null);
    setInfoMsg(null);
    if (typeof window !== 'undefined') {
      const targetPath = target === 'society-admin' ? '/' : '/superadmin';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    }
  };

  if (authStep === 'loading') {
    return (
      <div className="min-h-screen bg-[#091628] flex items-center justify-center p-6">
        <div className="bg-white/5 border border-white/10 rounded-2xl px-8 py-6 text-center space-y-3 max-w-sm w-full">
          <img
            src={appIconImg}
            alt="HousingPilot"
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-xl mx-auto object-cover border border-white/15 animate-pulse"
          />
          <div className="text-white font-display font-bold text-base">HousingPilot</div>
          <p className="text-xs text-slate-300">
            Verifying Firebase Authentication &amp; Cloud Firestore session...
          </p>
        </div>
      </div>
    );
  }

  // Case 1: Signed in, email NOT verified yet (Society Admin / User registration — Super Admin logs in directly)
  if (firebaseUser && authStep === 'verify-email') {
    return (
      <div className="min-h-screen bg-[#F8F7F4] dark:bg-[#060D1A] flex items-center justify-center p-6">
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-7 shadow-sm space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 flex items-center justify-center">
              <Mail className="w-5 h-5 text-amber-700 dark:text-amber-400" />
            </div>
            <div>
              <h1 className="text-base font-bold text-[#091628] dark:text-white">
                Verify Your Email Address
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                {firebaseUser.email}
              </p>
            </div>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            HousingPilot requires verified email identities before Step 2 OTP verification and Firestore access. Open the verification link sent to your inbox, then click <strong>I Verified My Email</strong> below.
          </p>
          {errorMsg && (
            <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div className="text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-lg p-3">
              {infoMsg}
            </div>
          )}
          <div className="flex flex-wrap gap-2.5">
            <PrimaryButton
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setErrorMsg(null);
                try {
                  await firebaseUser.reload();
                  window.location.reload();
                } catch (err) {
                  setErrorMsg(
                    err instanceof Error ? err.message : 'Unable to reload account status.'
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              I Verified My Email
            </PrimaryButton>
            <SecondaryButton
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setErrorMsg(null);
                try {
                  await sendEmailVerification(firebaseUser);
                  setInfoMsg('Verification email resent. Please check your inbox and spam folder.');
                } catch (err) {
                  setErrorMsg(
                    err instanceof Error ? err.message : 'Failed to resend verification email.'
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              Resend Verification Email
            </SecondaryButton>
            <SecondaryButton onClick={() => signOut(auth)}>
              <LogOut className="w-4 h-4" /> Sign Out
            </SecondaryButton>
          </div>
        </div>
      </div>
    );
  }

  // Case 2: One-Time Platform Super Admin Bootstrap fallback (only for owner email if auto-bootstrap requires secret)
  if (firebaseUser && authStep === 'bootstrap') {
    return (
      <div className="min-h-screen bg-[#091628] flex items-center justify-center p-6">
        <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-7 shadow-xl space-y-5 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-display font-bold text-[#091628] dark:text-white">
                  One-Time Platform Super Admin Bootstrap
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Signed in as{' '}
                  <span className="font-mono text-slate-700 dark:text-slate-200">
                    {firebaseUser.email}
                  </span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-2 text-xs text-slate-700 dark:text-slate-300">
            <p className="font-semibold text-[#091628] dark:text-white">
              Blank Operational Database Ready
            </p>
            <p>
              No societies, flats, users, or transactions have been seeded. Complete this one-time owner bootstrap to register your account as{' '}
              <span className="font-mono font-semibold">PLATFORM_SUPER_ADMIN</span> in Cloud Firestore and permanently lock the bootstrap endpoint.
            </p>
          </div>

          {requiresBootstrapSecret && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Server Bootstrap Secret (BOOTSTRAP_SECRET)
              </label>
              <input
                type="password"
                className={INPUT_CLS}
                value={bootstrapSecret}
                onChange={(e) => setBootstrapSecret(e.target.value)}
                placeholder="Enter server-configured BOOTSTRAP_SECRET"
              />
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <PrimaryButton
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setErrorMsg(null);
                const res = await onClaimBootstrap(bootstrapSecret || undefined);
                if (!res.ok) {
                  setErrorMsg(res.error || 'Bootstrap claim failed.');
                }
                setBusy(false);
              }}
            >
              <KeyRound className="w-4 h-4" />
              {busy ? 'Activating Super Admin...' : 'Activate Platform Super Admin & Lock Bootstrap'}
            </PrimaryButton>
          </div>
        </div>
      </div>
    );
  }

  // Case 2.5: Signed in as Society Admin / Society User -> MANDATORY STEP 2 SMS OTP VERIFICATION GATE
  if (firebaseUser && authStep === 'otp-verification') {
    const hasLockedRegisteredPhone = Boolean(normalizePhoneInput(registeredPhone));

    const handleRequestServerOtp = async (e: React.FormEvent) => {
      e.preventDefault();
      setBusy(true);
      setErrorMsg(null);
      setInfoMsg(null);
      setServerGatewayUnconfigured(false);
      try {
        const normalized = normalizePhoneInput(hasLockedRegisteredPhone ? registeredPhone : otpPhone);
        const res = await apiRequest<{
          ok: boolean;
          challengeId?: string;
          maskedDestination?: string;
          channels?: Array<'sms' | 'email'>;
        }>('/api/auth/otp/request', {
          method: 'POST',
          body: {
            phone: normalized,
            societyId: inviteLinkContext?.societyId,
            channel: 'sms',
          },
        });
        if (res.challengeId) {
          setServerChallengeId(res.challengeId);
          setServerOtpDestination(res.maskedDestination || normalized);
          setInfoMsg(
            `6-digit SMS OTP sent to your registered mobile number (${res.maskedDestination || normalized}). Valid for 5 minutes.`
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to send SMS OTP.';
        if (msg.includes('not configured')) {
          setServerGatewayUnconfigured(true);
        }
        setErrorMsg(msg);
      } finally {
        setBusy(false);
      }
    };

    const handleVerifyServerOtp = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!serverChallengeId) return;
      setBusy(true);
      setErrorMsg(null);
      try {
        const res = await apiRequest<{ ok: boolean; otpSessionToken: string }>(
          '/api/auth/otp/verify',
          {
            method: 'POST',
            body: {
              challengeId: serverChallengeId,
              code: otpCode.trim(),
            },
          }
        );
        if (res.ok && res.otpSessionToken) {
          onCompleteOtp(res.otpSessionToken);
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Invalid OTP code.');
      } finally {
        setBusy(false);
      }
    };

    const handleSendFirebaseStep2Otp = async (e: React.FormEvent) => {
      e.preventDefault();
      const normalized = normalizePhoneInput(hasLockedRegisteredPhone ? registeredPhone : otpPhone);
      if (!normalized || !normalized.startsWith('+')) {
        setErrorMsg('Enter a valid mobile number in E.164 format (e.g., +919876543210).');
        return;
      }
      setBusy(true);
      setErrorMsg(null);
      setInfoMsg(null);
      try {
        if (recaptchaRef.current) {
          try {
            recaptchaRef.current.clear();
          } catch {
            // ignore
          }
        }
        const verifier = new RecaptchaVerifier(auth, 'otp-step2-recaptcha', { size: 'invisible' });
        recaptchaRef.current = verifier;
        let confirmation: ConfirmationResult;
        try {
          confirmation = await linkWithPhoneNumber(firebaseUser, normalized, verifier);
        } catch (linkErr) {
          const linkMsg = linkErr instanceof Error ? linkErr.message : '';
          if (linkMsg.includes('provider-already-linked') || linkMsg.includes('credential-already-in-use')) {
            confirmation = await signInWithPhoneNumber(auth, normalized, verifier);
          } else {
            throw linkErr;
          }
        }
        setOtpConfirmation(confirmation);
        setInfoMsg(`Firebase SMS OTP dispatched to ${normalized}. Enter the 6-digit code below.`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Firebase Phone OTP failed.';
        if (msg.includes('operation-not-allowed') || msg.includes('billing')) {
          setErrorMsg(
            'Firebase Phone Auth is not enabled yet. In Firebase Console → Authentication → Sign-in method, enable Phone (or configure MSG91_AUTH_KEY in server Secrets for SMS OTP).'
          );
        } else {
          setErrorMsg(msg);
        }
      } finally {
        setBusy(false);
      }
    };

    const handleVerifyFirebaseStep2Otp = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!otpConfirmation) return;
      setBusy(true);
      setErrorMsg(null);
      try {
        await otpConfirmation.confirm(otpCode.trim());
        onCompleteOtp('firebase-phone-verified');
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Incorrect 6-digit SMS OTP.');
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="min-h-screen bg-[#091628] flex items-center justify-center p-6">
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-7 shadow-xl space-y-5">
          <div className="flex items-start justify-between gap-3 border-b border-stone-100 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                  Society Admin Portal · Step 2 of 2
                </p>
                <h1 className="font-display text-lg font-bold text-[#091628] dark:text-white">
                  Mandatory OTP Verification
                </h1>
              </div>
            </div>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>

          <div className="bg-[#F8F7F4] dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 rounded-xl p-3.5 text-xs space-y-1">
            <div className="text-slate-500 dark:text-slate-400">Step 1 Password Authenticated:</div>
            <div className="font-mono font-semibold text-[#091628] dark:text-white truncate">
              {firebaseUser.email || firebaseUser.phoneNumber}
            </div>
            <div className="text-slate-600 dark:text-slate-300 pt-1">
              Enter the 6-digit SMS OTP sent to your registered mobile number to unlock your isolated Society Dashboard.
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1 bg-stone-100 dark:bg-slate-800 p-1 rounded-lg text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setOtpChannelMode('server');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`py-1.5 rounded-md transition-colors cursor-pointer ${
                otpChannelMode === 'server'
                  ? 'bg-white dark:bg-slate-900 text-[#091628] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              SMS OTP (MSG91)
            </button>
            <button
              type="button"
              onClick={() => {
                setOtpChannelMode('firebase-phone');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`py-1.5 rounded-md transition-colors cursor-pointer ${
                otpChannelMode === 'firebase-phone'
                  ? 'bg-white dark:bg-slate-900 text-[#091628] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Firebase Phone SMS
            </button>
          </div>

          {errorMsg && (
            <div className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 rounded-lg p-3 leading-relaxed space-y-2">
              <p>{errorMsg}</p>
              {serverGatewayUnconfigured && (
                <button
                  type="button"
                  onClick={() => {
                    setOtpChannelMode('firebase-phone');
                    setErrorMsg(null);
                  }}
                  className="font-semibold text-teal-700 dark:text-teal-400 underline cursor-pointer"
                >
                  Switch to Firebase Phone SMS OTP →
                </button>
              )}
            </div>
          )}

          {infoMsg && (
            <div className="text-xs text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-900 rounded-lg p-3 leading-relaxed">
              {infoMsg}
            </div>
          )}

          {otpChannelMode === 'server' ? (
            !serverChallengeId ? (
              <form onSubmit={handleRequestServerOtp} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Registered Mobile Number (SMS OTP)
                  </label>
                  <input
                    className={INPUT_CLS}
                    value={hasLockedRegisteredPhone ? normalizePhoneInput(registeredPhone) : otpPhone}
                    onChange={(e) => setOtpPhone(e.target.value)}
                    readOnly={hasLockedRegisteredPhone}
                    placeholder="+919876543210"
                    required
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {hasLockedRegisteredPhone
                      ? 'OTP will be sent via SMS strictly to your registered mobile number.'
                      : 'Enter your registered mobile number (with country code) to receive the 6-digit SMS OTP.'}
                  </p>
                </div>
                <PrimaryButton type="submit" disabled={busy} className="w-full justify-center">
                  <Smartphone className="w-4 h-4" />
                  {busy ? 'Sending 6-Digit SMS OTP...' : 'Send 6-Digit SMS OTP'}
                </PrimaryButton>
              </form>
            ) : (
              <form onSubmit={handleVerifyServerOtp} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Enter 6-Digit SMS OTP sent to {serverOtpDestination}
                  </label>
                  <input
                    className={`${INPUT_CLS} font-mono tracking-widest text-center text-base`}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    inputMode="numeric"
                    maxLength={6}
                    required
                  />
                </div>
                <PrimaryButton type="submit" disabled={busy || otpCode.length < 6} className="w-full justify-center">
                  <ShieldCheck className="w-4 h-4" />
                  {busy ? 'Verifying SMS OTP...' : 'Verify SMS OTP & Open Society Dashboard'}
                </PrimaryButton>
                <button
                  type="button"
                  onClick={() => {
                    setServerChallengeId(null);
                    setOtpCode('');
                    setErrorMsg(null);
                  }}
                  className="w-full text-xs font-semibold text-slate-500 hover:text-[#091628] dark:hover:text-white cursor-pointer"
                >
                  Resend SMS OTP
                </button>
              </form>
            )
          ) : (
            <div className="space-y-3.5">
              <div id="otp-step2-recaptcha" />
              {!otpConfirmation ? (
                <form onSubmit={handleSendFirebaseStep2Otp} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Registered Mobile Number (E.164)
                    </label>
                    <input
                      className={INPUT_CLS}
                      value={hasLockedRegisteredPhone ? normalizePhoneInput(registeredPhone) : otpPhone}
                      onChange={(e) => setOtpPhone(e.target.value)}
                      readOnly={hasLockedRegisteredPhone}
                      placeholder="+919876543210"
                      required
                    />
                  </div>
                  <PrimaryButton type="submit" disabled={busy} className="w-full justify-center">
                    <Phone className="w-4 h-4" />
                    {busy ? 'Sending Firebase SMS OTP...' : 'Send Firebase SMS OTP'}
                  </PrimaryButton>
                </form>
              ) : (
                <form onSubmit={handleVerifyFirebaseStep2Otp} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      6-Digit SMS Verification Code
                    </label>
                    <input
                      className={`${INPUT_CLS} font-mono tracking-widest text-center text-base`}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      inputMode="numeric"
                      maxLength={6}
                      required
                    />
                  </div>
                  <PrimaryButton type="submit" disabled={busy || otpCode.length < 6} className="w-full justify-center">
                    <ShieldCheck className="w-4 h-4" />
                    {busy ? 'Verifying SMS OTP...' : 'Verify OTP & Enter Society Admin Panel'}
                  </PrimaryButton>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Case 3: Not signed in -> Portal-Aware Authentication (Username/Password ONLY — Zero Google Sign-In)
  const handleSocietySignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawId = identifier.trim();
    if (!rawId || !password) return;
    setBusy(true);
    setErrorMsg(null);
    setShowFirebaseProviderLink(false);
    setInfoMsg(null);
    try {
      let loginEmail = rawId.toLowerCase();
      if (!loginEmail.includes('@')) {
        const resolved = await apiRequest<{ ok: boolean; email: string }>(
          '/api/auth/resolve-identifier',
          {
            method: 'POST',
            body: { identifier: rawId },
          }
        );
        loginEmail = resolved.email;
      }
      await signInWithEmailAndPassword(auth, loginEmail, password);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (msg.includes('operation-not-allowed')) {
        setShowFirebaseProviderLink(true);
        setErrorMsg(
          `Email/Password sign-in is currently turned OFF in your Firebase project (${firebaseConfig.projectId}). Enable "Email/Password" in Firebase Console → Authentication → Sign-in method, click Save, and try again.`
        );
      } else if (msg.includes('invalid-credential') || msg.includes('user-not-found') || msg.includes('wrong-password')) {
        setErrorMsg(
          'Invalid email/password, or this account has not been created yet. If this is your first time signing in, switch to the "First-Time Setup" tab to create your credentials.'
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSocietyActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    const cleanPhone = normalizePhoneInput(phone);
    if (!cleanEmail || !password) return;
    setBusy(true);
    setErrorMsg(null);
    setShowFirebaseProviderLink(false);
    setInfoMsg(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim() });
      }
      try {
        await apiRequest('/api/auth/register-username', {
          method: 'POST',
          body: {
            username: cleanUsername || cleanEmail.split('@')[0],
            phone: cleanPhone,
            societyId: inviteLinkContext?.societyId || '',
            role: 'Society Admin',
          },
        });
      } catch {
        // Non-blocking: Firestore profile will also record username/phone upon invite acceptance
      }
      await sendEmailVerification(cred.user);
      setInfoMsg(
        'Account created! Open the verification link sent to your email, then sign in.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Account activation failed.';
      if (msg.includes('email-already-in-use')) {
        setSocietyTab('signin');
        setIdentifier(cleanUsername || cleanEmail);
        setInfoMsg(
          'An account for this email already exists. Enter your password on the Sign In tab.'
        );
      } else if (msg.includes('operation-not-allowed')) {
        setShowFirebaseProviderLink(true);
        setErrorMsg(
          `Email/Password sign-in is currently turned OFF in your Firebase project (${firebaseConfig.projectId}). Enable "Email/Password" in Firebase Console → Authentication → Sign-in method, click Save, and try again.`
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSuperSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawId = email.trim();
    if (!rawId || !password) return;
    setBusy(true);
    setErrorMsg(null);
    setShowFirebaseProviderLink(false);
    setInfoMsg(null);
    try {
      let loginEmail = rawId.toLowerCase();
      if (!loginEmail.includes('@')) {
        const resolved = await apiRequest<{ ok: boolean; email: string }>(
          '/api/auth/resolve-identifier',
          {
            method: 'POST',
            body: { identifier: rawId },
          }
        );
        loginEmail = resolved.email;
      }
      await signInWithEmailAndPassword(auth, loginEmail, password);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Super Admin sign-in failed.';
      if (msg.includes('operation-not-allowed')) {
        setShowFirebaseProviderLink(true);
        setErrorMsg(
          `Email/Password sign-in is currently turned OFF in your Firebase project (${firebaseConfig.projectId}). Enable "Email/Password" in Firebase Console → Authentication → Sign-in method, click Save, and try again.`
        );
      } else if (msg.includes('invalid-credential') || msg.includes('user-not-found') || msg.includes('wrong-password')) {
        setErrorMsg(
          'Invalid email/password, or this Super Admin account has not been registered yet. If this is your first login, open the "First-Time Setup" tab to create it.'
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSuperRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setShowFirebaseProviderLink(false);
    setInfoMsg(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim() });
      }
      await sendEmailVerification(cred.user);
      setInfoMsg('Super Admin account created. Open the verification email sent to your address, then sign in.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Account registration failed.';
      if (msg.includes('operation-not-allowed')) {
        setShowFirebaseProviderLink(true);
        setErrorMsg(
          `Email/Password sign-in is currently turned OFF in your Firebase project (${firebaseConfig.projectId}). Enable "Email/Password" in Firebase Console → Authentication → Sign-in method, click Save, and try again.`
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setErrorMsg('Enter your registered email address first.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfoMsg('Password reset instructions sent if an account exists for that email.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Password reset request failed.');
    } finally {
      setBusy(false);
    }
  };

  const isSocietyPortal = currentPortal === 'society-admin';

  return (
    <div className="min-h-screen bg-[#091628] flex flex-col lg:flex-row">
      {/* Left Brand & Architectural Showcase Column */}
      <div className="relative lg:w-6/12 p-7 sm:p-10 lg:p-12 flex flex-col justify-between text-white border-b lg:border-b-0 lg:border-r border-white/10 overflow-hidden">
        <img
          src={courtyardHeroImg}
          alt="Luxury gated residential community courtyard at golden hour"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#091628]/92 via-[#0D213A]/78 to-[#07111F]/94" />

        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={appIconImg}
              alt="HousingPilot icon"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-xl object-cover border border-white/20 shadow-md"
            />
            <div>
              <div className="font-display text-xl font-bold tracking-tight">HousingPilot</div>
              <div className="text-xs text-[#E2A93B]">
                {isSocietyPortal ? 'Dedicated Society Admin Portal' : 'Platform Super Admin Console'}
              </div>
            </div>
          </div>
          <PWAInstallButton variant="compact" />
        </div>

        <div className="relative z-10 my-10 space-y-5">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#E2A93B]">
            {isSocietyPortal
              ? 'Isolated Society Workspace · 2-Step Password + OTP Login'
              : '50% Lower Than MyGate.com · 100% Isolated Per Society'}
          </p>
          <h1 className="font-display text-3xl lg:text-4xl font-bold leading-tight max-w-xl">
            {isSocietyPortal
              ? 'Self-Managed Society Administration, Security & Accounting'
              : 'Architectural-Grade Community Security, Accounting & Resident App'}
          </h1>
          <p className="text-sm text-slate-200/90 leading-relaxed max-w-lg">
            {isSocietyPortal
              ? 'Manage your own society independently — invite co-admins, committee members, security guards, and residents, collect maintenance dues, and track every gate entry in complete privacy.'
              : 'Onboard independent residential societies, assign each society its own Admin credentials & portal link, and run 50%-off size-based subscriptions with zero cross-society visibility.'}
          </p>
          <div className="space-y-2.5 pt-2 text-xs text-slate-200">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
              <span>
                Strict Cloud Firestore multi-tenant isolation — zero visibility between societies
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#E2A93B] shrink-0" />
              <span>
                {isSocietyPortal
                  ? 'Society Admins can add co-admins & residents for their society only'
                  : 'Size-based Monthly & Yearly plans priced at exactly half of MyGate.com India rates'}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
              <span>
                Mandatory Username/Email + Password + 6-Digit OTP security for Society Admin sign-in
              </span>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-300/90 pt-4 border-t border-white/10">
          <span className="inline-flex items-center gap-2">
            <Building2 className="w-4 h-4 text-teal-400 shrink-0" />
            <span>
              {isSocietyPortal ? 'Admin & User Portal (housingpilot.ai.studio/)' : 'Super Admin Panel (/superadmin)'}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#E2A93B] font-medium">
            <Smartphone className="w-3.5 h-3.5" />
            iOS &amp; Android Ready
          </span>
        </div>
      </div>

      {/* Right Authentication Card */}
      <div className="flex-1 bg-[#F8F7F4] dark:bg-[#070D19] flex items-center justify-center p-6 lg:p-12">
        <div className="bg-white dark:bg-slate-900 border border-stone-200/90 dark:border-slate-800 rounded-2xl max-w-md w-full p-7 shadow-sm space-y-5">
          {isSocietyPortal ? (
            <>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                  {inviteLinkContext ? 'Society Invitation · Step 1 of 2' : 'Smart Credential Sign In'}
                </p>
                <h2 className="font-display text-xl font-bold text-[#091628] dark:text-white mt-0.5">
                  {inviteLinkContext ? 'Society Admin & Member Sign In' : 'Sign In to HousingPilot'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Your role (Super Admin, Society Admin, or Society User) is recognized automatically from your credentials. Super Admins sign in directly; Society Admins &amp; Users complete a 6-digit SMS OTP check.
                </p>
              </div>

              {inviteLinkContext && (
                <div className="bg-teal-50/90 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 rounded-xl p-3.5 text-xs text-teal-950 dark:text-teal-200 space-y-1">
                  <div className="font-semibold flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                    Society Admin Invitation Link Detected
                  </div>
                  <p className="text-[11px] leading-relaxed">
                    {inviteLinkContext.email && (
                      <>
                        Invited Email: <span className="font-mono font-semibold">{inviteLinkContext.email}</span>
                      </>
                    )}
                    {inviteLinkContext.username && (
                      <>
                        {' · '}Username: <span className="font-mono font-semibold">@{inviteLinkContext.username}</span>
                      </>
                    )}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-3 gap-1 bg-stone-100 dark:bg-slate-800 p-1 rounded-lg text-xs font-semibold">
                {(
                  [
                    { id: 'signin', label: 'Sign In' },
                    { id: 'activate', label: 'First-Time Setup' },
                    { id: 'reset', label: 'Reset' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSocietyTab(t.id);
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className={`py-1.5 rounded-md transition-colors cursor-pointer ${
                      societyTab === t.id
                        ? 'bg-white dark:bg-slate-900 text-[#091628] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-[#091628] dark:hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {errorMsg && (
                <div className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 rounded-lg p-3 leading-relaxed space-y-2">
                  <p>{errorMsg}</p>
                  {showFirebaseProviderLink && (
                    <a
                      href={firebaseProvidersUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-semibold text-teal-800 dark:text-teal-300 underline"
                    >
                      Open Firebase Console → Sign-in method
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}
              {infoMsg && (
                <div className="text-xs text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-900 rounded-lg p-3 leading-relaxed">
                  {infoMsg}
                </div>
              )}

              {societyTab === 'signin' && (
                <form onSubmit={handleSocietySignIn} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Username or Registered Email
                    </label>
                    <input
                      className={INPUT_CLS}
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="username or name@society.in"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      minLength={8}
                      className={INPUT_CLS}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                  <PrimaryButton type="submit" disabled={busy} className="w-full justify-center">
                    {busy ? 'Recognizing Account Role...' : 'Sign In with Credentials'}
                    <ArrowRight className="w-4 h-4" />
                  </PrimaryButton>
                </form>
              )}

              {societyTab === 'activate' && (
                <form onSubmit={handleSocietyActivate} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Full Name
                    </label>
                    <input
                      className={INPUT_CLS}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Rajesh Sharma"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Username
                      </label>
                      <input
                        className={INPUT_CLS}
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="admin_society"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Mobile (for OTP)
                      </label>
                      <input
                        className={INPUT_CLS}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+919876543210"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Invited Email Address
                    </label>
                    <input
                      type="email"
                      className={INPUT_CLS}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@society.in"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Create Password (min. 8 characters)
                    </label>
                    <input
                      type="password"
                      minLength={8}
                      className={INPUT_CLS}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                  <PrimaryButton type="submit" disabled={busy} className="w-full justify-center">
                    {busy ? 'Creating Admin Credentials...' : 'Activate Credentials & Continue to OTP'}
                  </PrimaryButton>
                </form>
              )}

              {societyTab === 'reset' && (
                <form onSubmit={handlePasswordReset} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Registered Email Address
                    </label>
                    <input
                      type="email"
                      className={INPUT_CLS}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                  <PrimaryButton type="submit" disabled={busy} className="w-full justify-center">
                    {busy ? 'Sending...' : 'Send Password Reset Email'}
                  </PrimaryButton>
                </form>
              )}

              <div className="pt-3 border-t border-stone-200 dark:border-slate-800 space-y-2 text-center">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Username/Email + Password followed by SMS OTP to your registered mobile number is required. Google sign-in is disabled.
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Society Admin &amp; User accounts never have access to the Platform Super Admin Panel or other societies.
                </p>
              </div>
            </>
          ) : (
            <>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B47916] dark:text-[#E2A93B]">
                  Platform Owner Access · Username &amp; Password Only
                </p>
                <h2 className="font-display text-xl font-bold text-[#091628] dark:text-white mt-0.5">
                  Super Admin Panel Sign In
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Sign in with your Super Admin username/email and password to onboard societies and manage platform settings.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg text-xs font-semibold">
                {(
                  [
                    { id: 'signin', label: 'Sign In' },
                    { id: 'register', label: 'First-Time Setup' },
                    { id: 'reset', label: 'Reset' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSuperTab(t.id);
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className={`py-1.5 rounded-md transition-colors cursor-pointer ${
                      superTab === t.id
                        ? 'bg-white dark:bg-slate-900 text-[#091628] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-[#091628] dark:hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {errorMsg && (
                <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3 leading-relaxed space-y-2">
                  <p>{errorMsg}</p>
                  {showFirebaseProviderLink && (
                    <a
                      href={firebaseProvidersUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-semibold text-teal-800 underline"
                    >
                      Open Firebase Console → Sign-in method
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}
              {infoMsg && (
                <div className="text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-lg p-3 leading-relaxed">
                  {infoMsg}
                </div>
              )}

              {superTab === 'signin' && (
                <form onSubmit={handleSuperSignIn} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Super Admin Username / Email
                    </label>
                    <input
                      type="text"
                      className={INPUT_CLS}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="housingpilot@gmail.com"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      minLength={8}
                      className={INPUT_CLS}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                  <PrimaryButton type="submit" disabled={busy} className="w-full justify-center">
                    {busy ? 'Authenticating...' : 'Sign In to Super Admin Panel'}
                    <ArrowRight className="w-4 h-4" />
                  </PrimaryButton>
                </form>
              )}

              {superTab === 'register' && (
                <form onSubmit={handleSuperRegister} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Full Name
                    </label>
                    <input
                      className={INPUT_CLS}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="HousingPilot Super Admin"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Super Admin Email
                    </label>
                    <input
                      type="email"
                      className={INPUT_CLS}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="housingpilot@gmail.com"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Create Password (min. 8 characters)
                    </label>
                    <input
                      type="password"
                      minLength={8}
                      className={INPUT_CLS}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                  <PrimaryButton type="submit" disabled={busy} className="w-full justify-center">
                    {busy ? 'Creating Account...' : 'Create Super Admin Account'}
                  </PrimaryButton>
                </form>
              )}

              {superTab === 'reset' && (
                <form onSubmit={handlePasswordReset} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Registered Email Address
                    </label>
                    <input
                      type="email"
                      className={INPUT_CLS}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="housingpilot@gmail.com"
                      required
                    />
                  </div>
                  <PrimaryButton type="submit" disabled={busy} className="w-full justify-center">
                    {busy ? 'Sending...' : 'Send Password Reset Email'}
                  </PrimaryButton>
                </form>
              )}

              <div className="pt-3 border-t border-stone-200 dark:border-slate-800 text-center space-y-2">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Super Admin signs in with Username/Email &amp; Password only. Google Sign-In is disabled.
                </p>
                <button
                  type="button"
                  onClick={() => switchPortalView('society-admin')}
                  className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  Are you a Society Admin or Resident? Open Admin &amp; User Portal (/)
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
