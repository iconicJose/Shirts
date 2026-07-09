import { useState, useEffect, useRef } from "react";
import { motion } from "motion/react";
import { TOP_PRODUCTS } from "./shopData";

const TRANSITION = { duration: 1.4, ease: [0.25, 0.1, 0.25, 1] as const };

export default function ShopPage({
  onBack: _onBack,
  onOpenListings,
}: {
  onBack: () => void;
  onOpenListings: (productIndex: number) => void;
}) {
  const [active, setActive]       = useState(0);
  const [scrollIdx, setScrollIdx] = useState(0);
  const [playing, setPlaying]     = useState(true);
  const intervalRef               = useRef<ReturnType<typeof setInterval>>();

  useEffect(() => {
    if (!playing) return;
    intervalRef.current = setInterval(() => {
      setActive(p => (p + 1) % TOP_PRODUCTS.length);
      setScrollIdx(p => p + 1);
    }, 4000);
    return () => clearInterval(intervalRef.current);
  }, [playing]);

  useEffect(() => {
    if (scrollIdx === TOP_PRODUCTS.length) {
      const t = setTimeout(() => setScrollIdx(0), 1500);
      return () => clearTimeout(t);
    }
  }, [scrollIdx]);

  const pick = (i: number) => {
    clearInterval(intervalRef.current);
    setPlaying(false);
    setActive(i);
    setScrollIdx(i);
    onOpenListings(i);
  };

  const infinite = [...TOP_PRODUCTS, ...TOP_PRODUCTS];

  return (
    <div className="relative w-full h-full overflow-hidden bg-black">

      <motion.div
        className="absolute top-0 left-0 flex h-full"
        animate={{ x: `${-scrollIdx * 100}vw` }}
        transition={scrollIdx === 0 ? { duration: 0 } : TRANSITION}
        style={{ width: `${infinite.length * 100}vw` }}
      >
        {infinite.map((product, i) => (
          <div
            key={i}
            className="h-full shrink-0"
            style={{
              width:              "100vw",
              backgroundImage:    `url('${product.image}')`,
              backgroundSize:     product.heroSize,
              backgroundPosition: product.position,
            }}
          />
        ))}
      </motion.div>

      <div
        className="absolute left-1/2 top-1/2"
        style={{
          transform:            "translate(-50%, -50%)",
          zIndex:               20,
          display:              "flex",
          alignItems:           "center",
          gap:                  "clamp(6px, 1.4vh, 14px)",
          padding:              "clamp(6px, 1.4vh, 14px)",
          borderRadius:         "clamp(10px, 2vh, 20px)",
          backdropFilter:       "blur(24px) brightness(0.9)",
          WebkitBackdropFilter: "blur(24px) brightness(0.9)",
          backgroundColor:      "rgba(0,0,0,0.22)",
          border:               "1px solid rgba(255,255,255,0.10)",
        }}
      >
        {TOP_PRODUCTS.map((product, i) => (
          <motion.button
            key={i}
            aria-label={`Open listings for top seller ${i + 1}`}
            onClick={() => pick(i)}
            style={{
              backgroundImage:    `url('${product.image}')`,
              backgroundSize:     product.thumbSize,
              backgroundPosition: product.position,
              borderRadius:       "clamp(6px, 1vh, 10px)",
              border:             "none",
              cursor:             "pointer",
              padding:            0,
              flexShrink:         0,
              height:             "clamp(70px, 11vh, 120px)",
              outline:            "none",
            }}
            animate={{
              width: i === active
                ? "clamp(91px, 14.3vh, 156px)"
                : "clamp(70px, 11vh, 120px)",
            }}
            transition={TRANSITION}
          />
        ))}
      </div>
    </div>
  );
}
