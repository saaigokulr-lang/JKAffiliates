import StaticBundlePage, { type StaticBundleItem } from '@/components/StaticBundlePage';

const bundleItems: StaticBundleItem[] = [
  {
    name: 'Main Look',
    category: 'Dress',
    image: '/bundles/bundle 4/main look.jpg',
    price: '₹4,999',
    href: '/bundles?look=biker-outfit-vibe',
    source: 'Bundle',
  },
  {
    name: 'Leather Jacket',
    category: 'Layer',
    image: '/bundles/bundle 4/jacket.png',
    price: '₹2,499',
    href: '/shop',
    source: 'Shop',
  },
  {
    name: 'Chain Detail',
    category: 'Accessory',
    image: '/bundles/bundle 4/chain.png',
    price: '₹799',
    href: '/shop',
    source: 'Shop',
  },
  {
    name: 'Biker Pants',
    category: 'Bottom',
    image: '/bundles/bundle 4/pants.jpg',
    price: '₹1,999',
    href: '/shop',
    source: 'Shop',
  },
  {
    name: 'Boots',
    category: 'Footwear',
    image: '/bundles/bundle 4/shoe.jpg',
    price: '₹3,499',
    href: '/shop',
    source: 'Shop',
  },
];

export default function BikerOutfitBundlePage() {
  return (
    <StaticBundlePage
      title="Biker Outfit Vibe"
      badge="Men Bundle"
      description="A harder-edged street look built around the jacket, chain detail, biker pants, and boots already shown in the card."
      heroImage="/bundles/bundle 4/main look.jpg"
      items={bundleItems}
    />
  );
}