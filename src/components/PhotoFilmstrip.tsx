import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ProtectedCanvasImage from "./ProtectedCanvasImage";
import type { SlideImageItem } from "./SliderImage";

interface PhotoFilmstripProps {
  images: SlideImageItem[];
  activeIndex: number;
  onSelect: (index: number) => void;
  orientation?: "horizontal" | "vertical";
  size?: "sm" | "md" | "lg";
  activeIndicator?: "underline" | "ring" | "dot" | "left-bar";
  /** True infinite circular river: active photo stays locked dead-center with wrapped neighbors filling both sides */
  alwaysCenter?: boolean;
  className?: string;
}

const HORIZONTAL_HEIGHT_CLASS: Record<"sm" | "md" | "lg", string> = {
  sm: "h-[32px] sm:h-[38px]",
  md: "h-[38px] sm:h-[46px]",
  lg: "h-[44px] sm:h-[52px]",
};

// Number of thumbnails rendered on each side of the active center in circular river mode
const CIRCULAR_SIDE_COUNT = 9;
const CIRCULAR_GAP_PX = 10;

function getSafeRatio(item: SlideImageItem): number {
  const raw = item.aspectRatio && item.aspectRatio > 0 ? item.aspectRatio : 1.5;
  return Math.min(Math.max(raw, 0.55), 2.4);
}

/**
 * Reusable, zero-crop thumbnail filmstrip ("image river") powered by ProtectedCanvasImage.
 * Supports both linear scrolling strips and a true infinite circular sliding river.
 */
