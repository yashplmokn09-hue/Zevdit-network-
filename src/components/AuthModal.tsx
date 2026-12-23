import React, { useEffect, useState } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { signInWithApple, signInWithGoogle } from '../lib/firebase';

interface AuthModalProps {
  open: boolean;
  mode: 'signin' | 'signup';
  promptReason?: string | null;
  onClose: () => void;
  onSuccess: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  mode,
  promptReason,
  onClose,
  onSuccess,
}) => {
  const [loadingProvider, setLoadingProvider] = useState<'google' | 'apple' | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeMode, setActiveMode] = useState<'signin' | 'signup'>(mode);

  useEffect(() => {
    if (open) {
      setActiveMode(mode);
      setErrorMessage(null);
    }
  }, [open, mode]);

  if (!open) return null;

  const handleGoogle = async () => {
    setErrorMessage(null);
    setLoadingProvider('google');
    try {
      await signInWithGoogle();
      onSuccess();
      onClose();
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMessage(null);
      } else if (code === 'auth/unauthorized-domain') {
        setErrorMessage('This preview domain needs to be authorized in Firebase Auth settings.');
      } else {
        setErrorMessage(
          error instanceof Error ? error.message : 'Could not complete Google sign-in.',
        );
      }
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleApple = async () => {
    setErrorMessage(null);
    setLoadingProvider('apple');
    try {
      await signInWithApple();
      onSuccess();
      onClose();
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMessage(null);
      } else if (code === 'auth/operation-not-allowed') {
        setErrorMessage(
          'Apple Sign-In is not enabled yet on this Firebase project. Enable Apple under Firebase Console → Authentication → Sign-in method, or continue with Google now.',
        );
      } else {
        setErrorMessage(
          error instanceof Error ? error.message : 'Could not complete Apple sign-in.',
        );
      }
    } finally {
      setLoadingProvider(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full max-w-md border border-zinc-200 bg-white p-6 shadow-2xl sm:p-8 dark:border-zinc-800 dark:bg-[#111419]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex flex-col items-start">
          <BrandMark className="h-9 w-9" />
          <h2
            id="auth-modal-title"
            className="mt-5 font-display text-2xl font-bold tracking-tight text-zinc-950 dark:text-white"
          >
            {activeMode === 'signin' ? 'Sign in to Zevdit Network' : 'Join Zevdit Network'}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
            {promptReason ||
              'Post text, photos, videos, polls, and quizzes together. Vote, reply in threads, and receive real-time alerts.'}
          </p>
        </div>

        <div className="mt-6 space-y-3">
          <button
            type="button"
            onClick={handleGoogle}
            disabled={loadingProvider !== null}
            className="flex min-h-11 w-full items-center justify-center gap-3 rounded-full border border-zinc-300 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-900 transition-colors hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white dark:hover:bg-zinc-800"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            <span className="whitespace-nowrap">
              {loadingProvider === 'google'
                ? 'Connecting Google…'
                : `${activeMode === 'signin' ? 'Sign in' : 'Sign up'} with Google`}
            </span>
          </button>

          <button
            type="button"
            onClick={handleApple}
            disabled={loadingProvider !== null}
            className="flex min-h-11 w-full items-center justify-center gap-3 rounded-full bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 dark:bg-white dark:text-zinc-950"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-current" aria-hidden="true">
              <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
            </svg>
            <span className="whitespace-nowrap">
              {loadingProvider === 'apple'
                ? 'Connecting Apple…'
                : `${activeMode === 'signin' ? 'Sign in' : 'Sign up'} with Apple`}
            </span>
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="mt-6 border-t border-zinc-200 pt-4 text-center text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
          {activeMode === 'signin' ? (
            <>
              New to Zevdit Network?{' '}
              <button
                type="button"
                onClick={() => {
                  setActiveMode('signup');
                  setErrorMessage(null);
                }}
                className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setActiveMode('signin');
                  setErrorMessage(null);
                }}
                className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
