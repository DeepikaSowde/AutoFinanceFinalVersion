import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Lock,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  ArrowRight,
  ShieldCheck,
  Landmark,
  Headphones,
  Info,
  X,
} from 'lucide-react';
import { loginUser, getCurrentUser } from '../../utils/userManagementStorage';
import { clearLockedOutMessage, getLockedOutMessage } from '../../services/api';
import LoginHero from '../../components/auth/LoginHero';

const REMEMBERED_USERNAME_KEY = 'motoLend_remembered_username';

// The username saved by "Remember me" in this browser, if any.
const readRememberedUsername = () => {
  try {
    return localStorage.getItem(REMEMBERED_USERNAME_KEY) || '';
  } catch {
    return '';
  }
};

const Login = () => {
  const navigate = useNavigate();

  // Form inputs state
  const [identifier, setIdentifier] = useState(readRememberedUsername);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => Boolean(readRememberedUsername()));

  // Status & feedback state. Starts with the reason when the app signed the
  // user out because the lender's subscription ended.
  const [errorMessage, setErrorMessage] = useState(getLockedOutMessage);
  const [infoMessage, setInfoMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => clearLockedOutMessage(), []);

  // If already authenticated, go to the user's start page
  useEffect(() => {
    if (getCurrentUser()) {
      navigate('/', { replace: true });
    }
  }, [navigate]);

  // Form submission handler (exact preservation of authentication flow)
  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');
    const errors = {};

    const cleanId = identifier.trim();
    if (!cleanId) {
      errors.identifier = 'Username or mobile number is required';
    }
    if (!password) {
      errors.password = 'Password is required';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      // The server checks the username / mobile number and password; "/"
      // opens the first page this user can see (Dashboard first).
      await loginUser(cleanId, password);

      // Remember me: only the username, only in this browser, only after a successful sign-in
      try {
        if (rememberMe) localStorage.setItem(REMEMBERED_USERNAME_KEY, cleanId);
        else localStorage.removeItem(REMEMBERED_USERNAME_KEY);
      } catch { /* storage blocked: nothing to remember */ }

      navigate('/', { replace: true });
    } catch (err) {
      setErrorMessage(err.message || 'Authentication failed. Please verify your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = () => {
    setInfoMessage('To reset your password, ask your administrator. They can set a new one for you in User Management.');
  };

  return (
    <div lang="en" translate="no" className="login-page min-h-screen w-full flex flex-col justify-between bg-gradient-to-br from-[#dff6ec] via-[#fbfefd] to-[#e8f8f1] relative font-sans overflow-x-hidden selection:bg-emerald-500/20 selection:text-emerald-800">
      
      {/* Scoped CSS Animations for Subtle Moving-Light and Floating Effects */}
      <style>{`
        @keyframes ambientLightSweep {
          0%, 100% {
            opacity: 0.35;
            transform: translate(0, 0) scale(1);
          }
          50% {
            opacity: 0.6;
            transform: translate(20px, -15px) scale(1.06);
          }
        }
        .animate-ambient-light-1 {
          animation: ambientLightSweep 14s ease-in-out infinite;
        }
        .animate-ambient-light-2 {
          animation: ambientLightSweep 18s ease-in-out infinite reverse;
        }
        /* Spacing follows the browser's height as well as its width, so the
           whole page fits at 100% zoom on short laptop screens (for example
           Windows display scale 125% / 150%) without changing the design. */
        .login-page { padding: clamp(8px, 2.2vh, 32px) clamp(16px, 2.5vw, 32px); }
        .login-header { padding-block: clamp(2px, 0.9vh, 12px); }
        .login-main { padding-block: clamp(4px, 1.6vh, 24px); }
        .login-card { padding: clamp(16px, 3.4vh, 32px) clamp(22px, 2.2vw, 32px); }
        .login-card-brand { margin-bottom: clamp(8px, 2vh, 20px); }
        .login-card-title { margin-bottom: clamp(10px, 2.5vh, 24px); }
        .login-card-title h1 { font-size: clamp(21px, 3.3vh, 26px); }
        .login-form > * + * { margin-top: clamp(9px, 1.8vh, 16px); }
        .login-input { padding-block: clamp(7px, 1.35vh, 12px) !important; }
        .login-submit { margin-top: clamp(4px, 1.2vh, 12px) !important; padding-block: clamp(9px, 1.7vh, 14px) !important; }
        .login-divider { margin-block: clamp(10px, 2.4vh, 24px) !important; }
        .login-footer { padding-block: clamp(2px, 0.8vh, 8px) !important; }
        @media (prefers-reduced-motion: reduce) {
          .animate-ambient-light-1,
          .animate-ambient-light-2 {
            animation: none !important;
          }
        }
      `}</style>

      {/* Pale mint and white background with soft light glows */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden select-none z-0">
        {/* Soft Ambient Light Glows */}
        <div className="absolute -top-[15%] -left-[10%] w-[50vw] h-[50vw] rounded-full bg-gradient-to-br from-emerald-200/40 via-teal-100/30 to-transparent blur-3xl animate-ambient-light-1" />
        <div className="absolute -bottom-[20%] -right-[10%] w-[50vw] h-[50vw] rounded-full bg-gradient-to-tl from-teal-100/40 to-transparent blur-3xl animate-ambient-light-2" />
      </div>

      {/* ====================================================================
          TOP BAR: Brand Header (Left) & Secure & Encrypted Indicator (Right)
         ==================================================================== */}
      <header className="login-header w-full max-w-[1360px] mx-auto flex items-center justify-between relative z-20 px-2 sm:px-4">
        {/* Top-Left Logo & Wordmark (Clean, unobtrusive branding) */}
        <div className="flex items-center gap-3">
          <img
            src="/nidhipay-logo.png"
            alt="NidhiPay logo"
            className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl object-contain shadow-xs bg-white/60 p-0.5 border border-emerald-100"
          />
          <div>
            <div className="text-xl sm:text-2xl font-black tracking-tight flex items-center leading-none">
              <span className="text-[#043e35]">Nidhi</span>
              <span className="text-[#009B67]">Pay</span>
            </div>
            <div className="text-[8px] sm:text-[9px] tracking-[0.12em] sm:tracking-[0.24em] whitespace-nowrap font-bold text-emerald-800/80 uppercase mt-0.5">
              POWERING SMARTER FINANCE
            </div>
          </div>
        </div>

        {/* Top-Right: Secure & Encrypted Badge */}
        <aside
          aria-label="Security status"
          className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-emerald-800 bg-white/80 backdrop-blur-md whitespace-nowrap px-2.5 sm:px-3.5 py-1.5 rounded-full border border-emerald-200/60 shadow-2xs"
        >
          <Lock className="w-3.5 h-3.5 text-[#009B67] fill-[#009B67]" />
          <span>Secure &amp; Encrypted</span>
        </aside>
      </header>

      {/* ====================================================================
          MAIN TWO-COLUMN STAGE:
          LEFT: Animated finance illustration (components/auth/LoginHero)
          RIGHT: Exact Reference Image 1 Login Card
         ==================================================================== */}
      <main className="login-main w-full max-w-[1360px] mx-auto flex-1 flex flex-col lg:flex-row items-center justify-center lg:justify-between gap-6 lg:gap-[clamp(48px,6vw,112px)] relative z-10">
        
        {/* LEFT COLUMN: animated finance illustration, directly on the page background */}
        <section
          aria-label="NidhiPay finance overview"
          className="w-full lg:w-auto flex-1 min-w-0 flex items-center justify-center"
        >
          <div className="w-full max-w-[560px] lg:max-w-none lg:w-[104%] lg:shrink-0 lg:-ml-[2%]">
            <LoginHero />
          </div>
        </section>

        {/* ==================================================================
            RIGHT COLUMN: Exact Login Card (Reference Image 1)
           ================================================================== */}
        <section
          aria-label="User Login"
          className="w-full lg:w-auto lg:shrink-0 flex justify-center items-center py-2 lg:py-0 lg:pr-[clamp(0px,1.5vw,24px)]"
        >
          {/* Central Card Container */}
          <div className="login-card w-full max-w-[430px] sm:max-w-[450px] lg:w-[clamp(400px,31vw,450px)] bg-white rounded-3xl shadow-[0_24px_60px_rgba(4,45,34,0.10)] border border-white/90 relative shrink-0">
            
            {/* Card Header: Centered Logo & Tagline */}
            <div className="login-card-brand flex flex-col items-center text-center">
              <div className="flex items-center gap-2.5 mb-1.5">
                <img
                  src="/nidhipay-logo.png"
                  alt="NidhiPay logo"
                  className="h-9 w-9 rounded-lg object-contain shadow-2xs"
                />
                <div className="text-2xl font-black tracking-tight flex items-center leading-none">
                  <span className="text-[#043e35]">Nidhi</span>
                  <span className="text-[#009B67]">Pay</span>
                </div>
              </div>
              <div className="text-[8px] tracking-[0.22em] font-bold text-emerald-800/80 uppercase">
                POWERING SMARTER FINANCE
              </div>
            </div>

            {/* Heading & Subtitle */}
            <div className="login-card-title text-center">
              <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#043e35] tracking-tight">
                Welcome Back
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 font-normal mt-1">
                Log in to continue to your account
              </p>
            </div>

            {/* Error Notification Alert */}
            {errorMessage && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium animate-in fade-in duration-200"
              >
                <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed flex-1">{errorMessage}</span>
                <button
                  type="button"
                  onClick={() => setErrorMessage('')}
                  className="text-rose-400 hover:text-rose-700 cursor-pointer p-0.5"
                  aria-label="Dismiss error"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Info Notification Alert (Forgot Password / Support) */}
            {infoMessage && (
              <div
                role="status"
                className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium animate-in fade-in duration-200"
              >
                <Info className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                <span className="leading-relaxed flex-1">{infoMessage}</span>
                <button
                  type="button"
                  onClick={() => setInfoMessage('')}
                  className="text-emerald-500 hover:text-emerald-800 cursor-pointer p-0.5"
                  aria-label="Dismiss message"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Login Form (preserves all existing inputs and submit logic) */}
            <form onSubmit={handleLogin} noValidate className="login-form">
              
              {/* Username Field */}
              <div className="space-y-1">
                <label
                  htmlFor="username-field"
                  className="text-xs font-semibold text-slate-700 block"
                >
                  Username
                </label>
                <div className="relative">
                  <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                    <User className="h-4 w-4" />
                  </div>
                  <input
                    id="username-field"
                    type="text"
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (fieldErrors.identifier) {
                        setFieldErrors({ ...fieldErrors, identifier: null });
                      }
                    }}
                    disabled={isLoading}
                    placeholder="Enter your username"
                    autoComplete="username"
                    className={`login-input w-full pl-10 pr-4 py-2.5 sm:py-3 text-sm text-slate-800 bg-white border rounded-xl outline-none transition-all placeholder:text-slate-400 ${
                      fieldErrors.identifier
                        ? 'border-rose-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15'
                        : 'border-slate-200 focus:border-[#009B67] focus:ring-2 focus:ring-[#009B67]/15'
                    }`}
                  />
                </div>
                {fieldErrors.identifier && (
                  <p className="text-[11px] font-medium text-rose-600 mt-1">
                    {fieldErrors.identifier}
                  </p>
                )}
              </div>

              {/* Password Field */}
              <div className="space-y-1">
                <label
                  htmlFor="password-field"
                  className="text-xs font-semibold text-slate-700 block"
                >
                  Password
                </label>
                <div className="relative">
                  <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                    <Lock className="h-4 w-4" />
                  </div>
                  <input
                    id="password-field"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) {
                        setFieldErrors({ ...fieldErrors, password: null });
                      }
                    }}
                    disabled={isLoading}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className={`login-input w-full pl-10 pr-10 py-2.5 sm:py-3 text-sm text-slate-800 bg-white border rounded-xl outline-none transition-all placeholder:text-slate-400 ${
                      fieldErrors.password
                        ? 'border-rose-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15'
                        : 'border-slate-200 focus:border-[#009B67] focus:ring-2 focus:ring-[#009B67]/15'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer rounded transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="text-[11px] font-medium text-rose-600 mt-1">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              {/* Remember Me & Forgot Password Row */}
              <div className="flex items-center justify-between pt-0.5">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    id="remember-me-checkbox"
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#009B67] focus:ring-[#009B67]/20 accent-[#009B67] cursor-pointer"
                  />
                  <span className="text-xs text-slate-600 font-medium">
                    Remember me
                  </span>
                </label>

                <button
                  id="forgot-password-button"
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-xs font-semibold text-[#009B67] hover:text-[#007f54] hover:underline cursor-pointer transition-colors"
                >
                  Forgot Password?
                </button>
              </div>

              {/* Green Gradient Sign In Button */}
              <button
                id="login-submit-button"
                type="submit"
                disabled={isLoading}
                className="login-submit w-full mt-3 py-3 sm:py-3.5 px-4 rounded-xl bg-gradient-to-r from-[#009B67] to-[#00b074] hover:from-[#00875a] hover:to-[#009b67] active:scale-[0.99] text-white text-sm sm:text-base font-bold shadow-md shadow-emerald-700/20 hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="h-4 w-4 ml-0.5" />
                  </>
                )}
              </button>
            </form>

            {/* Divider: "Your trusted finance partner" */}
            <div className="login-divider relative my-6 text-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-100" />
              </div>
              <span className="relative bg-white px-3 text-[11px] text-slate-400 font-medium">
                Your trusted finance partner
              </span>
            </div>

            {/* Bottom 3 Trust Indicators with Subtle Dividers */}
            <div className="flex items-center justify-between gap-1 sm:gap-2 pt-1">
              {/* Feature 1: Your Data is Safe */}
              <div className="flex items-center gap-1.5 sm:gap-2 flex-1 justify-center">
                <ShieldCheck className="w-5 h-5 text-[#009B67] shrink-0" />
                <div className="text-left">
                  <div className="text-[10.5px] sm:text-[11px] font-bold text-slate-700 leading-tight">
                    Your Data
                  </div>
                  <div className="text-[9.5px] sm:text-[10px] text-slate-500 font-medium">
                    is Safe
                  </div>
                </div>
              </div>

              {/* Vertical Divider */}
              <div className="h-6 w-[1px] bg-slate-200 shrink-0" />

              {/* Feature 2: Bank-Grade Security */}
              <div className="flex items-center gap-1.5 sm:gap-2 flex-1 justify-center">
                <Landmark className="w-5 h-5 text-[#009B67] shrink-0" />
                <div className="text-left">
                  <div className="text-[10.5px] sm:text-[11px] font-bold text-slate-700 leading-tight">
                    Bank-Grade
                  </div>
                  <div className="text-[9.5px] sm:text-[10px] text-slate-500 font-medium">
                    Security
                  </div>
                </div>
              </div>

              {/* Vertical Divider */}
              <div className="h-6 w-[1px] bg-slate-200 shrink-0" />

              {/* Feature 3: Dedicated Support */}
              <div className="flex items-center gap-1.5 sm:gap-2 flex-1 justify-center">
                <Headphones className="w-5 h-5 text-[#009B67] shrink-0" />
                <div className="text-left">
                  <div className="text-[10.5px] sm:text-[11px] font-bold text-slate-700 leading-tight">
                    Dedicated
                  </div>
                  <div className="text-[9.5px] sm:text-[10px] text-slate-500 font-medium">
                    Support
                  </div>
                </div>
              </div>
            </div>

          </div>
        </section>

      </main>

      {/* Subtle Bottom Footer Spacer */}
      <footer className="login-footer w-full text-center py-2 relative z-10 text-[11px] text-slate-400 font-medium">
        &copy; {new Date().getFullYear()} NidhiPay Finance Platform. All rights reserved.
      </footer>

    </div>
  );
};

export default Login;
