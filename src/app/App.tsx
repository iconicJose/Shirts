import { useState, useRef, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { MousePointer } from "lucide-react";
import ShopPage from "./components/ShopPage";
import ListingsPage from "./components/ListingsPage";
import LiquidGlassCircle from "./components/LiquidGlassCircle";
import WaterEffect from "./components/WaterEffect";
import entryBg from "../imports/landing-water-bg.png";


function GlassEnterButton({
  backgroundUrl,
  canvasRef,
  onClick,
}: {
  backgroundUrl: string;
  canvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  onClick: () => void;
}) {
  const [isHovered, setIsHovered] = useState(false);

  const cursors = useMemo(() => {
    type C = {
      id: string; finalX: number; finalY: number;
      delay: number; rotation: number;
      isTrail: boolean; opacity: number; scale: number;
    };
    const out: C[] = [];
    const rings   = [140, 180, 220, 260];
    const perRing = [8, 12, 16, 20];

    rings.forEach((radius, ci) => {
      const count = perRing[ci];
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * 2 * Math.PI;
        const x   = Math.cos(angle) * radius;
        const y   = Math.sin(angle) * radius;
        const rot = Math.atan2(y, x) * (180 / Math.PI);

        out.push({
          id: `c-${ci}-${i}`, finalX: x, finalY: y,
          delay: ci * 0.01 + i * 0.002, rotation: rot,
          isTrail: false, opacity: 1, scale: 1,
        });
        for (let t = 1; t <= 2; t++) {
          out.push({
            id: `c-${ci}-${i}-t${t}`, finalX: x, finalY: y,
            delay: ci * 0.01 + i * 0.002 + t * 0.008, rotation: rot,
            isTrail: true, opacity: 1 - t * 0.3, scale: 1 - t * 0.2,
          });
        }
      }
    });
    return out;
  }, []);

  const active = isHovered;

  return (
    <div
      style={{ position: "relative", zIndex: 10, display: "inline-block" }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <AnimatePresence>
        {active && (
          <motion.div
            className="pointer-events-none"
            style={{
              position:  "absolute",
              left:      "50%",
              top:       "50%",
              transform: "translate(-50%, -50%)",
              zIndex:    30,
            }}
            animate={{ rotate: -360 }}
            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
          >
            {cursors.map((c) => (
              <motion.div
                key={c.id}
                className="absolute pointer-events-none"
                initial={{ x: 0, y: 0, opacity: 0, scale: 0 }}
                animate={{
                  x: c.finalX, y: c.finalY,
                  opacity: c.isTrail ? c.opacity : [1, 0.8, 1],
                  scale:   c.isTrail ? c.scale   : [1, 1.1, 1],
                }}
                exit={{ opacity: 0, scale: 0, transition: { duration: 0.03 } }}
                transition={{
                  duration: 0.08, delay: c.delay,
                  ease: "easeOut", type: "spring", damping: 25, stiffness: 400,
                  opacity: { duration: c.isTrail ? 0.08 : 2, repeat: c.isTrail ? 0 : Infinity, ease: "easeInOut" },
                  scale:   { duration: c.isTrail ? 0.08 : 2, repeat: c.isTrail ? 0 : Infinity, ease: "easeInOut" },
                }}
              >
                <MousePointer
                  style={{
                    width: "18px", height: "18px",
                    color: "rgba(255,245,220,0.90)",
                    opacity: c.opacity,
                    transform: `scale(${c.scale}) rotate(${c.rotation}deg)`,
                    filter: "drop-shadow(0 0 5px rgba(255,240,200,0.70))",
                  }}
                />
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        onClick={onClick}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.97 }}
        transition={{ type: "spring", stiffness: 320, damping: 26 }}
        style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "block" }}
      >
        <LiquidGlassCircle
          backgroundUrl={backgroundUrl}
          width={240}
          height={66}
          radius={22}
          canvasRef={canvasRef}
        >
          <span
            style={{
              fontFamily:    "'DM Sans', sans-serif",
              fontSize:      "18px",
              fontWeight:    500,
              letterSpacing: "0.04em",
              color:         "rgba(255,248,235,0.96)",
              textShadow:    "0 2px 10px rgba(0,0,0,0.45)",
            }}
          >
            step in
          </span>
        </LiquidGlassCircle>
      </motion.button>
    </div>
  );
}


export default function App() {
  const progressRef  = useRef(0);
  const targetRef    = useRef(0);
  const rafRef       = useRef<number>();
  const snapTimer    = useRef<ReturnType<typeof setTimeout>>();
  const scrollLockRef = useRef<ReturnType<typeof setTimeout>>();
  const isScrollLockedRef = useRef(false);
  const touchStartY  = useRef(0);
  const glassCanvas  = useRef<HTMLCanvasElement | null>(null);

  const [progress, setProgress] = useState(0);
  const [listingsOpen, setListingsOpen] = useState(false);

  const atShop  = progress > 0.97;
  const atEntry = progress < 0.03;

  const entryOpacity = Math.max(0, 1 - progress * 2.2);
  const entryY       = -progress * 80;

  const shopOpacity  = Math.max(0, progress * 2.2 - 1);
  const shopY        = (1 - Math.min(progress * 1.4, 1)) * 100;

  const addDelta = (delta: number) => {
    targetRef.current = Math.max(0, Math.min(1, targetRef.current + delta));
    clearTimeout(snapTimer.current);
    snapTimer.current = setTimeout(() => {
      targetRef.current = targetRef.current > 0.5 ? 1 : 0;
    }, 260);
  };

  const goToShop  = () => { targetRef.current = 1; clearTimeout(snapTimer.current); };
  const goToEntry = () => {
    setListingsOpen(false);
    targetRef.current = 0;
    clearTimeout(snapTimer.current);
  };
  const lockScrollTransition = (ms = 920) => {
    isScrollLockedRef.current = true;
    clearTimeout(scrollLockRef.current);
    scrollLockRef.current = setTimeout(() => {
      isScrollLockedRef.current = false;
    }, ms);
  };

  useEffect(() => {
    if (atEntry && listingsOpen) {
      setListingsOpen(false);
    }
  }, [atEntry, listingsOpen]);

  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (isScrollLockedRef.current) {
        e.preventDefault();
        return;
      }
      if (atShop && listingsOpen && e.deltaY > 0) return;
      if (atShop && listingsOpen && e.deltaY < 0) {
        const listingsScroller = document.querySelector<HTMLElement>("[data-listings-scroll]");
        if (listingsScroller && listingsScroller.scrollTop > 2) return;
        e.preventDefault();
        setListingsOpen(false);
        lockScrollTransition();
        return;
      }
      if (atShop && !listingsOpen && e.deltaY > 0) {
        e.preventDefault();
        setListingsOpen(true);
        lockScrollTransition();
        return;
      }
      if (atShop && !listingsOpen && e.deltaY < 0) { e.preventDefault(); goToEntry(); lockScrollTransition(); return; }
      e.preventDefault();
      if (e.deltaY > 0) {
        goToShop();
        lockScrollTransition();
        return;
      }
      addDelta(e.deltaY / 400);
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => window.removeEventListener("wheel", onWheel);
  }, [atShop, listingsOpen]);

  useEffect(() => {
    const onStart = (e: TouchEvent) => { touchStartY.current = e.touches[0].clientY; };
    const onMove  = (e: TouchEvent) => {
      const dy = touchStartY.current - e.touches[0].clientY;
      if (isScrollLockedRef.current) {
        touchStartY.current = e.touches[0].clientY;
        e.preventDefault();
        return;
      }
      if (atShop) {
        if (listingsOpen && dy > 0) return;
        if (listingsOpen && dy < -16) {
          const listingsScroller = document.querySelector<HTMLElement>("[data-listings-scroll]");
          if (listingsScroller && listingsScroller.scrollTop > 2) return;
          setListingsOpen(false);
          lockScrollTransition();
          touchStartY.current = e.touches[0].clientY;
          e.preventDefault();
          return;
        }
        if (!listingsOpen && dy > 16) {
          setListingsOpen(true);
          lockScrollTransition();
          touchStartY.current = e.touches[0].clientY;
          e.preventDefault();
          return;
        }
        if (!listingsOpen && dy < -16) {
          goToEntry();
          lockScrollTransition();
          touchStartY.current = e.touches[0].clientY;
          e.preventDefault();
          return;
        }
        return;
      }
      if (dy > 16) {
        goToShop();
        lockScrollTransition();
        touchStartY.current = e.touches[0].clientY;
        e.preventDefault();
        return;
      }
      addDelta(dy / 350);
      touchStartY.current = e.touches[0].clientY;
      e.preventDefault();
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove",  onMove,  { passive: false });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove",  onMove);
    };
  }, [atShop, listingsOpen]);

  useEffect(() => {
    const tick = () => {
      const curr = progressRef.current;
      const next = curr + (targetRef.current - curr) * 0.072;
      if (Math.abs(next - curr) > 0.0003) {
        progressRef.current = next;
        setProgress(next);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, []);

  return (
    <div className="relative size-full overflow-hidden bg-[#0A0806]">

      <div
        className="absolute inset-0"
        style={{
          opacity:       shopOpacity,
          transform:     `translateY(${shopY}px)`,
          pointerEvents: atShop ? "auto" : "none",
          zIndex:        atShop ? 20 : 5,
          willChange:    "opacity, transform",
        }}
      >
        <motion.div
          className="flex h-full"
          animate={{ x: listingsOpen ? "-100vw" : "0vw" }}
          transition={{ duration: 1.15, ease: [0.25, 0.1, 0.25, 1] }}
          style={{
            width: "200vw",
            willChange: "transform",
          }}
        >
          <div className="h-full w-screen shrink-0">
            <ShopPage
              onBack={goToEntry}
              onOpenListings={() => setListingsOpen(true)}
            />
          </div>
          <div className="h-full w-screen shrink-0">
            <ListingsPage />
          </div>
        </motion.div>
      </div>

      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{
          opacity:       entryOpacity,
          transform:     `translateY(${entryY}px)`,
          pointerEvents: atEntry ? "auto" : "none",
          zIndex:        10,
          willChange:    "opacity, transform",
        }}
      >
        <div className="absolute inset-0">
          <WaterEffect imageUrl={entryBg} />
        </div>

        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse 90% 85% at 50% 50%, rgba(8,5,3,0.22) 30%, rgba(8,5,3,0.72) 100%)",
            zIndex: 1,
          }}
        />


        <div
          className="absolute text-center"
          style={{
            top:       "calc(50% - 180px)",
            left:      "50%",
            transform: "translateX(-50%)",
            zIndex:    10,
          }}
        >
          <h1
            style={{
              fontFamily:  "'Lora', serif",
              fontSize:    "clamp(2.4rem, 6.5vw, 4rem)",
              fontWeight:  500,
              color:       "rgba(255,245,220,0.96)",
              letterSpacing: "-0.04em",
              lineHeight:  1.05,
              whiteSpace:  "nowrap",
              textShadow:  "0 2px 24px rgba(0,0,0,0.55)",
            }}
          >
            Jose
          </h1>
        </div>

        <GlassEnterButton
          backgroundUrl={entryBg}
          canvasRef={glassCanvas}
          onClick={goToShop}
        />

      </div>
    </div>
  );
}
