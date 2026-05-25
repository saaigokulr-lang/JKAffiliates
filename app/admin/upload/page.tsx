import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

/**
 * The bulk uploader + the full add/edit product UI live in the original
 * 1588-line DashboardClient. Rather than risk regressions by rewriting it,
 * route admins to the preserved legacy view.
 */
export default function AdminUploadRedirect() {
  redirect('/admin/full#upload');
}
