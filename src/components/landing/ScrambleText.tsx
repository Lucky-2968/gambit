import React, { useEffect, useRef, useState } from 'react';

interface ScrambleTextProps {
  text: string;
  className?: string;
}

const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_|:>=ΔΣΩ';

export const ScrambleText: React.FC<ScrambleTextProps> = ({ text, className = '' }) => {
  const [display, setDisplay] = useState(text);
  const elRef = useRef<HTMLDivElement>(null);
  const hasPlayedRef = useRef(false);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return undefined;

    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (mq?.matches) {
      setDisplay(text);
      return undefined;
    }

    let intervalId = 0;

    const runScramble = () => {
      if (hasPlayedRef.current) return;
      hasPlayedRef.current = true;
      let iteration = 0;
      intervalId = window.setInterval(() => {
        setDisplay(
          text
            .split('')
            .map((char, idx) => {
              if (char === ' ') return ' ';
              if (idx < iteration) return text[idx];
              return SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
            })
            .join('')
        );
        iteration += 0.75;
        if (iteration >= text.length) {
          setDisplay(text);
          window.clearInterval(intervalId);
        }
      }, 28);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          runScramble();
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      window.clearInterval(intervalId);
    };
  }, [text]);

  return (
    <div ref={elRef} className={className}>
      {display}
    </div>
  );
};
