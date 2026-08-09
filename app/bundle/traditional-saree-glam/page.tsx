import StaticBundlePage, { type StaticBundleItem } from '@/components/StaticBundlePage';

const bundleItems: StaticBundleItem[] = [
  { name: 'Saree Drape', category: 'Dress', image: '/bundles/bundle 3/mainposesaree.jpg', price: '₹3,499', href: '/shop', source: 'Myntra' },
  { name: 'Embellished Heels', category: 'Footwear', image: '/bundles/bundle 3/Heel side view.jpg', price: '₹2,199', href: '/shop', source: 'Amazon' },
  { name: 'Statement Cuff', category: 'Accessory', image: '/bundles/bundle 3/hand accesories.jpg', price: '₹799', href: '/shop', source: 'Ajio' },
  { name: 'Pearl Drop Earrings', category: 'Accessory', image: '/bundles/bundle 3/earrings.jpg', price: '₹999', href: '/shop', source: 'Nykaa' },
];

export default function TraditionalSareeGlamPage() {
  return (
    <StaticBundlePage
      title="Traditional Saree Glam"
      badge="Women Bundle"
      description="A festive look centered on the saree drape, embellished heels, and statement jewelry."
      heroImage="/bundles/bundle 3/mainposesaree.jpg"
      items={bundleItems}
    />
  );
}