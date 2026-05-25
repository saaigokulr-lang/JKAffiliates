import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

/**
 * Auth callback handler.
 *
 * Supabase email-confirmation links and OAuth providers redirect the browser
 * here with a `code` (PKCE) or `token_hash` + `type` (legacy magic-link).
 * We exchange that for a real session cookie, then bounce the user to `next`
 * (defaults to "/"). Without this route, email-confirmation links and OAuth
 * sign-ins never actually log the user in.
 */
export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const tokenHash = requestUrl.searchParams.get('token_hash');
  const type = requestUrl.searchParams.get('type') as
    | 'signup'
    | 'magiclink'
    | 'recovery'
    | 'invite'
    | 'email_change'
    | null;
  const next = requestUrl.searchParams.get('next') || '/';

  const supabase = await createClient();

  // PKCE flow (Google OAuth, modern email confirmation)
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(
        `${requestUrl.origin}/login?auth_error=${encodeURIComponent(error.message)}`
      );
    }
  } else if (tokenHash && type) {
    // Legacy magic-link / email-OTP flow
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (error) {
      return NextResponse.redirect(
        `${requestUrl.origin}/login?auth_error=${encodeURIComponent(error.message)}`
      );
    }
  } else {
    return NextResponse.redirect(
      `${requestUrl.origin}/login?auth_error=${encodeURIComponent('Missing auth code')}`
    );
  }

  return NextResponse.redirect(`${requestUrl.origin}${next}`);
}
