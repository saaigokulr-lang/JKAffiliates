'use client';

import { useEffect, useRef } from 'react';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import styles from './HorizontalCollectionSection.module.css';

gsap.registerPlugin(ScrollTrigger);

type CollectionCard = {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  description: string;
};

const collectionCards: CollectionCard[] = [
  {
    id: 'dress-women',
    title: 'Dresses',
    subtitle: "Women's Edit",
    image: '/landing/sections/dress-women.png',
    description: 'Elegant silhouettes curated for daily charm and occasion moments.',
  },
  {
    id: 'dress-men',
    title: 'Dresses',
    subtitle: "Men's Edit",
    image: '/landing/sections/dress-men.png',
    description: 'Tailored essentials with clean lines and polished structure.',
  },
  {
    id: 'footwear-women',
    title: 'Footwear',
    subtitle: "Women's Edit",
    image: '/landing/sections/footwear-women.png',
    description: 'Statement pairs that balance comfort and elevated style.',
  },
  {
    id: 'footwear-men',
    title: 'Footwear',
    subtitle: "Men's Edit",
    image: '/landing/sections/footwear-men.png',
    description: 'Refined everyday shoes built for movement and confidence.',
  },
  {
    id: 'accessories-main',
    title: 'Accessories',
    subtitle: 'Signature Picks',
    image: '/landing/sections/accessories.png',
    description: 'Finish every look with details that feel intentional and premium.',
  },
  {
    id: 'bags-main',
    title: 'Bags',
    subtitle: 'Curated Classics',
    image: '/landing/sections/bags.png',
    description: 'Functional pieces with a clean editorial character.',
  },
  {
    id: 'electronics-main',
    title: 'Electronics',
    subtitle: 'Home Appliances',
    image: '/landing/sections/home-appliances.png',
    description: 'Smart home essentials and daily utility picks in one curated lane.',
  },
];

export default function HorizontalCollectionSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const track = trackRef.current;

    if (!section || !track) {
      return;
    }

    let trackWidth = 0;
    let firstCenterOffset = 0;
    let lastCenterOffset = 0;
    let travelDistance = 0;

    const refresh = () => {
      trackWidth = track.scrollWidth;

      const cards = track.querySelectorAll<HTMLElement>(`.${styles.card}`);
      const firstCard = cards[0];
      const lastCard = cards[cards.length - 1];

      if (!firstCard || !lastCard) {
        firstCenterOffset = 0;
        lastCenterOffset = 0;
        travelDistance = 0;
        return;
      }

      const viewportCenter = window.innerWidth / 2;
      const firstCardCenter = firstCard.offsetLeft + firstCard.offsetWidth / 2;
      const lastCardCenter = lastCard.offsetLeft + lastCard.offsetWidth / 2;

      firstCenterOffset = firstCardCenter - viewportCenter;
      lastCenterOffset = lastCardCenter - viewportCenter;

      const minOffset = 0;
      const maxOffset = Math.max(trackWidth - window.innerWidth, 0);

      firstCenterOffset = Math.min(Math.max(firstCenterOffset, minOffset), maxOffset);
      lastCenterOffset = Math.min(Math.max(lastCenterOffset, minOffset), maxOffset);

      travelDistance = Math.max(lastCenterOffset - firstCenterOffset, 0);
    };

    refresh();

    const ctx = gsap.context(() => {
      gsap.fromTo(
        track,
        { x: () => -firstCenterOffset },
        {
          x: () => -lastCenterOffset,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            pin: true,
            scrub: true,
            start: 'center center',
            end: () => `+=${Math.max(travelDistance, 1)}`,
            invalidateOnRefresh: true,
          },
        },
      );
    }, section);

    ScrollTrigger.addEventListener('refreshInit', refresh);

    return () => {
      ScrollTrigger.removeEventListener('refreshInit', refresh);
      ctx.revert();
    };
  }, []);

  return (
    <section ref={sectionRef} className={styles.section} aria-label="The Collection">
      <div className={styles.header}>
        <h2 className={styles.title}>The Collection</h2>
        <p className={styles.subtitle}>Side-to-side curated looks.</p>
      </div>

      <div className={styles.viewport}>
        <div className={styles.scrollArea}>
          <div ref={trackRef} className={styles.track}>
            {collectionCards.map((card) => {
              return (
                <article key={card.id} className={styles.card}>
                  <div className={styles.imageShell}>
                    <img src={card.image} alt={`${card.subtitle} ${card.title}`} className={styles.cardImage} />
                  </div>
                  <div className={styles.cardInfo}>
                    <p className={styles.cardKicker}>{card.title}</p>
                    <h3 className={styles.cardHeading}>{card.subtitle}</h3>
                    <p className={styles.cardDescription}>{card.description}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
