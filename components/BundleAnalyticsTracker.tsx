'use client';

import { useEffect } from 'react';

type BundleAnalyticsTrackerProps = {
  productId: string;
};

export default function BundleAnalyticsTracker({ productId }: BundleAnalyticsTrackerProps) {
  useEffect(() => {
    fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId, eventType: 'bundle_view', source: 'bundle_page' }),
    }).catch(() => {});
  }, [productId]);

  return null;
}