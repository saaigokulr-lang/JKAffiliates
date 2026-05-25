import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase-server';
import JKStyles from '@/components/JKStyles';
import BundleManagerPanel from '@/components/BundleManagerPanel';

export const dynamic = 'force-dynamic';

export default async function AdminBundlesPage() {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) redirect('/login?redirect=/admin/bundles');

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', session.user.id)
    .maybeSingle();

  if (profile?.role !== 'admin') redirect('/admin');

  return (
    <main className="jk-root">
      <JKStyles />
      <div className="jk-page">
        <header className="jk-topbar jk-anim-in">
          <div>
            <div className="jk-brand">JK · Admin</div>
            <h1 className="jk-display jk-h1" style={{ marginTop: 14 }}>Bundle manager.</h1>
            <p className="jk-copy" style={{ marginTop: 14, maxWidth: 520 }}>
              Set which image shows as the cover card, reorder accessories within a bundle, or remove items.
            </p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10 }}>
            <Link href="/admin" className="jk-back">← Admin home</Link>
            <Link href="/bundles" target="_blank" className="jk-eyebrow" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>
              View live bundles ↗
            </Link>
          </div>
        </header>

        <section style={{ marginTop: 8 }}>
          <BundleManagerPanel ownerUserId={null} />
        </section>
      </div>
    </main>
  );
}
