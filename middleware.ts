import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

/**
 * Refresh Supabase auth cookies on every request so navigating dashboard ↔
 * store ↔ admin doesn't drop the session. Without this, the server-side
 * `createClient` in lib/supabase-server gets a stale cookie and 401s, which
 * looks to the user like "I have to log in again every time I navigate".
 *
 * Pattern lifted from Supabase's own SSR auth-helpers docs.
 */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      // getAll/setAll, not get/set/remove: a session carrying OAuth metadata
      // exceeds the 4096-byte cookie limit and gets split into numbered
      // chunks. Only the plural API can see every chunk, so the single-cookie
      // one reassembles them wrong and yields corrupt JSON.
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Touch the session — this triggers the refresh-token rotation if needed
  // and writes the new tokens back to the response cookies above.
  await supabase.auth.getUser();

  return response;
}

export const config = {
  matcher: [
    /*
     * Run on everything except static assets, image optimisation, favicon,
     * and Next's own internal endpoints.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?)$).*)',
  ],
};
