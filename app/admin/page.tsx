import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase-server';
import JKStyles from '@/components/JKStyles';

export const dynamic = 'force-dynamic';

const TILES = [
  {
    href: '/admin/upload',
    num: '01',
    title: 'Upload collections',
    desc: 'Bulk-import products via Excel/CSV, or add one at a time. The original add/edit flow lives here.',
    cta: 'Open uploader',
  },
  {
    href: '/admin/pending',
    num: '02',
    title: 'Approve collections',
    desc: 'Review bundles submitted by designers & stylists. Approve to push live, or reject with a note.',
    cta: 'Review queue',
  },
  {
    href: '/admin/manage',
    num: '03',
    title: 'Manage by category',
    desc: 'Every product as a small image card, grouped by category. Edit or remove right from the card.',
    cta: 'Open library',
  },
  {
    href: '/admin/remove',
    num: '04',
    title: 'Remove a collection',
    desc: 'Bulk-delete a bundle or an individual dress. Search, multi-select, and clear out the catalogue.',
    cta: 'Remove items',
  },
  {
    href: '/admin/admins',
    num: '05',
    title: 'Manage admins & users',
    desc: 'Promote anyone to admin in one click, demote, or change role to designer / stylist / shopper.',
    cta: 'Open user manager',
  },
  {
    href: '/admin/bundles',
    num: '06',
    title: 'Manage bundle covers',
    desc: 'Set which image shows first on every bundle card. Reorder or remove accessories within a bundle.',
    cta: 'Open bundle manager',
  },
];

export default async function AdminLanding() {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) redirect('/login?redirect=/admin');

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name, email')
    .eq('id', session.user.id)
    .maybeSingle();

  if (profile?.role !== 'admin') {
    // If no admin exists at all, route to the bootstrap claim page rather
    // than a dead-end "ask an admin" screen.
    const { count: adminCount } = await supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .eq('role', 'admin');
    if ((adminCount ?? 0) === 0) {
      redirect('/admin/admins');
    }
    return (
      <main className="jk-root">
        <JKStyles />
        <div className="jk-page" style={{ alignItems: 'center', justifyContent: 'center' }}>
          <div className="jk-card" style={{ maxWidth: 460, textAlign: 'center' }}>
            <div className="jk-eyebrow">Not authorised</div>
            <h2 className="jk-display jk-h2" style={{ marginTop: 14, fontStyle: 'italic' }}>Admins only.</h2>
            <p className="jk-copy" style={{ margin: '16px auto 22px' }}>
              Your account is signed in as <code>{profile?.role || 'shopper'}</code>. Ask an existing admin to promote you from <Link href="/admin/admins" style={{ color: 'var(--ink)', textDecoration: 'underline', textUnderlineOffset: 3 }}>the user manager</Link>.
            </p>
            <Link href="/" className="jk-btn-ghost">Back to store</Link>
          </div>
        </div>
      </main>
    );
  }

  const { data: analyticsArray } = await supabase.from('analytics').select('event_type');
  const { count: productCount } = await supabase
    .from('products')
    .select('*', { count: 'exact', head: true });
  const { count: pendingCount } = await supabase
    .from('products')
    .select('*', { count: 'exact', head: true })
    .eq('submission_status', 'pending');

  let totalViews = 0;
  let totalClicks = 0;
  analyticsArray?.forEach((a: { event_type: string }) => {
    if (a.event_type === 'page_view') totalViews++;
    if (a.event_type === 'buy_click') totalClicks++;
  });
  const ctr = totalViews > 0 ? ((totalClicks / totalViews) * 100).toFixed(1) : '0.0';

  return (
    <main className="jk-root">
      <JKStyles />
      <div className="jk-page">
        <header className="jk-topbar jk-anim-in">
          <div>
            <div className="jk-brand">JK · Admin command centre</div>
            <h1 className="jk-display jk-h1" style={{ marginTop: 14 }}>What needs doing?</h1>
            <p className="jk-copy" style={{ marginTop: 14, maxWidth: 560 }}>
              Pick an action. The original add-products dashboard is preserved as the uploader, untouched.
            </p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
            <span className="jk-eyebrow">{profile?.email}</span>
            <form action="/auth/signout" method="post">
              <button className="jk-back" type="submit">Sign out</button>
            </form>
            <Link href="/admin/full" className="jk-eyebrow" style={{ textDecoration: 'underline', textUnderlineOffset: 3, marginTop: 6 }}>
              Open legacy admin →
            </Link>
          </div>
        </header>

        <section className="jk-grid-3 jk-anim-up" style={{ marginTop: 4 }}>
          <div className="jk-card">
            <div className="jk-eyebrow">Products in catalogue</div>
            <div className="jk-display jk-h2" style={{ marginTop: 10, fontStyle: 'italic' }}>{productCount ?? 0}</div>
          </div>
          <div className="jk-card">
            <div className="jk-eyebrow">Pending review</div>
            <div className="jk-display jk-h2" style={{ marginTop: 10, fontStyle: 'italic' }}>{pendingCount ?? 0}</div>
            <p className="jk-copy" style={{ marginTop: 8, fontSize: 12 }}>
              {pendingCount && pendingCount > 0 ? 'Tap "Approve collections" to clear the queue.' : 'Nothing waiting on you.'}
            </p>
          </div>
          <div className="jk-card">
            <div className="jk-eyebrow">Click-through rate</div>
            <div className="jk-display jk-h2" style={{ marginTop: 10, fontStyle: 'italic' }}>{ctr}%</div>
            <p className="jk-copy" style={{ marginTop: 8, fontSize: 12 }}>{totalClicks} clicks on {totalViews} views.</p>
          </div>
        </section>

        <section style={{ marginTop: 24 }}>
          <div className="jk-eyebrow" style={{ marginBottom: 18 }}>Actions</div>
          <div className="jk-grid-2">
            {TILES.map((tile) => (
              <Link
                key={tile.href}
                href={tile.href}
                className="jk-card"
                style={{ display: 'block', textDecoration: 'none', color: 'var(--ink)' }}
              >
                <div className="jk-eyebrow" style={{ opacity: 0.6 }}>{tile.num}</div>
                <h3 className="jk-display jk-h3" style={{ marginTop: 10, fontStyle: 'italic' }}>{tile.title}</h3>
                <p className="jk-copy" style={{ marginTop: 12 }}>{tile.desc}</p>
                <div className="jk-eyebrow" style={{ marginTop: 18, color: 'var(--ink)' }}>
                  {tile.cta} →
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
