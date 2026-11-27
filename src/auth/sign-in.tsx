import { useState } from 'react';

import { signInWithApple, signInWithGoogle } from './session';

export function SignIn() {
  const [error, setError] = useState<string | null>(null);

  const signIn = async (provider: 'Apple' | 'Google', start: () => Promise<void>) => {
    setError(null);
    try {
      await start();
    } catch (e) {
      console.warn(`[auth] Sign in with ${provider} failed:`, e);
      setError('Signing in didn’t work. Please try again.');
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6 rounded-card bg-card p-8 shadow-sm">
        <div className="space-y-2">
          <h1 className="font-rounded text-large-title font-bold text-ink">Planner</h1>
          <p className="text-body text-muted">
            Your day, tasks and habits in one place, in sync with your iPhone.
          </p>
        </div>
        {error && <p className="text-footnote text-danger">{error}</p>}
        <button
          type="button"
          onClick={() => void signIn('Apple', signInWithApple)}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-black text-body font-medium text-white dark:bg-white dark:text-black"
        >
          <svg viewBox="0 0 17 20" className="h-5 w-5 fill-current" aria-hidden="true">
            <path d="M14.06 10.62c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.64.8-3.33.8-.69 0-1.75-.78-2.88-.76-1.48.02-2.85.86-3.61 2.19-1.54 2.67-.39 6.63 1.11 8.8.73 1.06 1.6 2.25 2.75 2.21 1.1-.04 1.52-.71 2.85-.71 1.33 0 1.71.71 2.88.69 1.19-.02 1.94-1.08 2.67-2.15.84-1.23 1.19-2.42 1.21-2.48-.03-.01-2.32-.89-2.35-3.55zM11.89 4.16c.61-.74 1.02-1.76.91-2.78-.88.04-1.94.59-2.57 1.32-.56.65-1.06 1.69-.93 2.69.98.08 1.98-.5 2.59-1.23z" />
          </svg>
          Sign in with Apple
        </button>
        <button
          type="button"
          onClick={() => void signIn('Google', signInWithGoogle)}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-border bg-white text-body font-medium text-[#1F1F1F] dark:border-transparent"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.11A11.99 11.99 0 0 0 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.29 14.28a7.2 7.2 0 0 1 0-4.56V6.61H1.29a12 12 0 0 0 0 10.78l4-3.11z"
            />
            <path
              fill="#EA4335"
              d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.53 11.53 0 0 0 12 0 11.99 11.99 0 0 0 1.29 6.61l4 3.11C6.23 6.88 8.88 4.77 12 4.77z"
            />
          </svg>
          Sign in with Google
        </button>
      </div>
    </main>
  );
}
