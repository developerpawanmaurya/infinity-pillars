import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

export function Stars({ n, size = 18, of = 3, animate = false }) {
  return (
    <span className="hg-stars" aria-label={`${n} of ${of} stars`}>
      {Array.from({ length: of }, (_, i) => (
        <motion.svg
          key={i}
          width={size}
          height={size}
          viewBox="0 0 24 24"
          className={i < n ? 'is-on' : ''}
          initial={animate && i < n ? { scale: 0, rotate: -40 } : false}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.5 + i * 0.3, type: 'spring', stiffness: 300, damping: 14 }}
        >
          <path d="M12 2.5l2.9 6.2 6.8.8-5 4.6 1.3 6.7L12 17.5l-6 3.3 1.3-6.7-5-4.6 6.8-.8z" />
        </motion.svg>
      ))}
    </span>
  );
}

export function CountUp({ to, delay = 0, dur = 900 }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now() + delay;
    const tick = (now) => {
      const k = Math.max(0, Math.min(1, (now - start) / dur));
      setV(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, delay, dur]);
  return <>{v.toLocaleString()}</>;
}

export function Avatar({ size = 22 }) {
  return (
    <span className="hg-avatar" style={{ width: size, height: size }} aria-hidden="true">M</span>
  );
}
