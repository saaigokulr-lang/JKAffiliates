'use client';

import { useRef, useState } from 'react';
import { motion, useMotionValueEvent, useScroll } from 'motion/react';

import styles from './BundleHookPage.module.css';

const SENTENCE = 'Tired of picking a collection matching your dress?';
const SOLUTION_TEXT = 'We got you, here you can do';
const BUNDLE_TEXT = 'Bundle Shopping';
const VALUE_TEXT = 'Get not only the dress, but the';
const LOOK_TEXT = 'whole look';

function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

function normalizeProgress(value: number, start: number, end: number) {
  if (value <= start) {
    return 0;
  }

  if (value >= end) {
    return 1;
  }

  return (value - start) / (end - start);
}

export default function BundleHookPage() {
  const ref = useRef<HTMLElement | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });

  const words = SENTENCE.split(' ');

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    setScrollProgress(latest);
  });

  const questionProgress = normalizeProgress(scrollProgress, 0.06, 0.36);
  const questionVisibleCount = Math.min(words.length, Math.max(0, Math.ceil(questionProgress * words.length)));
  const typedQuestion = words.slice(0, questionVisibleCount).join(' ');
  const isQuestionComplete = questionProgress >= 1;

  const solutionBase = normalizeProgress(scrollProgress, 0.5, 0.66);
  const solutionProgress = isQuestionComplete ? solutionBase : 0;
  const isSolutionComplete = isQuestionComplete && solutionBase >= 1;

  const valueBase = normalizeProgress(scrollProgress, 0.74, 0.88);
  const valueProgress = isSolutionComplete ? valueBase : 0;

  const contentScale = 0.985 + normalizeProgress(scrollProgress, 0, 0.2) * 0.015;
  const questionOpacity = clamp(normalizeProgress(scrollProgress, 0.02, 0.08));
  const questionY = 24 - normalizeProgress(scrollProgress, 0.02, 0.1) * 24;
  const solutionOpacity = solutionProgress;
  const solutionY = 30 - solutionProgress * 30;
  const solutionScale = 0.9 + solutionProgress * 0.1;
  const valueOpacity = valueProgress;
  const valueY = 32 - valueProgress * 32;
  const valueClipPath = `inset(${(1 - valueProgress) * 100}% 0 0 0)`;

  return (
    <section ref={ref} className={styles.hookPageContainer}>
      <div className={styles.hookStage}>
        <motion.div className={styles.hookContent} style={{ scale: contentScale }}>
          <motion.h2 className={styles.hookQuestion} style={{ opacity: questionOpacity }}>
            <span className={styles.hookQuestionTyped} style={{ transform: `translateY(${questionY}px)` }}>
              {typedQuestion}
              <span className={styles.cursorBlink} style={{ opacity: isQuestionComplete ? 0 : 1 }} />
            </span>
          </motion.h2>

          <motion.p 
            className={styles.hookSolution}
            style={{ 
              opacity: solutionOpacity,
              y: solutionY,
              scale: solutionScale,
            }}
          >
            {SOLUTION_TEXT}{' '}
            <span className={styles.highlight}>
              {BUNDLE_TEXT}
            </span>.
          </motion.p>

          <motion.p 
            className={styles.hookValue}
            style={{ 
              opacity: valueOpacity,
              y: valueY,
              clipPath: valueClipPath,
            }}
          >
            {VALUE_TEXT}{' '}
            <span className={styles.boldLook}>{LOOK_TEXT}</span>.
          </motion.p>
        </motion.div>
      </div>
    </section>
  );
}

