import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

// Legacy /store/jk redirects to the real JK Affiliates creator store
export default function JKStoreLegacyRedirect() {
  redirect('/store/91f535b5-5721-4203-8aa6-ddcb95de5d1c');
}
