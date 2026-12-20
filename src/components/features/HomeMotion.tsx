'use client';

import { motion } from 'motion/react';
import { AnimatedCounter } from '@/components/ui/MotionPrimitives';

export function HeroMotionReveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function HeroFloatingBadge({
  children,
  delay = 0.25,
  drift = 6,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  drift?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.92, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: [0, -drift, 0] }}
      transition={{
        opacity: { duration: 0.45, delay },
        scale: { duration: 0.45, delay },
        y: { duration: 5.5, repeat: Infinity, ease: 'easeInOut', delay: delay + 0.45 },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function LiveStatCounter({
  value,
  suffix = '',
}: {
  value: number;
  suffix?: string;
}) {
  return <AnimatedCounter value={value} suffix={suffix} />;
}

export function InteractiveHomeCard({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.42, delay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -3 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
