import React, { useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { createFreshAccount, normalizeUsername } from '../data/initialData';
import { detectDefaultCurrencyCode, formatCurrency } from '../lib/currency';
import { ThemeMode, UserAccount } from '../types';
import { SketchIcon } from './SketchIcon';
import { supabase } from '../lib/supabase';

export interface RegisteredUserDraft {
  displayName: string;
  username: string;
  email: string;
}

interface AuthPageProps {
  routeMode: 'login' | 'register';
  registeredSuccess: boolean;
  redirectNotice?: string | null;
  lastRegisteredDraft: RegisteredUserDraft | null;
  theme: ThemeMode;
  onToggleTheme: (event?: React.MouseEvent<HTMLElement>) => void;
  onNavigate: (path: string) => void;
  onRegisterAccount: (draft: RegisteredUserDraft) => void;
  onAuthenticate: (account: UserAccount) => void;
  onSupabaseAuthenticated: (authUser: User) => Promise<void>;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-z0-9_]{3,24}$/;

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export const AuthPage: React.FC<AuthPageProps> = ({
  routeMode,
  registeredSuccess,
  redirectNotice,
  lastRegisteredDraft,
  theme,
  onToggleTheme,
  onNavigate,
  onRegisterAccount,
  onAuthenticate,
  onSupabaseAuthenticated,
}) => {
  // Active tab on /login can toggle between Sign In and Guest; /register opens Register tab.
  const [guestMode, setGuestMode] = useState(false);
  const [forgotPasswordMode, setForgotPasswordMode] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Sign In fields
  const [loginEmail, setLoginEmail] = useState(lastRegisteredDraft?.email ?? '');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Forgot password fields
  const [resetEmail, setResetEmail] = useState(lastRegisteredDraft?.email ?? '');
  const [resetSent, setResetSent] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  // Guest fields
  const [guestAlias, setGuestAlias] = useState('');

  // Register fields
  const [regDisplayName, setRegDisplayName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);
  const [regErrors, setRegErrors] = useState<{
    displayName?: string;
    username?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
    general?: string;
  }>({});

  const activeTab: 'guest' | 'login' | 'register' =
    routeMode === 'register' ? 'register' : guestMode ? 'guest' : 'login';

  const handleSelectTab = (tab: 'guest' | 'login' | 'register') => {
    setLoginError(null);
    setResetError(null);
    setForgotPasswordMode(false);
    if (tab === 'register') {
      setGuestMode(false);
      if (routeMode !== 'register') {
        onNavigate('/register');
      }
      return;
    }
    if (tab === 'guest') {
      setGuestMode(true);
      if (routeMode !== 'login') {
        onNavigate('/login');
      }
      return;
    }
    setGuestMode(false);
    if (routeMode !== 'login') {
      onNavigate('/login');
    }
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = loginEmail.trim();
    if (!EMAIL_RE.test(email)) {
      setLoginError('Enter a valid email address.');
      return;
    }
    if (loginPassword.length < 6) {
      setLoginError('Password must be at least 6 characters.');
      return;
    }
    setLoginError(null);

    if (supabase) {
      setAuthSubmitting(true);
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password: loginPassword,
        });
        if (error || !data.user) {
          setLoginError(error?.message || 'Invalid email or password.');
          return;
        }
        await onSupabaseAuthenticated(data.user);
      } finally {
        setAuthSubmitting(false);
      }
      return;
    }

    const matchedDraft =
      lastRegisteredDraft && lastRegisteredDraft.email.toLowerCase() === email.toLowerCase()
        ? lastRegisteredDraft
        : null;

    const derivedName = matchedDraft?.displayName || email.split('@')[0].replace(/[._-]+/g, ' ');
    const prettyName = derivedName
      .split(' ')
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');

    onAuthenticate(
      createFreshAccount({
        displayName: prettyName || 'Member',
        username: matchedDraft?.username || email.split('@')[0],
        email,
        mode: 'signed_in',
      })
    );
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = resetEmail.trim();
    if (!EMAIL_RE.test(email)) {
      setResetError('Enter the email address associated with your account.');
      return;
    }
    setResetError(null);

    if (supabase) {
      setAuthSubmitting(true);
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/login`,
        });
        if (error) {
          setResetError(error.message);
          return;
        }
      } finally {
        setAuthSubmitting(false);
      }
    }
    setResetSent(true);
  };

  const handleGoogleContinue = () => {
    // In mock mode, fall back to the existing behavior
    if (typeof window !== 'undefined' && (window as any).__MOCK_MODE__) {
      const emailInput = activeTab === 'register' ? regEmail.trim() : loginEmail.trim();
      const fallbackName =
        (activeTab === 'register' ? regDisplayName.trim() : '') ||
        lastRegisteredDraft?.displayName ||
        'Arena Member';
      onAuthenticate(
        createFreshAccount({
          displayName: fallbackName,
          username: lastRegisteredDraft?.username || normalizeUsername(fallbackName, 'member'),
          email: emailInput || 'member@gambit.app',
          mode: 'google',
        })
      );
      return;
    }

    // Live mode: use Supabase OAuth — no synthetic account creation
    if (!supabase) {
      console.error('Supabase client not initialized — missing env vars');
      setLoginError('Authentication service not configured. Contact support.');
      return;
    }

    supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/login`,
      },
    }).then(({ error }) => {
      if (error) {
        console.error('Google OAuth error:', error);
        setLoginError(`Google sign-in failed: ${error.message}`);
      }
    }).catch((err: Error) => {
      console.error('Google OAuth error:', err);
      setLoginError('Google sign-in failed. Please try again.');
    });
  };

  const handleGuestContinue = (e: React.FormEvent) => {
    e.preventDefault();
    const alias = guestAlias.trim() || 'Guest Competitor';
    onAuthenticate(
      createFreshAccount({
        displayName: alias,
        username: normalizeUsername(alias, 'guest'),
        email: '',
        mode: 'guest',
      })
    );
  };

  const passwordStrength = (() => {
    if (!regPassword) return { label: 'Enter 8+ characters', score: 0 };
    let score = 0;
    if (regPassword.length >= 8) score += 1;
    if (/[A-Z]/.test(regPassword) && /[a-z]/.test(regPassword)) score += 1;
    if (/[0-9!@#$%^&*]/.test(regPassword)) score += 1;
    if (score <= 1) return { label: 'Weak', score: 1 };
    if (score === 2) return { label: 'Fair', score: 2 };
    return { label: 'Strong', score: 3 };
  })();

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: typeof regErrors = {};
    const cleanDisplay = regDisplayName.trim();
    const cleanEmail = regEmail.trim();

    if (cleanDisplay.length < 2) {
      nextErrors.displayName = 'Display name must be at least 2 characters.';
    }

    const rawHandle = regUsername.trim();
    const resolvedUsername = rawHandle
      ? rawHandle.toLowerCase().replace(/^@+/, '')
      : normalizeUsername(cleanDisplay, 'member');

    if (rawHandle && !USERNAME_RE.test(resolvedUsername)) {
      nextErrors.username = 'Use 3–24 lowercase letters, numbers, or underscores.';
    }

    if (!EMAIL_RE.test(cleanEmail)) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (regPassword.length < 8) {
      nextErrors.password = 'Use at least 8 characters for your password.';
    }

    if (regConfirmPassword !== regPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    setRegErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    if (supabase) {
      setAuthSubmitting(true);
      try {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password: regPassword,
          options: {
            data: {
              display_name: cleanDisplay,
              username: resolvedUsername,
            },
          },
        });
        if (error) {
          setRegErrors({ general: error.message });
          return;
        }
        onRegisterAccount({
          displayName: cleanDisplay,
          username: resolvedUsername,
          email: cleanEmail,
        });
        if (data.session && data.user) {
          await onSupabaseAuthenticated(data.user);
          return;
        }
      } finally {
        setAuthSubmitting(false);
      }
    } else {
      onRegisterAccount({
        displayName: cleanDisplay,
        username: resolvedUsername,
        email: cleanEmail,
      });
    }

    setLoginEmail(cleanEmail);
    setLoginPassword('');
    setBannerDismissed(false);
    setGuestMode(false);
    onNavigate('/login?registered=true');
  };

  const showRegisteredBanner =
    activeTab === 'login' && registeredSuccess && !bannerDismissed && !forgotPasswordMode;

  return (
    <div className="min-h-full flex flex-col">
      {/* Compact Header */}
      <header
        data-glass-surface="header"
        className="w-full border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/90 backdrop-blur-md sticky top-0 z-30"
      >
        <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-lg lg:px-gutter-xl py-3.5 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-2.5 shrink-0 whitespace-nowrap rounded-lg pr-1 py-0.5 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-burnished-amber"
          >
            <span className="w-8 h-8 rounded-md bg-light-on-surface dark:bg-dark-primary text-light-surface dark:text-dark-on-primary flex items-center justify-center shrink-0">
              <SketchIcon name="castle" className="text-title-sm" />
            </span>
            <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tracking-tight whitespace-nowrap">
              Gambit
            </span>
          </button>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-9 h-9 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface flex items-center justify-center hover:border-burnished-amber/60 transition-colors cursor-pointer shrink-0"
            >
              <SketchIcon name={theme === 'dark' ? 'light_mode' : 'dark_mode'} className="text-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/')}
              aria-label="Back to Home"
              title="Home"
              className="w-9 h-9 sm:w-auto sm:h-auto sm:px-4 sm:py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center justify-center gap-1.5 hover:border-burnished-amber/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SketchIcon name="home" className="text-[18px] sm:text-[16px]" />
              <span className="hidden sm:inline">Home</span>
            </button>
          </div>
        </div>
      </header>

      {/* Centered Auth Card */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-gutter-md md:px-gutter-lg py-8 md:py-12 flex items-center justify-center">
        <article
          data-glass-surface="card"
          className="w-full max-w-md rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-6 md:p-7 flex flex-col gap-5 overflow-hidden"
        >
          {/* Card Heading */}
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              {forgotPasswordMode
                ? 'Reset Password'
                : activeTab === 'register'
                  ? 'Create Your Account'
                  : activeTab === 'guest'
                    ? 'Enter as Guest'
                    : 'Sign In to Gambit'}
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {forgotPasswordMode
                ? 'Enter your email address to receive recovery instructions.'
                : activeTab === 'register'
                  ? 'Provision a fresh Level 1 profile with 100 Honor and a clean vault.'
                  : activeTab === 'guest'
                    ? 'Preview the focus arena immediately with an isolated fresh session.'
                    : 'Access your timed focus runs, private rooms, and vault.'}
            </p>
          </div>

          {/* Mode Tabs: Guest / Sign In / Register */}
          <div
            role="tablist"
            aria-label="Authentication modes"
            className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
          >
            {(
              [
                { id: 'guest', label: 'Guest', icon: 'person' },
                { id: 'login', label: 'Sign In', icon: 'login' },
                { id: 'register', label: 'Register', icon: 'person_add' },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-label={tab.label}
                  title={tab.label}
                  onClick={() => handleSelectTab(tab.id)}
                  className={`py-2 px-3 rounded-md inline-flex items-center justify-center gap-1.5 font-label text-label-md whitespace-nowrap transition-colors cursor-pointer ${
                    selected
                      ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-xs'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <SketchIcon name={tab.icon} className="text-[18px] sm:text-[16px]" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Single-Pass Confirmation / Redirect Banners */}
          {showRegisteredBanner && (
            <div
              role="status"
              className="rounded-lg border border-success/35 bg-success/10 px-4 py-3 flex items-start justify-between gap-2 text-body-sm text-light-on-surface dark:text-dark-on-surface"
            >
              <div className="flex items-start gap-2 min-w-0">
                <SketchIcon name="check_circle" className="text-[18px] text-success shrink-0 mt-0.5" />
                <span>
                  Account created{lastRegisteredDraft ? ` for @${lastRegisteredDraft.username}` : ''}. Sign in below to launch your arena.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setBannerDismissed(true)}
                aria-label="Dismiss message"
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface shrink-0 cursor-pointer"
              >
                <SketchIcon name="close" className="text-[16px]" />
              </button>
            </div>
          )}

          {redirectNotice && !showRegisteredBanner && (
            <div
              role="status"
              className="rounded-lg border border-burnished-amber/35 bg-burnished-amber/10 px-4 py-3 flex items-start gap-2 text-body-sm text-light-on-surface dark:text-dark-on-surface"
            >
              <SketchIcon name="info" className="text-[18px] text-burnished-amber shrink-0 mt-0.5" />
              <span>{redirectNotice}</span>
            </div>
          )}

          {/* SIGN IN + FORGOT PASSWORD */}
          {activeTab === 'login' && (
            <>
              {forgotPasswordMode ? (
                <form onSubmit={handleForgotSubmit} className="flex flex-col gap-4" noValidate>
                  {resetSent && (
                    <div
                      role="status"
                      className="rounded-lg border border-success/35 bg-success/10 px-4 py-3 text-body-sm text-light-on-surface dark:text-dark-on-surface"
                    >
                      If an account matches <span className="font-mono">{resetEmail.trim()}</span>, password reset instructions have been prepared.
                    </div>
                  )}

                  {resetError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-terracotta/40 bg-terracotta/10 px-4 py-3 text-body-sm text-terracotta dark:text-dark-secondary"
                    >
                      {resetError}
                    </div>
                  )}

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Email Address
                    </span>
                    <input
                      type="email"
                      autoComplete="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full min-w-0 h-11 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3.5 text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/60 dark:placeholder:text-dark-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                    />
                  </label>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setForgotPasswordMode(false);
                        setResetSent(false);
                        setResetError(null);
                      }}
                      aria-label="Back to Sign In"
                      title="Back to Sign In"
                      className="w-11 h-11 sm:w-auto sm:h-auto sm:px-4 sm:py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center justify-center gap-1.5 hover:border-burnished-amber/60 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <SketchIcon name="arrow_back" className="text-[18px]" />
                      <span className="hidden sm:inline">Back to Sign In</span>
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
                    >
                      Send Reset Link
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleSignInSubmit} className="flex flex-col gap-4" noValidate>
                  {loginError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-terracotta/40 bg-terracotta/10 px-4 py-3 text-body-sm text-terracotta dark:text-dark-secondary"
                    >
                      {loginError}
                    </div>
                  )}

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Email
                    </span>
                    <input
                      type="email"
                      autoComplete="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full min-w-0 h-11 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3.5 text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/60 dark:placeholder:text-dark-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                    />
                  </label>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="login-password"
                        className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setResetEmail(loginEmail);
                          setResetSent(false);
                          setResetError(null);
                          setForgotPasswordMode(true);
                        }}
                        className="font-label text-label-sm text-burnished-amber dark:text-dark-primary hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showLoginPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full min-w-0 h-11 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant pl-3.5 pr-11 text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/60 dark:placeholder:text-dark-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((s) => !s)}
                        aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
                      >
                        <SketchIcon
                          name={showLoginPassword ? 'visibility_off' : 'visibility'}
                          className="text-[18px]"
                        />
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    data-edge-glow="true"
                    className="w-full h-11 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-60"
                  >
                    {authSubmitting ? 'Signing In...' : 'Sign In'}
                  </button>

                  <div className="flex items-center gap-3 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <span className="h-px flex-1 bg-light-outline-variant dark:bg-dark-outline-variant" />
                    <span>or</span>
                    <span className="h-px flex-1 bg-light-outline-variant dark:bg-dark-outline-variant" />
                  </div>

                  <button
                    type="button"
                    data-edge-glow="true"
                    onClick={handleGoogleContinue}
                    className="w-full h-11 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center justify-center gap-2.5 hover:border-burnished-amber/70 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <GoogleMark />
                    <span>Continue with Google</span>
                  </button>

                  <p className="text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pt-1">
                    New to Gambit?{' '}
                    <button
                      type="button"
                      onClick={() => handleSelectTab('register')}
                      className="font-label text-burnished-amber dark:text-dark-primary hover:underline cursor-pointer"
                    >
                      Create an account
                    </button>
                  </p>
                </form>
              )}
            </>
          )}

          {/* GUEST / ANONYMOUS MODE */}
          {activeTab === 'guest' && (
            <form onSubmit={handleGuestContinue} className="flex flex-col gap-4">
              <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-4 flex flex-col gap-2">
                <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                  Isolated Fresh Workspace
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                  Guest sessions start clean at Level 1 with 100 Honor, 1000 Elo, and a {formatCurrency(0, detectDefaultCurrencyCode())} vault so you can explore the chronograph dial, blueprints, and rooms without registering.
                </p>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Display Alias (optional)
                </span>
                <input
                  type="text"
                  value={guestAlias}
                  onChange={(e) => setGuestAlias(e.target.value)}
                  placeholder="Guest Competitor"
                  className="w-full min-w-0 h-11 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3.5 text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/60 dark:placeholder:text-dark-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                />
              </label>

              <button
                type="submit"
                data-edge-glow="true"
                className="w-full h-11 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-95 transition-opacity cursor-pointer"
              >
                Continue as Guest
              </button>
            </form>
          )}

          {/* REGISTER (/register) */}
          {activeTab === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="flex flex-col gap-3.5" noValidate>
              {regErrors.general && (
                <div
                  role="alert"
                  className="rounded-lg border border-terracotta/40 bg-terracotta/10 px-4 py-3 text-body-sm text-terracotta dark:text-dark-secondary"
                >
                  {regErrors.general}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Display Name
                  </span>
                  <input
                    type="text"
                    autoComplete="name"
                    value={regDisplayName}
                    onChange={(e) => setRegDisplayName(e.target.value)}
                    placeholder="Alex Mercer"
                    className="w-full min-w-0 h-11 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3 text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/60 dark:placeholder:text-dark-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                  />
                  {regErrors.displayName && (
                    <span className="font-body text-body-sm text-terracotta dark:text-dark-secondary">
                      {regErrors.displayName}
                    </span>
                  )}
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Username
                  </span>
                  <div className="relative">
                    <span
                      className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none"
                      aria-hidden="true"
                    >
                      @
                    </span>
                    <input
                      type="text"
                      autoComplete="username"
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      placeholder={
                        regDisplayName.trim()
                          ? normalizeUsername(regDisplayName, 'member')
                          : 'alex_mercer'
                      }
                      className="w-full min-w-0 h-11 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant pl-7 pr-3 font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/60 dark:placeholder:text-dark-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                    />
                  </div>
                  {regErrors.username && (
                    <span className="font-body text-body-sm text-terracotta dark:text-dark-secondary">
                      {regErrors.username}
                    </span>
                  )}
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Email
                </span>
                <input
                  type="email"
                  autoComplete="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-w-0 h-11 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3.5 text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/60 dark:placeholder:text-dark-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                />
                {regErrors.email && (
                  <span className="font-body text-body-sm text-terracotta dark:text-dark-secondary">
                    {regErrors.email}
                  </span>
                )}
              </label>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="reg-password"
                    className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    Password
                  </label>
                  <span
                    className={`font-mono text-[11px] ${
                      passwordStrength.score === 3
                        ? 'text-success'
                        : passwordStrength.score === 2
                          ? 'text-burnished-amber dark:text-dark-primary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {passwordStrength.label}
                  </span>
                </div>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showRegPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full min-w-0 h-11 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant pl-3.5 pr-11 text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/60 dark:placeholder:text-dark-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword((s) => !s)}
                    aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
                  >
                    <SketchIcon
                      name={showRegPassword ? 'visibility_off' : 'visibility'}
                      className="text-[18px]"
                    />
                  </button>
                </div>
                {regErrors.password && (
                  <span className="font-body text-body-sm text-terracotta dark:text-dark-secondary">
                    {regErrors.password}
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="reg-confirm-password"
                  className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <input
                    id="reg-confirm-password"
                    type={showRegConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full min-w-0 h-11 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant pl-3.5 pr-11 text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/60 dark:placeholder:text-dark-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegConfirm((s) => !s)}
                    aria-label={showRegConfirm ? 'Hide confirmation password' : 'Show confirmation password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
                  >
                    <SketchIcon
                      name={showRegConfirm ? 'visibility_off' : 'visibility'}
                      className="text-[18px]"
                    />
                  </button>
                </div>
                {regErrors.confirmPassword && (
                  <span className="font-body text-body-sm text-terracotta dark:text-dark-secondary">
                    {regErrors.confirmPassword}
                  </span>
                )}
              </div>

              <button
                type="submit"
                disabled={authSubmitting}
                data-edge-glow="true"
                className="w-full h-11 mt-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-60"
              >
                {authSubmitting ? 'Creating Account...' : 'Create Account'}
              </button>

              <p className="text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pt-1">
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => handleSelectTab('login')}
                  className="font-label text-burnished-amber dark:text-dark-primary hover:underline cursor-pointer"
                >
                  Sign In
                </button>
              </p>
            </form>
          )}
        </article>
      </main>
    </div>
  );
};
