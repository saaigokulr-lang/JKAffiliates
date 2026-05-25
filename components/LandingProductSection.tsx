'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { motion, useSpring } from 'motion/react';
import { useInView } from 'react-intersection-observer';

import ScrollReveal from '@/components/ScrollReveal';
import TiltedCard from '@/components/TiltedCard';

import styles from './LandingProductSection.module.css';

type ProductCategory = {
  id: string;
  title: string;
  emoji: string;
  cards: Array<{
    id: string;
    image: string;
    caption: string;
    subtitle?: string;
  }>;
};

const productCategories: ProductCategory[] = [
  {
    id: 'dress',
    title: 'DRESSES',
    emoji: '👗',
    cards: [
      {
        id: 'dress-women',
        image: '/landing/sections/dress-women.png',
        caption: 'Women dress picks',
        subtitle: "Women's",
      },
      {
        id: 'dress-men',
        image: '/landing/sections/dress-men.png',
        caption: 'Men dress picks',
        subtitle: "Men's",
      },
    ],
  },
  {
    id: 'footwear',
    title: 'FOOTWEARS',
    emoji: '👟',
    cards: [
      {
        id: 'footwear-women',
        image: '/landing/sections/footwear-women.png',
        caption: 'Women footwear picks',
        subtitle: "Women's",
      },
      {
        id: 'footwear-men',
        image: '/landing/sections/footwear-men.png',
        caption: 'Men footwear picks',
        subtitle: "Men's",
      },
    ],
  },
  {
    id: 'accessories',
    title: 'ACCESSORIES',
    emoji: '💎',
    cards: [
      {
        id: 'accessories-main',
        image: '/landing/sections/accessories.png',
        caption: 'Complete your look with unique accessories',
      },
    ],
  },
  {
    id: 'bags',
    title: 'BAGS',
    emoji: '👜',
    cards: [
      {
        id: 'bags-main',
        image: '/landing/sections/bags.png',
        caption: 'Carry your essentials in style',
      },
    ],
  },
  {
    id: 'facial-products',
    title: 'FACIAL PRODUCTS',
    emoji: '🧴',
    cards: [
      {
        id: 'facial-main',
        image: '/landing/sections/facial-products.png',
        caption: 'Rejuvenate your skin with facial care picks',
      },
    ],
  },
  {
    id: 'home-appliances',
    title: 'HOME APPLIANCES',
    emoji: '🏠',
    cards: [
      {
        id: 'home-main',
        image: '/landing/sections/home-appliances.png',
        caption: 'Modernize your home with smart appliances',
      },
    ],
  },
];

