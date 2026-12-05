import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { PasswordInput } from '../../components/ui/PasswordInput';
import { Wordmark } from '../../components/ui/Wordmark';
import { useGalleryStore } from '../../context/GalleryStoreContext';

type AuthMode = 'signin' | 'signup' | 'forgot' | 'recovery';

export const LoginPage: React.FC = () => {
  const {
    isAuthenticated,
    passwordRecoveryPending,
    signIn,
    signUp,
    resetPassword,
    updateRecoveredPassword,
  } = useGalleryStore();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo =
    (location.state as { from?: string } | null)?.from || '/dashboard';

  const [mode, setMode] = useState<AuthMode>('signin');
  const [studioName, setStudioName] = useState('KATHA Atelier');
  const [photographerName, setPhotographerName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (passwordRecoveryPending) {
      setMode('recovery');
      return;
    }
    if (isAuthenticated) {
      navigate(redirectTo, { replace: true });
    }
  }, [isAuthenticated, navigate, passwordRecoveryPending, redirectTo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (mode !== 'recovery' && (!email.trim() || !email.includes('@'))) {
      setError('Please enter a valid studio email address.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'forgot') {
        const res = await resetPassword(email);
        if (res.error) {
          setError(res.error);
        } else {
          setNotice(
            `Password reset instructions have been sent to ${email.trim()}.`,
          );
        }
        return;
      }

      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }

      if (mode === 'recovery') {
        const res = await updateRecoveredPassword(password);
        if (res.error) {
          setError(res.error);
        } else {
          navigate('/dashboard', { replace: true });
        }
        return;
      }

      if (mode === 'signup') {
        if (!studioName.trim()) {
          setError('Please enter your studio name.');
          return;
        }
        const res = await signUp({
          email,
          password,
          studioName,
          photographerName,
        });
        if (res.error) {
          setError(res.error);
        } else {
          navigate(redirectTo, { replace: true });
        }
        return;
      }

      const res = await signIn(email, password);
      if (res.error) {
        setError(res.error);
      } else {
        navigate(redirectTo, { replace: true });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#111111] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Minimalist Auth Form */}
      <div className="lg:col-span-5 flex flex-col justify-between p-8 sm:p-12 lg:p-16">
        <div className="flex items-center justify-between">
          <Link to="/">
            <Wordmark subtitle="Wedding Archives" size="md" />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[11px] tracking-[0.16em] uppercase text-[#737373] hover:text-[#111111] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Showcase</span>
          </Link>
        </div>

        <div className="max-w-sm w-full mx-auto my-12">
          <p className="text-[11px] tracking-[0.22em] uppercase text-[#737373]">
            Photographer Portal
          </p>
          <h1 className="mt-2 font-serif-editorial text-4xl text-[#111111] font-normal">
            {mode === 'signin'
              ? 'Sign in to your studio'
              : mode === 'signup'
                ? 'Create studio account'
                : mode === 'recovery'
                  ? 'Set new password'
                  : 'Reset password'}
          </h1>
          <p className="mt-2 text-sm text-[#737373]">
            {mode === 'signin'
              ? 'Manage wedding collections, metadata, and client selections.'
              : mode === 'signup'
                ? 'Set up your monochrome client delivery atelier.'
                : mode === 'recovery'
                  ? 'Enter a new password for your photographer account.'
                  : 'Enter your email address to receive a recovery link.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            {mode === 'signup' && (
              <>
                <div>
                  <label
                    htmlFor="studio-name"
                    className="block text-[11px] tracking-[0.16em] uppercase text-[#737373] mb-2"
                  >
                    Studio Name
                  </label>
                  <input
                    id="studio-name"
                    type="text"
                    value={studioName}
                    onChange={(e) => setStudioName(e.target.value)}
                    className="w-full px-4 py-3 text-sm bg-white border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="photographer-name"
                    className="block text-[11px] tracking-[0.16em] uppercase text-[#737373] mb-2"
                  >
                    Lead Photographer Name
                  </label>
                  <input
                    id="photographer-name"
                    type="text"
                    value={photographerName}
                    onChange={(e) => setPhotographerName(e.target.value)}
                    placeholder="e.g., Aarav Malhotra"
                    className="w-full px-4 py-3 text-sm bg-white border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
                  />
                </div>
              </>
            )}

            {mode !== 'recovery' && (
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-[11px] tracking-[0.16em] uppercase text-[#737373] mb-2"
                >
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="photographer@studio.com"
                  className="w-full px-4 py-3 text-sm bg-white border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
                />
              </div>
            )}

            {mode !== 'forgot' && (
              <div>
                <label
                  htmlFor="login-password"
                  className="block text-[11px] tracking-[0.16em] uppercase text-[#737373] mb-2"
                >
                  Password
                </label>
                <PasswordInput
                  id="login-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-4 py-3 text-sm bg-white border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
                />
              </div>
            )}

            {mode === 'signin' && (
              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer text-[#737373]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#111111]"
                  />
                  <span>Keep session active</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setError('');
                    setNotice('');
                  }}
                  className="text-[#111111] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {error && (
              <div className="p-3 border border-[#111111] bg-[#F7F7F7] text-xs text-[#111111] rounded-sm">
                {error}
              </div>
            )}

            {notice && (
              <div className="p-3 border border-[#111111] bg-[#111111] text-xs text-white rounded-sm">
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 bg-[#111111] text-white text-xs tracking-[0.2em] uppercase hover:bg-[#2a2a2a] transition-colors rounded-sm inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>
                {submitting
                  ? 'Please wait...'
                  : mode === 'signin'
                    ? 'Sign In'
                    : mode === 'signup'
                      ? 'Create Account'
                      : mode === 'recovery'
                        ? 'Update Password'
                        : 'Send Recovery Link'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-[#E5E5E5] text-xs text-[#737373] flex items-center justify-between">
            {mode === 'signin' ? (
              <>
                <span>New to KATHA?</span>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError('');
                    setNotice('');
                  }}
                  className="text-[#111111] font-medium hover:underline"
                >
                  Create account
                </button>
              </>
            ) : (
              <>
                <span>Already have a studio account?</span>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError('');
                    setNotice('');
                  }}
                  className="text-[#111111] font-medium hover:underline"
                >
                  Back to sign in
                </button>
              </>
            )}
          </div>
        </div>

        <p className="text-[11px] text-[#737373]">
          Secured by Supabase Auth & Row Level Security
        </p>
      </div>

      {/* Right Editorial Photograph */}
      <div className="hidden lg:block lg:col-span-7 relative bg-[#111111] overflow-hidden">
        <img
          src="/images/arjun-ananya-cover.jpg"
          alt="Monochrome Indian Wedding Editorial"
          className="w-full h-full object-cover opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/80 via-transparent to-[#111111]/20" />
        <div className="absolute bottom-14 left-14 right-14 text-white max-w-xl">
          <p className="text-[11px] tracking-[0.24em] uppercase text-white/75">
            Designed for Fine-Art Wedding Photographers
          </p>
          <p className="mt-3 font-serif-editorial text-4xl leading-snug font-normal">
            “Deliver heirloom wedding collections in timeless monochrome clarity.”
          </p>
        </div>
      </div>
    </div>
  );
};
