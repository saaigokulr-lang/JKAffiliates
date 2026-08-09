import BundleWallet from './BundleWallet';
import styles from './BundleSection.module.css';

function bundleHref(bundleName: string) {
  return `/bundles?look=${encodeURIComponent(bundleName.toLowerCase().trim().replace(/[\u2018\u2019']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''))}`;
}

const womenBundles = [
  {
    bundleName: 'Chic Dress',
    items: [
      { name: 'Chic Dress', image: '/landing/sections/women-chic-bundle1/dress.jpg', category: 'DRESS' as const },
      { name: 'Heels', image: '/landing/sections/women-chic-bundle1/shoes.jpg', category: 'FOOTWEAR' as const },
      { name: 'Hand Bag', image: '/landing/sections/women-chic-bundle1/bag.jpg', category: 'ACCESSORIES' as const },
    ] as const,
    ctaLabel: 'get yourself stunned!',
  },
  {
    bundleName: 'Ethnic Wear',
    items: [
      { name: 'Ethnic Dress', image: '/landing/sections/women-ethnic-bundle2/dress.jpg', category: 'DRESS' as const },
      { name: 'Matching Pants', image: '/landing/sections/women-ethnic-bundle2/pants.jpg', category: 'DRESS' as const },
      { name: 'Sandals', image: '/landing/sections/women-ethnic-bundle2/sandals.jpg', category: 'FOOTWEAR' as const },
    ] as const,
    ctaLabel: 'get yourself stunned!',
  },
  {
    bundleName: 'Traditional Vibes',
    items: [
      { name: 'Saree', image: '/landing/sections/women-traditional-bundle3/saree.png', category: 'DRESS' as const },
      { name: 'Sandals', image: '/landing/sections/women-traditional-bundle3/sandals.png', category: 'FOOTWEAR' as const },
      { name: 'Bangles', image: '/landing/sections/women-traditional-bundle3/bangles.jpg', category: 'ACCESSORIES' as const },
    ] as const,
    ctaLabel: 'get yourself stunned!',
  },
] as const;

const menBundles = [
  {
    bundleName: 'Formal Signature',
    items: [
      { name: 'Formal Shirt', image: '/landing/sections/men-formal-bundle1/dress.png', category: 'DRESS' as const },
      { name: 'Leather Belt', image: '/landing/sections/men-formal-bundle1/belt.png', category: 'ACCESSORIES' as const },
      { name: 'Classic Watch', image: '/landing/sections/men-formal-bundle1/watch.jpg', category: 'ACCESSORIES' as const },
    ] as const,
    ctaLabel: 'get yourself stunned!',
  },
  {
    bundleName: 'Casual Date Wear',
    items: [
      { name: 'Casual Fit', image: '/landing/sections/men-casual-bundle2/dress.png', category: 'DRESS' as const },
      { name: 'Layer Jacket', image: '/landing/sections/men-casual-bundle2/jacket.png', category: 'DRESS' as const },
      { name: 'Chain Accessory', image: '/landing/sections/men-casual-bundle2/chain.png', category: 'ACCESSORIES' as const },
    ] as const,
    ctaLabel: 'get yourself stunned!',
  },
  {
    bundleName: 'Comfortable Streetwear',
    items: [
      { name: 'Streetwear Fit', image: '/landing/sections/men-street-bundle3/dress.png', category: 'DRESS' as const },
      { name: 'Comfort Shoes', image: '/landing/sections/men-street-bundle3/shoes.png', category: 'FOOTWEAR' as const },
      { name: 'Daily Accessories', image: '/landing/sections/men-street-bundle3/accesories.png', category: 'ACCESSORIES' as const },
    ] as const,
    ctaLabel: 'get yourself stunned!',
  },
] as const;

export default function BundleSection() {
  return (
    <section className={styles.bundleSection}>
      <div className={styles.inner}>
        <h2 className={styles.title}>
          THE COMPLETE LOOK{' '}
          <span style={{ fontStyle: 'italic', fontWeight: 500, letterSpacing: '0.04em' }}>WITH</span>{' '}
          BUNDLES
        </h2>

        <div className={styles.groupWrap}>
          <h3 className={styles.groupTitle}>Women</h3>
          <div className={styles.bundleGrid}>
            {womenBundles.map((bundle) => (
              <BundleWallet
                key={`women-${bundle.bundleName}`}
                gender="Women"
                bundleName={bundle.bundleName}
                ctaLabel={bundle.ctaLabel}
                href={bundleHref(bundle.bundleName)}
                items={[...bundle.items] as [
                  (typeof bundle.items)[number],
                  (typeof bundle.items)[number],
                  (typeof bundle.items)[number],
                ]}
              />
            ))}
          </div>
        </div>

        <div className={styles.groupWrap}>
          <h3 className={styles.groupTitle}>Men</h3>
          <div className={styles.bundleGrid}>
            {menBundles.map((bundle) => (
              <BundleWallet
                key={`men-${bundle.bundleName}`}
                gender="Men"
                bundleName={bundle.bundleName}
                ctaLabel={bundle.ctaLabel}
                href={bundleHref(bundle.bundleName)}
                items={[...bundle.items] as [
                  (typeof bundle.items)[number],
                  (typeof bundle.items)[number],
                  (typeof bundle.items)[number],
                ]}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
