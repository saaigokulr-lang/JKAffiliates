import StaticBundlePage, { type StaticBundleItem } from '@/components/StaticBundlePage';

const bundleItems: StaticBundleItem[] = [
  { name: 'Bodycon', category: 'Dress', image: '/bundles/bundle 2/modal dress/mainpose.png', price: '₹2,999', href: '/shop', source: 'Myntra' },
  { name: 'Strappy Heels', category: 'Footwear', image: '/bundles/bundle 2/heels/heel main.jpg', price: '₹1,799', href: '/shop', source: 'Myntra' },
  { name: 'Choker', category: 'Accessory', image: '/bundles/bundle 2/acessories/chokker.jpg', price: '₹499', href: '/shop', source: 'Amazon' },
  { name: 'Dragon Ear Cuff', category: 'Accessory', image: '/bundles/bundle 2/acessories/dragon Earcuff.jpg', price: '₹699', href: '/shop', source: 'Amazon' },
];

export default function DarkLuxeNightOutPage() {
  return (
    <StaticBundlePage
      title="Dark Luxe Night Out"
      badge="Women Bundle"
      description="A sharp evening edit built from the bodycon, strappy heels, and jewelry accents shown in the card."
      heroImage="/bundles/bundle 2/modal dress/mainpose.png"
      items={bundleItems}
    />
  );
}