export default function PhotoFilmstrip({
  images,
  activeIndex,
  onSelect,
  orientation = "horizontal",
  size = "lg",
  activeIndicator = "underline",
  alwaysCenter = false,
  className = "",
}: PhotoFilmstripProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hasInitializedRef = useRef(false);

  // --- Circular river state ---
  const [virtualIndex, setVirtualIndex] = useState(activeIndex);
  const lastActiveRef = useRef(activeIndex);
  const lastWheelTimeRef = useRef(0);
  const touchStartXRef = useRef<number | null>(null);
  const firstImageId = images[0]?.id;

  const [thumbHeightPx, setThumbHeightPx] = useState(() =>
    typeof window !== "undefined" && window.innerWidth >= 640 ? 46 : 38,
  );

  // Keep pixel height synced with responsive breakpoint in circular mode
  useEffect(() => {
    if (!alwaysCenter) return;
    const handleResize = () => {
      setThumbHeightPx(window.innerWidth >= 640 ? 46 : 38);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [alwaysCenter]);

  // Reset virtual position cleanly if a brand-new gallery loads
  useEffect(() => {
    lastActiveRef.current = activeIndex;
    setVirtualIndex(activeIndex);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstImageId]);

  // Advance virtualIndex along the shortest circular path when activeIndex changes externally
  useEffect(() => {
    const total = images.length;
    if (total <= 1) return;
    const prev = lastActiveRef.current;
    if (prev === activeIndex) return;
    lastActiveRef.current = activeIndex;

    let delta = activeIndex - prev;
    if (delta > total / 2) delta -= total;
    if (delta < -total / 2) delta += total;

    setVirtualIndex((current) => current + delta);
  }, [activeIndex, images.length]);

  // Precompute exact thumbnail widths & cumulative positions for 1 full circular cycle
  const circularLayout = useMemo(() => {
    const widths: number[] = [];
    const centers: number[] = [];
    let cursor = 0;

    for (const item of images) {
      const width = Math.round(thumbHeightPx * getSafeRatio(item));
      widths.push(width);
      centers.push(cursor + width / 2);
      cursor += width + CIRCULAR_GAP_PX;
    }

    return {
      widths,
      centers,
      cycleWidth: cursor,
    };
  }, [images, thumbHeightPx]);

  // --- Linear strip auto-centering ---
  const centerLinearActiveItem = useCallback(
    (behavior: ScrollBehavior) => {
      const container = scrollRef.current;
      const activeButton = itemRefs.current[activeIndex];
      if (!container || !activeButton) return;

      if (orientation === "vertical") {
        const targetTop =
          activeButton.offsetTop -
          container.clientHeight / 2 +
          activeButton.clientHeight / 2;
        container.scrollTo({ top: Math.max(0, targetTop), behavior });
      } else {
        const targetLeft =
          activeButton.offsetLeft -
          container.clientWidth / 2 +
          activeButton.clientWidth / 2;
        container.scrollTo({ left: Math.max(0, targetLeft), behavior });
      }
    },
    [activeIndex, orientation],
  );

  useEffect(() => {
    if (alwaysCenter && orientation === "horizontal") return;
    const behavior: ScrollBehavior = hasInitializedRef.current
      ? "smooth"
      : "auto";
    hasInitializedRef.current = true;
    centerLinearActiveItem(behavior);
  }, [centerLinearActiveItem, images.length, alwaysCenter, orientation]);

  if (images.length <= 1) {
    return null;
  }

  const isVertical = orientation === "vertical";
  const isCenteredRiver = alwaysCenter && !isVertical;
  const heightClass = HORIZONTAL_HEIGHT_CLASS[size];

  // =========================================================================
  // TRUE INFINITE CIRCULAR RIVER (Variant 6: Centered River)
  // Active photo stays locked dead-center; wrapped neighbors fill BOTH sides.
  // =========================================================================
  if (isCenteredRiver) {
    const total = images.length;
    const { widths, centers, cycleWidth } = circularLayout;

    const getSlotGeometry = (slot: number) => {
      const cycleIndex = Math.floor(slot / total);
      const localIndex = ((slot % total) + total) % total;
      const width = widths[localIndex] ?? thumbHeightPx;
      const centerX = cycleIndex * cycleWidth + (centers[localIndex] ?? 0);
      return { localIndex, width, centerX };
    };

    const activeCenterX = getSlotGeometry(virtualIndex).centerX;

    const slots: number[] = [];
    for (
      let s = virtualIndex - CIRCULAR_SIDE_COUNT;
      s <= virtualIndex + CIRCULAR_SIDE_COUNT;
      s += 1
    ) {
      slots.push(s);
    }

    const handleCircularSelect = (slot: number, localIndex: number) => {
      if (slot === virtualIndex) return;
      lastActiveRef.current = localIndex;
      setVirtualIndex(slot);
      onSelect(localIndex);
    };

    const handleCircularWheel = (event: React.WheelEvent<HTMLDivElement>) => {
      const now = Date.now();
      if (now - lastWheelTimeRef.current < 150) return;
      const primaryDelta =
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY;
      if (Math.abs(primaryDelta) < 8) return;

      lastWheelTimeRef.current = now;
      const step = primaryDelta > 0 ? 1 : -1;
      const nextSlot = virtualIndex + step;
      const nextLocal = ((nextSlot % total) + total) % total;
      handleCircularSelect(nextSlot, nextLocal);
    };

    const handleCircularTouchStart = (
      event: React.TouchEvent<HTMLDivElement>,
    ) => {
      touchStartXRef.current = event.touches[0]?.clientX ?? null;
    };

    const handleCircularTouchEnd = (
      event: React.TouchEvent<HTMLDivElement>,
    ) => {
      const startX = touchStartXRef.current;
      touchStartXRef.current = null;
      if (startX === null) return;
      const endX = event.changedTouches[0]?.clientX;
      if (endX === undefined) return;
      const deltaX = endX - startX;
      if (Math.abs(deltaX) < 30) return;

      const step = deltaX < 0 ? 1 : -1;
      const nextSlot = virtualIndex + step;
      const nextLocal = ((nextSlot % total) + total) % total;
      handleCircularSelect(nextSlot, nextLocal);
    };

    return (
      <div
        onWheel={handleCircularWheel}
        onTouchStart={handleCircularTouchStart}
        onTouchEnd={handleCircularTouchEnd}
        role="listbox"
        aria-label="Album photos"
        style={{ height: `${thumbHeightPx + 14}px` }}
        className={`relative w-full select-none overflow-hidden ${className}`}
      >
        {/* Soft left & right white fades so thumbnails flow seamlessly in and out of view */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-20 w-12 bg-gradient-to-r from-white via-white/80 to-transparent sm:w-20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-20 w-12 bg-gradient-to-l from-white via-white/80 to-transparent sm:w-20"
        />

        {/* Single gliding track anchored to 50% horizontal center */}
        <div
          style={{
            transform: `translate3d(${-activeCenterX}px, 0, 0)`,
          }}
          className="absolute inset-y-0 left-1/2 transition-transform duration-300 ease-out will-change-transform"
        >
          {slots.map((slot) => {
            const { localIndex, width, centerX } = getSlotGeometry(slot);
            const item = images[localIndex];
            const isActive = slot === virtualIndex;
            const distance = Math.abs(slot - virtualIndex);

            return (
              <button
                key={slot}
                type="button"
                role="option"
                aria-selected={isActive}
                aria-label={`View photo ${localIndex + 1} of ${total}`}
                onClick={() => handleCircularSelect(slot, localIndex)}
                style={{
                  width: `${width}px`,
                  height: `${thumbHeightPx}px`,
                  left: `${centerX - width / 2}px`,
                  top: "50%",
                  transform: `translateY(-50%) scale(${isActive ? 1.06 : 0.94})`,
                }}
                className={`absolute border-0 bg-transparent p-0 transition-[opacity,transform] duration-300 ease-out focus:outline-none ${
                  isActive
                    ? "z-10 opacity-100"
                    : distance <= 2
                      ? "opacity-45 hover:opacity-80"
                      : "opacity-30 hover:opacity-70"
                }`}
              >
                <div
                  data-protected-photo="true"
                  onContextMenu={(event) => event.preventDefault()}
                  onDragStart={(event) => event.preventDefault()}
                  className={`relative h-full w-full overflow-hidden bg-gray-100/80 ${
                    isActive ? "ring-[1.5px] ring-gaga ring-offset-1" : ""
                  }`}
                >
                  <ProtectedCanvasImage
                    src={item.thumbSrc || item.src}
                    blurPreviewUrl={item.blurPreviewUrl}
                    alt={item.alt || `Photo ${localIndex + 1}`}
                    eager
                    fit="contain"
                    smoothReveal={false}
                    className="relative z-10 block h-full w-full"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // =========================================================================
  // LINEAR SCROLLABLE FILMSTRIP (Variants 1–5)
  // =========================================================================
  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (isVertical) return;
    const container = scrollRef.current;
    if (!container) return;
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      container.scrollLeft += event.deltaY;
    }
  };

  return (
    <div
      ref={scrollRef}
      onWheel={handleWheel}
      role="listbox"
      aria-label="Album photos"
      className={`scrollbar-hide relative select-none ${
        isVertical
          ? "flex h-full w-full flex-col items-center gap-2 overflow-y-auto px-2 py-2"
          : "flex w-full items-center gap-1.5 overflow-x-auto px-1 py-1 sm:gap-2"
      } ${className}`}
    >
      {/* Inner margin-auto wrapper centers short strips cleanly while keeping long strips scrollable */}
      <div
        className={
          isVertical
            ? "my-auto flex w-full flex-col gap-2"
            : "mx-auto flex items-center gap-1.5 sm:gap-2"
        }
      >
        {images.map((item, index) => {
          const isActive = index === activeIndex;
          const safeRatio = getSafeRatio(item);
          const isNearActive = Math.abs(index - activeIndex) <= 6;

          return (
            <button
              key={item.id}
              ref={(el) => {
                itemRefs.current[index] = el;
              }}
              type="button"
              role="option"
              aria-selected={isActive}
              aria-label={`View photo ${index + 1} of ${images.length}`}
              onClick={() => onSelect(index)}
              className={`group/thumb relative shrink-0 border-0 bg-transparent p-0 focus:outline-none ${
                isVertical ? "w-full pl-2" : "flex flex-col items-center"
              }`}
            >
              {isVertical && activeIndicator === "left-bar" && (
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-0 left-0 w-[2.5px] rounded-full transition-colors duration-200 ${
                    isActive
                      ? "bg-gaga"
                      : "bg-transparent group-hover/thumb:bg-gray-200"
                  }`}
                />
              )}

              <div
                data-protected-photo="true"
                onContextMenu={(event) => event.preventDefault()}
                onDragStart={(event) => event.preventDefault()}
                style={{ aspectRatio: String(safeRatio) }}
                className={`relative overflow-hidden bg-gray-100/80 transition-all duration-200 ${
                  isVertical ? "w-full" : heightClass
                } ${
                  isActive
                    ? activeIndicator === "ring"
                      ? "opacity-100 ring-[1.5px] ring-gaga ring-offset-1"
                      : "opacity-100"
                    : "opacity-40 hover:opacity-80"
                }`}
              >
                <ProtectedCanvasImage
                  src={item.thumbSrc || item.src}
                  blurPreviewUrl={item.blurPreviewUrl}
                  alt={item.alt || `Photo ${index + 1}`}
                  eager={isNearActive}
                  fit="contain"
                  smoothReveal={false}
                  className="relative z-10 block h-full w-full"
                />
              </div>

              {!isVertical && activeIndicator === "underline" && (
                <span
                  aria-hidden="true"
                  className={`mt-1.5 h-[2px] w-full rounded-full transition-colors duration-200 ${
                    isActive ? "bg-gaga" : "bg-transparent"
                  }`}
                />
              )}

              {!isVertical && activeIndicator === "dot" && (
                <span
                  aria-hidden="true"
                  className={`mt-1.5 h-1.5 w-1.5 rounded-full transition-colors duration-200 ${
                    isActive ? "bg-gaga" : "bg-transparent"
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
