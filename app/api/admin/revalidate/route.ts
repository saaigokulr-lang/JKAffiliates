import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const paths = Array.isArray(body?.paths) ? body.paths.filter((path: unknown): path is string => typeof path === 'string' && path.length > 0) : [];

    for (const path of new Set<string>(paths)) {
      revalidatePath(path);
    }

    return NextResponse.json({ success: true, revalidated: [...new Set(paths)] });
  } catch (error) {
    return NextResponse.json({ error: 'Unable to revalidate paths' }, { status: 500 });
  }
}