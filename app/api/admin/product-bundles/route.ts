import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin-server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const mainProductId = typeof body?.mainProductId === 'string' ? body.mainProductId : '';
    const enabled = Boolean(body?.enabled);
    const accessoryIds = Array.isArray(body?.accessoryIds)
      ? body.accessoryIds.filter((value: unknown): value is string => typeof value === 'string' && value.length > 0)
      : [];

    if (!mainProductId) {
      return NextResponse.json({ error: 'Missing mainProductId' }, { status: 400 });
    }

    const adminSupabase = createAdminClient();
    const supabase = adminSupabase ?? (await createClient());

    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (!adminSupabase && (sessionError || !sessionData.session)) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { error: deleteError } = await supabase
      .from('product_bundles')
      .delete()
      .eq('main_product_id', mainProductId);

    if (deleteError) {
      return NextResponse.json({ error: deleteError.message }, { status: 400 });
    }

    if (enabled) {
      const rows = Array.from(new Set(accessoryIds))
        .filter((id) => id !== mainProductId)
        .map((accessoryProductId) => ({ main_product_id: mainProductId, accessory_product_id: accessoryProductId }));

      if (rows.length > 0) {
        const { error: insertError } = await supabase.from('product_bundles').insert(rows);
        if (insertError) {
          return NextResponse.json({ error: insertError.message }, { status: 400 });
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to save bundle relations' }, { status: 500 });
  }
}
