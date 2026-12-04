"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

type Photo = { src: string; alt: string };

/**
 * Home card photos (Khaled, Dec 4 2026): one photo at rest; swipe to see the colour's other photos.
 * Thin position bars appear while swiping and fade out 1.5 s after it stops. Only the first photo
 * loads with the page; the others load when the shopper starts swiping.
 */
export function CardPhotos({ photos, sizes }: { photos: readonly Photo[]; sizes: string }) {
  const strip = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [current, setCurrent] = useState(0);
  const [shown, setShown] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function onScroll() {
    const el = strip.current;
    if (!el || !el.clientWidth) return;
    setTouched(true);
    setCurrent(Math.round(el.scrollLeft / el.clientWidth));
    setShown(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setShown(false), 1500);
  }

  return (
    <>
      <div className="pcg" ref={strip} onScroll={onScroll} onPointerEnter={() => setTouched(true)} onTouchStart={() => setTouched(true)}>
        {photos.map((p, i) => (
          <div className="pcg-i" key={p.src}>
            {(i === 0 || touched) && (
              <Image
                src={p.src}
                alt={i === 0 ? p.alt : ""}
                fill
                quality={65}
                sizes={sizes}
                loading={i === 0 ? "eager" : "lazy"}
                fetchPriority={i === 0 ? "low" : undefined}
                decoding={i === 0 ? "sync" : "async"}
              />
            )}
          </div>
        ))}
      </div>
      {photos.length > 1 && (
        <div className={`pcg-bar${shown ? " on" : ""}`} aria-hidden="true">
          {photos.map((p, i) => (
            <i key={p.src} className={i === current ? "c" : undefined} />
          ))}
        </div>
      )}
    </>
  );
}
