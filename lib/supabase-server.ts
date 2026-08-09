import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      // getAll/setAll, not get/set/remove: a session carrying OAuth metadata
      // exceeds the 4096-byte cookie limit and gets split into numbered
      // chunks. Only the plural API can see every chunk, so the single-cookie
      // one reassembles them wrong and yields corrupt JSON.
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Called from a Server Component — safe to ignore, the middleware
            // is what refreshes the session.
          }
        },
      },
    }
  )
}
