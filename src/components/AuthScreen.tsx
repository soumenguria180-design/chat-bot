import React, { useState } from 'react';
import { Eye, EyeOff, Lock, MessageSquare, User } from 'lucide-react';
import { mapAuthError } from '../lib/firebase';
import { unlockAudio } from '../lib/sound';
import { isValidUsernameFormat, normalizeUsername } from '../lib/validation';
import {
  signInWithGoogle,
  signInWithUsername,
  signUpWithUsername,
} from '../services/authService';
import { PWAInstallButton } from './PWAInstallButton';

export const AuthScreen: React.FC = () => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  const handleUsernameChange = (value: string) => {
    setUsername(value.toLowerCase().replace(/\s+/g, ''));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudio();
    setError('');

    const cleanUsername = normalizeUsername(username);
    if (mode === 'signup') {
      if (!displayName.trim()) {
        setError('Please enter your display name.');
        return;
      }
      if (!isValidUsernameFormat(cleanUsername)) {
        setError(
          'Username must be 3–24 characters using lowercase letters, numbers, or underscores.'
        );
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
    } else if (!username.trim() || !password) {
      setError('Please enter your username and password.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        await signUpWithUsername(displayName, cleanUsername, password);
      } else {
        await signInWithUsername(username, password);
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    unlockAudio();
    setError('');
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#e5ede8]">
      {/* Deep Green Top Header Strip */}
      <header className="bg-[#0b7d5c] text-white px-4 py-4 sm:px-8 shadow-sm">
        <div className="mx-auto max-w-4xl flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <MessageSquare className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold leading-tight tracking-tight">
                Barta
              </h1>
              <p className="text-xs text-white/85">
                বার্তা · वार्ता · Private 1-to-1 Chat
              </p>
            </div>
          </div>
          <PWAInstallButton variant="header" />
        </div>
      </header>

      {/* Main Auth Card */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 sm:p-8 shadow-sm border border-black/5">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#f0f4f2] rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                mode === 'login'
                  ? 'bg-white text-[#0b7d5c] shadow-xs'
                  : 'text-[#54656f] hover:text-[#111b21]'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                mode === 'signup'
                  ? 'bg-white text-[#0b7d5c] shadow-xs'
                  : 'text-[#54656f] hover:text-[#111b21]'
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="text-xl font-bold text-[#111b21]">
            {mode === 'login' ? 'Welcome back' : 'Join Barta'}
          </h2>
          <p className="mt-1 text-sm text-[#54656f]">
            {mode === 'login'
              ? 'Sign in with your username and password to open your chats.'
              : 'Create a username to message friends in বাংলা, हिन्दी, or English.'}
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="display-name"
                  className="block text-sm font-medium text-[#111b21] mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="display-name"
                  type="text"
                  autoComplete="name"
                  maxLength={50}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Aarav / অরিজিৎ / प्रिया"
                  className="w-full min-h-[48px] rounded-xl border border-[#d1d7db] bg-[#f8faf9] px-3.5 text-base text-[#111b21] placeholder:text-[#8696a0] focus:border-[#0b7d5c] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="username"
                className="block text-sm font-medium text-[#111b21] mb-1.5"
              >
                Username
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#667781]" />
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={40}
                  value={username}
                  onChange={(e) => handleUsernameChange(e.target.value)}
                  placeholder="e.g. rahul_das"
                  className="w-full min-h-[48px] rounded-xl border border-[#d1d7db] bg-[#f8faf9] pl-10 pr-3.5 text-base text-[#111b21] placeholder:text-[#8696a0] focus:border-[#0b7d5c] focus:bg-white focus:outline-none"
                />
              </div>
              {mode === 'signup' && (
                <p className="mt-1 text-xs text-[#667781]">
                  3–24 characters: lowercase letters, numbers, and underscores only.
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-[#111b21] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#667781]" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full min-h-[48px] rounded-xl border border-[#d1d7db] bg-[#f8faf9] pl-10 pr-12 text-base text-[#111b21] placeholder:text-[#8696a0] focus:border-[#0b7d5c] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#667781] hover:text-[#111b21]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full min-h-[48px] rounded-xl bg-[#0b7d5c] px-4 py-3 text-base font-semibold text-white hover:bg-[#086348] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {loading
                ? mode === 'login'
                  ? 'Logging in...'
                  : 'Creating account...'
                : mode === 'login'
                  ? 'Log In'
                  : 'Sign Up'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#e9edef]" />
            <span className="text-xs font-medium text-[#667781]">or</span>
            <div className="h-px flex-1 bg-[#e9edef]" />
          </div>

          <button
            type="button"
            onClick={() => void handleGoogle()}
            disabled={loading || googleLoading}
            className="w-full min-h-[48px] flex items-center justify-center gap-3 rounded-xl border border-[#d1d7db] bg-white px-4 py-2.5 text-sm font-semibold text-[#111b21] hover:bg-[#f5f7f6] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>
              {googleLoading ? 'Connecting Google...' : 'Continue with Google'}
            </span>
          </button>
        </div>
      </main>
    </div>
  );
};
