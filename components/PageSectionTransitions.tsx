'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

import { gsap } from 'gsap';
import { Observer } from 'gsap/all';

type SplitTitle = {
  element: HTMLElement;
  chars: HTMLElement[];
  originalText: string;
};

function splitTitleToChars(title: HTMLElement): SplitTitle {
  const originalText = title.textContent || '';
  title.textContent = '';

  const clip = document.createElement('span');
  clip.className = 'clip-text';

  const chars = Array.from(originalText).map((character) => {
    const span = document.createElement('span');
    span.className = 'page-title-char';
    span.textContent = character === ' ' ? '\u00A0' : character;
    clip.appendChild(span);
    return span;
  });

  title.appendChild(clip);

  return { element: title, chars, originalText };
}

export default function PageSectionTransitions() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname === '/landing') {
      return;
    }

    gsap.registerPlugin(Observer);

    const sections = gsap.utils.toArray<HTMLElement>('.page-section');
    if (!sections.length) {
      return;
    }

    const titles = gsap.utils.toArray<HTMLElement>('.page-title');
    const outerWrappers = gsap.utils.toArray<HTMLElement>('.outer');
    const innerWrappers = gsap.utils.toArray<HTMLElement>('.inner');

    if (!titles.length || outerWrappers.length !== sections.length || innerWrappers.length !== sections.length) {
      return;
    }

    const splitTitles = titles.map((title) => splitTitleToChars(title));

    let currentIndex = -1;
    let animating = false;

    gsap.set(sections, { autoAlpha: 0 });
    gsap.set(outerWrappers, { yPercent: 100 });
    gsap.set(innerWrappers, { yPercent: -100 });

    const gotoPage = (nextIndex: number, direction: -1 | 1) => {
      if (animating) {
        return;
      }

      const wrappedIndex = gsap.utils.wrap(0, sections.length, nextIndex) as number;

      animating = true;
      const dFactor = direction === -1 ? -1 : 1;
      const timeline = gsap.timeline({
        defaults: { duration: 1.25, ease: 'power2.inOut' },
        onComplete: () => {
          animating = false;
        },
      });

      if (currentIndex >= 0) {
        gsap.set(sections[currentIndex], { zIndex: 0 });
        timeline.to(sections[currentIndex], { autoAlpha: 0, duration: 0.5 }, 0);
      }

      gsap.set(sections[wrappedIndex], { autoAlpha: 1, zIndex: 1 });

      timeline
        .fromTo(
          [outerWrappers[wrappedIndex], innerWrappers[wrappedIndex]],
          {
            yPercent: (index) => (index ? -100 * dFactor : 100 * dFactor),
          },
          {
            yPercent: 0,
          },
          0,
        )
        .fromTo(
          splitTitles[wrappedIndex].chars,
          {
            autoAlpha: 0,
            yPercent: 150 * dFactor,
          },
          {
            autoAlpha: 1,
            yPercent: 0,
            duration: 1,
            ease: 'power3.out',
            stagger: { each: 0.03, from: 'random' },
          },
          0.3,
        );

      currentIndex = wrappedIndex;
    };

    const observer = Observer.create({
      type: 'wheel,touch,pointer',
      wheelSpeed: -1,
      tolerance: 10,
      preventDefault: true,
      onDown: () => {
        if (!animating) {
          gotoPage(currentIndex - 1, -1);
        }
      },
      onUp: () => {
        if (!animating) {
          gotoPage(currentIndex + 1, 1);
        }
      },
    });

    gotoPage(0, 1);

    return () => {
      observer.kill();
      splitTitles.forEach((item) => {
        item.element.textContent = item.originalText;
      });
    };
  }, [pathname]);

  return null;
}
