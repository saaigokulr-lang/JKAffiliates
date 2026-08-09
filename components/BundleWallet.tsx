'use client';

import { type KeyboardEvent, useState } from 'react';
import { useRouter } from 'next/navigation';

import styles from './BundleWallet.module.css';

type BundleItem = {
  name: string;
  image: string;
  category: 'DRESS' | 'FOOTWEAR' | 'ACCESSORIES';
};

type BundleWalletProps = {
  gender: 'Women' | 'Men';
  bundleName: string;
  price?: string;
  ctaLabel?: string;
  href?: string;
  items: BundleItem[];
};

export default function BundleWallet({ gender, bundleName, price, ctaLabel = 'GET THE LOOK', href, items }: BundleWalletProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeCard, setActiveCard] = useState<'dress' | 'footwear' | 'accessories' | 'extra' | 'fifth' | null>(null);
  const router = useRouter();
  const genderWalletClass = gender === 'Women' ? styles.womenWallet : styles.menWallet;

  const activeWalletClass =
    activeCard === 'dress'
      ? styles.activeDress
      : activeCard === 'footwear'
        ? styles.activeFootwear
        : activeCard === 'accessories'
          ? styles.activeAccessories
          : activeCard === 'extra'
            ? styles.activeExtra
            : activeCard === 'fifth'
              ? styles.activeFifth
              : '';

  const activateCard = (card: 'dress' | 'footwear' | 'accessories' | 'extra' | 'fifth') => {
    setIsExpanded(true);
    setActiveCard(card);
  };

  const resetInteraction = () => {
    setIsExpanded(false);
    setActiveCard(null);
  };

  const onCardKeyDown = (
    event: KeyboardEvent<HTMLDivElement>,
    card: 'dress' | 'footwear' | 'accessories' | 'extra' | 'fifth'
  ) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      activateCard(card);
    }
  };

  return (
    <div className={styles.bundleContainer}>
      <div
        className={`${styles.wallet} ${genderWalletClass} ${isExpanded ? styles.walletExpanded : ''} ${activeWalletClass}`}
        onMouseLeave={resetInteraction}
      >
        <div className={styles.walletBack} />

        <div
          className={`${styles.card} ${styles.outfitDress} ${activeCard === 'dress' ? styles.cardActive : ''}`}
          role="button"
          tabIndex={0}
          aria-label={`${items[0].name} card`}
          onMouseEnter={() => activateCard('dress')}
          onFocus={() => activateCard('dress')}
          onClick={() => activateCard('dress')}
          onTouchStart={() => activateCard('dress')}
          onPointerDown={() => activateCard('dress')}
          onKeyDown={(event) => onCardKeyDown(event, 'dress')}
        >
          <div className={styles.cardInner}>
            <div className={styles.cardTop}>
              <span className={styles.itemName}>{items[0].name}</span>
              <div className={styles.categoryTag}>{items[0].category}</div>
            </div>
            <div className={styles.cardImgContainer}>
              <img src={items[0].image} alt={items[0].name} />
            </div>
            <div className={styles.touchHint}>
              tap
            </div>
          </div>
        </div>


        <div
          className={`${styles.card} ${styles.outfitFootwear} ${activeCard === 'footwear' ? styles.cardActive : ''}`}
          role="button"
          tabIndex={0}
          aria-label={`${items[1].name} card`}
          onMouseEnter={() => activateCard('footwear')}
          onFocus={() => activateCard('footwear')}
          onClick={() => activateCard('footwear')}
          onTouchStart={() => activateCard('footwear')}
          onPointerDown={() => activateCard('footwear')}
          onKeyDown={(event) => onCardKeyDown(event, 'footwear')}
        >
          <div className={styles.cardInner}>
            <div className={styles.cardTop}>
              <span className={styles.itemName}>{items[1].name}</span>
              <div className={styles.categoryTag}>{items[1].category}</div>
            </div>
            <div className={styles.cardImgContainer}>
              <img src={items[1].image} alt={items[1].name} />
            </div>
            <div className={styles.touchHint}>
              tap
            </div>
          </div>
        </div>


        <div
          className={`${styles.card} ${styles.outfitAcc} ${activeCard === 'accessories' ? styles.cardActive : ''}`}
          role="button"
          tabIndex={0}
          aria-label={`${items[2].name} card`}
          onMouseEnter={() => activateCard('accessories')}
          onFocus={() => activateCard('accessories')}
          onClick={() => activateCard('accessories')}
          onTouchStart={() => activateCard('accessories')}
          onPointerDown={() => activateCard('accessories')}
          onKeyDown={(event) => onCardKeyDown(event, 'accessories')}
        >
          <div className={styles.cardInner}>
            <div className={styles.cardTop}>
              <span className={styles.itemName}>{items[2].name}</span>
              <div className={styles.categoryTag}>{items[2].category}</div>
            </div>
            <div className={styles.cardImgContainer}>
              <img src={items[2].image} alt={items[2].name} />
            </div>
            <div className={styles.touchHint}>
              tap
            </div>
          </div>
        </div>

        {items[3] && (
          <div
            className={`${styles.card} ${styles.outfitExtra} ${activeCard === 'extra' ? styles.cardActive : ''}`}
            role="button"
            tabIndex={0}
            aria-label={`${items[3].name} card`}
            onMouseEnter={() => activateCard('extra')}
            onFocus={() => activateCard('extra')}
            onClick={() => activateCard('extra')}
            onTouchStart={() => activateCard('extra')}
            onPointerDown={() => activateCard('extra')}
            onKeyDown={(event) => onCardKeyDown(event, 'extra')}
          >
            <div className={`${styles.cardInner} ${styles.cardInnerExtra}`}>
              <div className={styles.cardTop}>
                <span className={styles.itemName}>{items[3].name}</span>
                <div className={styles.categoryTag}>{items[3].category}</div>
              </div>
              <div className={styles.cardImgContainer}>
                <img src={items[3].image} alt={items[3].name} />
              </div>
              <div className={styles.touchHint}>
                tap
              </div>
            </div>
          </div>
        )}

        {items[4] && (
          <div
            className={`${styles.card} ${styles.outfitFifth} ${activeCard === 'fifth' ? styles.cardActive : ''}`}
            role="button"
            tabIndex={0}
            aria-label={`${items[4].name} card`}
            onMouseEnter={() => activateCard('fifth')}
            onFocus={() => activateCard('fifth')}
            onClick={() => activateCard('fifth')}
            onTouchStart={() => activateCard('fifth')}
            onPointerDown={() => activateCard('fifth')}
            onKeyDown={(event) => onCardKeyDown(event, 'fifth')}
          >
            <div className={`${styles.cardInner} ${styles.cardInnerFifth}`}>
              <div className={styles.cardTop}>
                <span className={styles.itemName}>{items[4].name}</span>
                <div className={styles.categoryTag}>{items[4].category}</div>
              </div>
              <div className={styles.cardImgContainer}>
                <img src={items[4].image} alt={items[4].name} />
              </div>
              <div className={styles.touchHint}>
                tap
              </div>
            </div>
          </div>
        )}

        <div className={styles.pocket}>
          <svg className={styles.pocketSvg} viewBox="0 0 280 160" fill="none" aria-hidden="true">
            <path d="M 0 20 C 0 10, 5 10, 10 10 C 20 10, 25 25, 40 25 L 240 25 C 255 25, 260 10, 270 10 C 275 10, 280 10, 280 20 L 280 120 C 280 155, 260 160, 240 160 L 40 160 C 20 160, 0 155, 0 120 Z" fill="currentColor" />
          </svg>

          <div className={styles.pocketContent}>
            <div className={styles.bundleLabel} style={{ color: '#111' }}>{gender} Bundle</div>
            <div className={styles.bundleName} style={{ color: '#111' }}>{bundleName}</div>
            {price ? <div className={styles.bundlePrice}>{price}</div> : null}
            <button
              className={styles.buyBundleBtn}
              type="button"
              onClick={() => router.push(href || '/bundles')}
            >
              {ctaLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
