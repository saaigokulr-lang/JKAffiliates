import StaticBundlePage, { type StaticBundleItem } from '@/components/StaticBundlePage';

const bundleItems: StaticBundleItem[] = [
  { name: 'Silk Maxi', category: 'Dress', image: '/legacy-hero/main%20pose.png', price: '₹3,999', href: '/shop', source: 'Amazon' },
  { name: 'Strappy Heels', category: 'Footwear', image: '/legacy-hero/shoe.jpg', price: '₹1,899', href: '/shop', source: 'Flipkart' },
  { name: 'Clutch', category: 'Accessory', image: '/hero/Bag.jpg', price: '₹1,299', href: '/shop', source: 'Nykaa' },
];

export default function GlowGoNightOutPage() {
  return (
    <StaticBundlePage
      title="Glow & Go Night Out"
      badge="Men Bundle"
      description="A night-out edit using the silk maxi, heels, and clutch shown in the legacy card."
      heroImage="/legacy-hero/main%20pose.png"
      items={bundleItems}
    />
  );
}