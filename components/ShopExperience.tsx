"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

const collections = [
  {
    name: "Women / New season",
    description: "Fluid silhouettes, soft tailoring, and warm evening layers.",
    price: "From $48",
  },
  {
    name: "Men / Daily uniform",
    description: "Utility pieces, clean lines, and durable finishes.",
    price: "From $36",
  },
  {
    name: "Accessories / Carry system",
    description: "Small objects and structured add-ons that finish the look.",
    price: "From $18",
  },
];

export function ShopExperience() {
  const router = useRouter();

  const handleLogout = () => {
    document.cookie = "store_access=; path=/; max-age=0; samesite=lax";
    router.push("/");
  };

  return (
    <main className="min-h-screen bg-[#f5f0e8] text-[#171312]">
      <section className="mx-auto w-full max-w-7xl px-6 py-6 sm:px-8 lg:px-10">
        <div className="rounded-[2rem] border border-black/10 bg-white/70 p-6 shadow-[0_30px_100px_rgba(24,18,13,0.14)] backdrop-blur-lg sm:p-8">
          <div className="flex flex-col gap-6 border-b border-black/10 pb-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-[0.68rem] uppercase tracking-[0.45em] text-black/45">Post-login shop</p>
              <h1 className="mt-3 text-[clamp(2.4rem,5vw,4.8rem)] leading-[0.92] font-semibold tracking-[-0.08em]">Your storefront is now open.</h1>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-black/60">This is the shopping floor that appears after login. It keeps the landing page separate while still feeling like the same brand world.</p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link href="/" className="rounded-full border border-black/10 bg-white px-5 py-3 text-sm font-medium text-black/65 transition hover:border-black/20 hover:text-black">
                Landing
              </Link>
              <button type="button" onClick={handleLogout} className="rounded-full bg-[#171312] px-5 py-3 text-sm font-medium text-white transition hover:bg-black">
                Log out
              </button>
            </div>
          </div>

          <div className="mt-8 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="rounded-[1.8rem] border border-black/10 bg-[linear-gradient(140deg,#171312,#43352f_55%,#9f7a5f)] p-6 text-white sm:p-8">
              <p className="text-[0.68rem] uppercase tracking-[0.45em] text-white/55">Featured edit</p>
              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                {collections.map((item) => (
                  <article key={item.name} className="rounded-[1.4rem] border border-white/15 bg-white/8 p-4 backdrop-blur-sm">
                    <p className="text-[0.65rem] uppercase tracking-[0.4em] text-white/55">{item.price}</p>
                    <h2 className="mt-3 text-lg font-medium tracking-[-0.03em]">{item.name}</h2>
                    <p className="mt-2 text-sm leading-6 text-white/72">{item.description}</p>
                  </article>
                ))}
              </div>
            </div>

            <aside className="grid gap-4">
              <div className="rounded-[1.8rem] border border-black/10 bg-[#f7f1eb] p-5">
                <p className="text-[0.65rem] uppercase tracking-[0.4em] text-black/45">Shop controls</p>
                <div className="mt-4 space-y-3 text-sm text-black/65">
                  <p>Curated categories are ready for browsing.</p>
                  <p>Login state is stored locally for the gated flow.</p>
                </div>
              </div>
              <div className="rounded-[1.8rem] border border-black/10 bg-[#171312] p-5 text-white">
                <p className="text-[0.65rem] uppercase tracking-[0.4em] text-white/55">Quick links</p>
                <div className="mt-4 grid gap-3 text-sm">
                  <Link href="/login?next=/" className="rounded-full border border-white/10 px-4 py-3 text-white/80 transition hover:bg-white/10 hover:text-white">
                    Return to login
                  </Link>
                  <Link href="/" className="rounded-full border border-white/10 px-4 py-3 text-white/80 transition hover:bg-white/10 hover:text-white">
                    Reopen landing
                  </Link>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </main>
  );
}