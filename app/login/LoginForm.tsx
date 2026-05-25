'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, useState } from 'react';

function normalizeRedirect(value: string | null) {
  if (!value || !value.startsWith('/')) {
    return '/';
  }

  return value;
}

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);

  const redirectPath = normalizeRedirect(searchParams.get('redirect') || searchParams.get('next'));

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);

    document.cookie = 'store_access=1; path=/; max-age=2592000; samesite=lax';
    router.push(redirectPath);
  };

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,#fff8f0_0%,#f5f0e8_48%,#e9dfd4_100%)] px-6 py-6 text-[#171312] sm:px-8 lg:px-10">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-6xl items-stretch">
        <div className="grid w-full gap-6 rounded-[2rem] border border-black/10 bg-white/55 p-5 shadow-[0_30px_100px_rgba(24,18,13,0.14)] backdrop-blur-lg lg:grid-cols-[0.95fr_1.05fr] lg:p-6">
          <section className="relative overflow-hidden rounded-[1.6rem] bg-[#171312] p-8 text-white sm:p-10">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.18),transparent_35%),linear-gradient(140deg,rgba(255,255,255,0.08),transparent_55%)]" />
            <div className="relative z-10 flex h-full flex-col justify-between gap-10">
              <div>
                <p className="text-[0.68rem] uppercase tracking-[0.45em] text-white/55">Access gate</p>
                <h1 className="mt-5 max-w-md text-[clamp(3rem,6vw,5.5rem)] leading-[0.9] font-semibold tracking-[-0.08em]">Login to continue into the shop.</h1>
              </div>
              <div className="max-w-md space-y-4 text-sm leading-7 text-white/72">
                <p>The landing page stays open to new visitors. This form sets a local access cookie and moves you into the shopping floor.</p>
                <p>Use any email and password for this demo flow.</p>
              </div>
            </div>
          </section>

          <section className="rounded-[1.6rem] border border-black/10 bg-white/72 p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[0.68rem] uppercase tracking-[0.45em] text-black/45">Welcome back</p>
                <h2 className="mt-3 text-3xl font-semibold tracking-[-0.06em]">Enter your details</h2>
              </div>
              <Link href="/landing" className="text-sm text-black/55 underline-offset-4 hover:text-black hover:underline">
                Back to landing
              </Link>
            </div>

            <form onSubmit={handleSubmit} className="mt-8 space-y-4">
              <label className="block space-y-2 text-sm font-medium text-black/70">
                <span>Email</span>
                <input
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3 outline-none transition placeholder:text-black/30 focus:border-black/30"
                />
              </label>

              <label className="block space-y-2 text-sm font-medium text-black/70">
                <span>Password</span>
                <input
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3 outline-none transition placeholder:text-black/30 focus:border-black/30"
                />
              </label>

              <button
                type="submit"
                disabled={pending}
                className="mt-2 inline-flex w-full items-center justify-center rounded-full bg-[#171312] px-5 py-3.5 text-sm font-medium text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-70"
              >
                {pending ? 'Redirecting...' : 'Login and continue'}
              </button>
            </form>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-black/10 bg-[#f7f1eb] p-4">
                <p className="text-[0.68rem] uppercase tracking-[0.4em] text-black/45">Next</p>
                <p className="mt-2 text-sm leading-6 text-black/65">You will be routed to the requested destination after the cookie is stored.</p>
              </div>
              <div className="rounded-2xl border border-black/10 bg-[#f7f1eb] p-4">
                <p className="text-[0.68rem] uppercase tracking-[0.4em] text-black/45">Mode</p>
                <p className="mt-2 text-sm leading-6 text-black/65">The landing selector can still be changed before login.</p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}