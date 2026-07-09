import { useEffect, useState } from "react";
import { motion } from "motion/react";
import LiquidGlassCircle from "./LiquidGlassCircle";
import WaterEffect from "./WaterEffect";
import { LISTING_IMAGES, TOP_PRODUCTS } from "./shopData";
import listingBg from "../../imports/landing-water-bg.png";

const TRANSITION = { duration: 1.15, ease: [0.25, 0.1, 0.25, 1] as const };

function useViewportWidth() {
  const [width, setWidth] = useState(520);

  useEffect(() => {
    const update = () => setWidth(window.innerWidth);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return width;
}

export default function ListingsPage() {
  const viewportWidth = useViewportWidth();
  const glassWidth = Math.max(304, Math.min(520, viewportWidth - 32));
  const thumbSize = Math.max(46, Math.min(84, (glassWidth - 72) / 5));
  const thumbGap = Math.max(8, Math.min(14, thumbSize * 0.16));
  const glassHeight = Math.round(thumbSize + 28);

  return (
    <div className="relative h-full w-screen overflow-hidden bg-[#050505]">
      <div className="absolute inset-0">
        <WaterEffect imageUrl={listingBg} />
      </div>

      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 88% 84% at 50% 44%, rgba(5,5,5,0.18) 0%, rgba(5,5,5,0.58) 58%, rgba(5,5,5,0.84) 100%)",
        }}
      />

      <div className="relative z-10 h-full overflow-y-auto" data-listings-scroll>
        <div
          className="mx-auto flex min-h-full w-full flex-col items-center"
          style={{
            padding:
              "clamp(18px, 4vh, 36px) clamp(16px, 4vw, 56px) clamp(34px, 6vh, 64px)",
          }}
        >
          <motion.div
            className="relative flex items-center justify-center"
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={TRANSITION}
            style={{ width: glassWidth, height: glassHeight }}
          >
            <LiquidGlassCircle
              backgroundUrl={listingBg}
              width={glassWidth}
              height={glassHeight}
              radius={14}
            />
            <div
              className="absolute inset-0 flex items-center justify-center"
              style={{ gap: thumbGap, padding: 14 }}
            >
              {TOP_PRODUCTS.map((product, index) => (
                <motion.button
                  key={product.image}
                  aria-label={`Top seller ${index + 1}`}
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.98 }}
                  style={{
                    width: thumbSize,
                    height: thumbSize,
                    border: "1px solid rgba(255,255,255,0.14)",
                    borderRadius: 8,
                    backgroundImage: `url('${product.image}')`,
                    backgroundSize: "cover",
                    backgroundPosition: product.position,
                    boxShadow: "0 10px 20px rgba(0,0,0,0.34)",
                    cursor: "pointer",
                    flexShrink: 0,
                    padding: 0,
                  }}
                />
              ))}
            </div>
          </motion.div>

          <motion.div
            className="grid"
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...TRANSITION, delay: 0.08 }}
            style={{
              width: "min(76vw, 710px)",
              marginTop: "clamp(28px, 6vh, 48px)",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: "clamp(18px, 3vw, 34px)",
            }}
          >
            {LISTING_IMAGES.map((image, index) => (
              <motion.button
                key={image}
                aria-label={`Listing ${index + 1}`}
                whileHover={{ y: -4, scale: 1.015 }}
                whileTap={{ scale: 0.985 }}
                transition={{ type: "spring", stiffness: 300, damping: 26 }}
                style={{
                  aspectRatio: "3 / 4",
                  border: "1px solid rgba(255,255,255,0.06)",
                  borderRadius: 3,
                  backgroundImage: `url('${image}')`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                  boxShadow: "0 24px 42px rgba(0,0,0,0.38)",
                  cursor: "pointer",
                  padding: 0,
                }}
              />
            ))}
          </motion.div>
        </div>
      </div>
    </div>
  );
}