const backgroundBubbles = [
  { id: 'b1', size: 360, top: '8%', left: '-4%', delay: '0s', duration: '18s' },
  { id: 'b2', size: 280, top: '20%', right: '-3%', delay: '2.5s', duration: '22s' },
  { id: 'b3', size: 250, top: '42%', left: '6%', delay: '1s', duration: '20s' },
  { id: 'b4', size: 320, top: '58%', right: '8%', delay: '3.2s', duration: '24s' },
  { id: 'b5', size: 230, top: '76%', left: '18%', delay: '1.8s', duration: '19s' },
  { id: 'b6', size: 300, top: '84%', right: '-6%', delay: '4s', duration: '23s' },
];

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function CategoryItem({
  category,
  index,
  registerCategoryRef,
}: {
  category: ProductCategory;
  index: number;
  registerCategoryRef: (id: string, node: HTMLDivElement | null) => void;
}) {
  const [inViewRef, inView] = useInView({
    triggerOnce: true,
    threshold: 0.2,
  });

  const delay = Math.min(index * 0.08, 0.45);

  return (
    <motion.div
      ref={(node) => {
        inViewRef(node);
        registerCategoryRef(category.id, node);
      }}
      data-category-id={category.id}
      className={styles.categoryItem}
      initial={{ opacity: 0, x: -70 }}
      animate={inView ? { opacity: 1, x: 0 } : { opacity: 0, x: -70 }}
      transition={{ duration: 0.82, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      <ScrollReveal
        baseOpacity={0.22}
        enableBlur={false}
        baseRotation={3.5}
        blurStrength={0}
        rotationEnd="center center"
        wordAnimationEnd="center center"
        containerClassName={styles.sectionTitleReveal}
        textClassName={styles.sectionTitle}
      >
        {category.title}
      </ScrollReveal>
      <div className={styles.cardsArea} data-card-anchor="true">
        <div className={category.cards.length > 1 ? styles.dualCards : styles.singleCard}>
          {category.cards.map((card) => {
            const isDual = category.cards.length > 1;

            return (
              <div key={card.id} className={styles.cardUnit}>
                <div className={styles.cardWrap}>
                  <TiltedCard
                    imageSrc={card.image}
                    altText={card.subtitle ? `${category.title} ${card.subtitle}` : category.title}
                    captionText={card.caption}
                    containerHeight={isDual ? '300px' : '400px'}
                    containerWidth={isDual ? '300px' : '400px'}
                    imageHeight={isDual ? '300px' : '400px'}
                    imageWidth={isDual ? '300px' : '400px'}
                    showMobileWarning={false}
                    showTooltip
                  />
                  <div className={styles.cardLabel}>
                    <span>{card.subtitle || category.title}</span>
                    <span className={styles.cardArrow}>→</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}

export default function LandingProductSection() {
  const categoryRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const findHeaderWrapRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLSpanElement | null>(null);
  const charRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const [charCenters, setCharCenters] = useState<number[]>([]);
  const [titleTextWidth, setTitleTextWidth] = useState(320);
  const [bubbleCenter, setBubbleCenter] = useState(0);
  const [bubbleLineY, setBubbleLineY] = useState(140);
  const [bubbleTargetX, setBubbleTargetX] = useState(0);
  const [bubbleText, setBubbleText] = useState('Collection');
  const [hasMovementStarted, setHasMovementStarted] = useState(false);

  const titleChars = useMemo(() => Array.from('The'), []);
  const bubbleWidth = 198;
  const isThingBubble = false;
  const startTarget = Math.round(titleTextWidth + 22);
  const endTarget = -Math.round(bubbleWidth * 0.95);
  const travelDistance = endTarget - startTarget;

  const bubbleX = useSpring(startTarget, {
    stiffness: 110,
    damping: 20,
    mass: 0.75,
  });

  useEffect(() => {
    bubbleX.set(bubbleTargetX);
  }, [bubbleTargetX, bubbleX]);

  useEffect(() => {
    const unsubscribe = bubbleX.on('change', (value) => {
      setBubbleCenter(value + bubbleWidth / 2);
    });

    return () => {
      unsubscribe();
    };
  }, [bubbleX]);

  useEffect(() => {
    const recalculateTitleMetrics = () => {
      if (!titleRef.current) {
        return;
      }

      const centers = titleChars.map((_, index) => {
        const node = charRefs.current[index];
        if (!node) {
          return 0;
        }

        return node.offsetLeft + node.offsetWidth / 2;
      });

      setCharCenters(centers);

      if (titleRef.current) {
        setTitleTextWidth(titleRef.current.offsetWidth);
      }

      if (findHeaderWrapRef.current) {
        const headerRect = findHeaderWrapRef.current.getBoundingClientRect();
        setBubbleLineY(headerRect.top + headerRect.height * 0.5);
      }
    };

    recalculateTitleMetrics();
    window.addEventListener('resize', recalculateTitleMetrics);

    return () => {
      window.removeEventListener('resize', recalculateTitleMetrics);
    };
  }, [titleChars]);

  useEffect(() => {
    if (!hasMovementStarted) {
      setBubbleTargetX(startTarget);
    }
  }, [hasMovementStarted, startTarget]);

  const getCharStyle = (index: number, character: string): React.CSSProperties => {
    if (character === ' ') {
      return {};
    }

    const center = charCenters[index] ?? 0;
    const influenceRadius = bubbleWidth * 0.82;
    const distance = Math.abs(center - bubbleCenter);
    const linear = Math.max(0, 1 - distance / influenceRadius);
    const influence = linear * linear * (3 - 2 * linear);
    const translateY = influence * 30;
    const scale = 1 - influence * 0.24;
    const opacity = 1 - influence * 0.92;

    return {
      transform: `translateY(${translateY.toFixed(2)}px) scale(${scale.toFixed(3)})`,
      opacity,
      filter: 'blur(0px)',
    };
  };

  useEffect(() => {
    const updateBubbleByScroll = () => {
      const halfInch = 48;
      const motionStartLine = bubbleLineY + halfInch;
      const motionEndLine = bubbleLineY - halfInch;

      const firstCategoryNode = categoryRefs.current[productCategories[0].id];
      const firstCardAnchor = firstCategoryNode?.querySelector('[data-card-anchor]') as HTMLDivElement | null;
      const hasSeenFirstContent = !!firstCardAnchor && firstCardAnchor.getBoundingClientRect().top <= window.innerHeight * 0.74;

      if (!hasMovementStarted) {
        if (!hasSeenFirstContent) {
          setBubbleTargetX(startTarget);
          return;
        }

        setHasMovementStarted(true);
      }

      const cardSnapshots: Array<{ id: string; emoji: string; top: number; bottom: number }> = [];

      let hasSelection = false;
      let selectedProgress = 0;
      let selectedDistance = Number.POSITIVE_INFINITY;
      let selectedEmoji = 'Collection';

      productCategories.forEach((category) => {
        const node = categoryRefs.current[category.id];
        if (!node) {
          return;
        }

        const cardAnchor = node.querySelector('[data-card-anchor]') as HTMLDivElement | null;
        if (!cardAnchor) {
          return;
        }

        const rect = cardAnchor.getBoundingClientRect();
        cardSnapshots.push({
          id: category.id,
          emoji: category.emoji,
          top: rect.top,
          bottom: rect.bottom,
        });

        const denominator = Math.max(rect.height + (motionStartLine - motionEndLine), 1);
        const progress = clamp((motionStartLine - rect.top) / denominator, 0, 1);
        const distance = Math.abs(rect.top - motionStartLine);

        if (!hasSelection || distance < selectedDistance) {
          hasSelection = true;
          selectedProgress = progress;
          selectedDistance = distance;
          selectedEmoji = category.emoji;
        }
      });

      cardSnapshots.sort((a, b) => a.top - b.top);
      const firstSnapshot = cardSnapshots[0] ?? null;
      const lastSnapshot = cardSnapshots.length ? cardSnapshots[cardSnapshots.length - 1] : null;

      if (!hasSelection) {
        setBubbleTargetX(startTarget);

        if (!firstSnapshot || bubbleLineY < firstSnapshot.top) {
          if (bubbleText !== 'Collection') {
            setBubbleText('Collection');
          }
          return;
        }

        if (lastSnapshot && bubbleLineY > lastSnapshot.bottom) {
          if (bubbleText !== lastSnapshot.emoji) {
            setBubbleText(lastSnapshot.emoji);
          }
          return;
        }

        const nearestSnapshot = cardSnapshots.reduce((nearest, current) => {
          const nearestDistance = Math.abs((nearest.top + nearest.bottom) * 0.5 - bubbleLineY);
          const currentDistance = Math.abs((current.top + current.bottom) * 0.5 - bubbleLineY);
          return currentDistance < nearestDistance ? current : nearest;
        }, cardSnapshots[0]);

        if (bubbleText !== nearestSnapshot.emoji) {
          setBubbleText(nearestSnapshot.emoji);
        }

        return;
      }

      setBubbleTargetX(startTarget + selectedProgress * travelDistance);

      const insideIndex = cardSnapshots.findIndex((card) => card.top <= bubbleLineY && card.bottom >= bubbleLineY);

      let resolvedEmoji = selectedEmoji;
      if (insideIndex >= 0) {
        resolvedEmoji = cardSnapshots[insideIndex].emoji;
      } else if (firstSnapshot && bubbleLineY < firstSnapshot.top) {
        resolvedEmoji = 'Collection';
      }

      if (bubbleText !== resolvedEmoji) {
        setBubbleText(resolvedEmoji);
      }

    };

    updateBubbleByScroll();
    window.addEventListener('scroll', updateBubbleByScroll, { passive: true });
    window.addEventListener('resize', updateBubbleByScroll);

    return () => {
      window.removeEventListener('scroll', updateBubbleByScroll);
      window.removeEventListener('resize', updateBubbleByScroll);
    };
  }, [bubbleLineY, bubbleText, hasMovementStarted, startTarget, travelDistance]);

  const registerCategoryRef = (id: string, node: HTMLDivElement | null) => {
    categoryRefs.current[id] = node;
  };

  return (
    <section className={styles.container} aria-label="Product categories">
      <div className={styles.bubbleLayer} aria-hidden="true">
        {backgroundBubbles.map((bubble) => (
          <span
            key={bubble.id}
            className={styles.bgBubble}
            style={{
              width: `${bubble.size}px`,
              height: `${bubble.size}px`,
              top: bubble.top,
              left: bubble.left,
              right: bubble.right,
              animationDelay: bubble.delay,
              animationDuration: bubble.duration,
            }}
          />
        ))}
      </div>

      <div ref={findHeaderWrapRef} className={styles.findHeaderWrap}>
        <motion.h2 className={`tan-pearl-font ${styles.findHeader}`} initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.7 }} transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}>
          <span className={styles.findLabelBox}>
            <span ref={titleRef} className={styles.findLabelBase} aria-label="The">
              <span className={styles.findWordCluster}>
                {titleChars.slice(0, 3).map((character, index) => (
                  <span
                    key={`find-${index}`}
                    ref={(node) => {
                      charRefs.current[index] = node;
                    }}
                    className={styles.findChar}
                    style={getCharStyle(index, character)}
                  >
                    {character}
                  </span>
                ))}
              </span>
              <span className={styles.findSpace} />
            </span>
          </span>
          <motion.span className={styles.findBubbleTrack} style={{ x: bubbleX }}>
            <span className={`${styles.findBubbleWord} ${isThingBubble ? '' : styles.findBubbleWordEmoji}`.trim()}>
            <motion.span
              key={bubbleText}
              initial={{ opacity: 0, scale: 0.76 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              {bubbleText}
            </motion.span>
            </span>
          </motion.span>
        </motion.h2>
      </div>

      {productCategories.map((category, index) => (
        <CategoryItem key={category.id} category={category} index={index} registerCategoryRef={registerCategoryRef} />
      ))}
    </section>
  );
}
