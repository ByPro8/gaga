import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import ProtectedCanvasImage from "./ProtectedCanvasImage";

export interface SlideImageItem {
  id: string;
  src: string;
  // Lightweight thumbnail URL used by PhotoFilmstrip
  thumbSrc?: string;
  alt?: string;
  // Optional album name & route used on Slideshow ("See album →")
  albumTitle?: string;
  albumPath?: string;
  // Optional tiny blur preview from Sanity
  blurPreviewUrl?: string;
  // True width/height ratio from Sanity so the exact photo frame is reserved before download finishes
  aspectRatio?: number;
}

interface SliderImageProps {
  images: SlideImageItem[];
  startIndex?: number;
  // "top" aligns the photo's top edge with GAGALENS / tablet nav; "center" centers it in fullscreen lightbox
  align?: "top" | "center";
  // Optional CSS custom property override for --slide-max-h
  stageMaxHeightClass?: string;
  // Optional slot rendered above the photo (aligned to the exact photo width in top-aligned Slideshow mode)
  abovePhotoSlot?: ReactNode;
  // Optional element rendered directly underneath the photo (aligned to the exact photo width)
  belowPhotoSlot?: ReactNode;
  // Optional overlay rendered inside the photo box (e.g. Slideshow corner pill)
  photoOverlaySlot?: ReactNode;
  // Called cleanly from user events (never inside setState) when the active slide changes
  onSlideChange?: (nextIndex: number, activeSlide: SlideImageItem) => void;
  // Optional Escape key handler (e.g. close fullscreen viewer back to album)
  onEscape?: () => void;
  className?: string;
}

export default function SliderImage({
  images,
  startIndex = 0,
  align = "center",
  stageMaxHeightClass,
  abovePhotoSlot,
  belowPhotoSlot,
  photoOverlaySlot,
  onSlideChange,
  onEscape,
  className = "",
}: SliderImageProps) {
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const [currentIndex, setCurrentIndex] = useState(() => {
    if (images.length === 0) return 0;
    return Math.min(Math.max(startIndex, 0), images.length - 1);
  });

  // Sync currentIndex if parent changes startIndex (e.g. browser back/forward)
  useEffect(() => {
    if (images.length > 0) {
      const clamped = Math.min(Math.max(startIndex, 0), images.length - 1);
      setCurrentIndex(clamped);
    }
  }, [startIndex, images.length]);

  const activePhoto = images[currentIndex] || images[0];

  // Preload the next 2 photos and previous 1 photo in the background so arrow clicks feel instant
  useEffect(() => {
    if (images.length <= 1) return;

    const offsetsToPreload = images.length > 2 ? [1, 2, -1] : [1];
    const preloadedIndices = new Set<number>();

    for (const offset of offsetsToPreload) {
      const idx = (currentIndex + offset + images.length) % images.length;
      if (idx === currentIndex || preloadedIndices.has(idx)) continue;
      preloadedIndices.add(idx);

      const preload = new Image();
      preload.src = images[idx].src;
    }
  }, [currentIndex, images]);

  const goToOffset = useCallback(
    (offset: number) => {
      if (images.length <= 1) return;
      const nextIndex = (currentIndex + offset + images.length) % images.length;
      setCurrentIndex(nextIndex);
      onSlideChange?.(nextIndex, images[nextIndex]);
    },
    [currentIndex, images, onSlideChange],
  );

  const showNextImage = useCallback(() => goToOffset(1), [goToOffset]);
  const showPreviousImage = useCallback(() => goToOffset(-1), [goToOffset]);

  // Keyboard shortcuts: Left / Right arrows to browse, Escape to return to album
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") showNextImage();
      if (event.key === "ArrowLeft") showPreviousImage();
      if (event.key === "Escape" && onEscape) onEscape();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showNextImage, showPreviousImage, onEscape]);

  // Phone touch-swipe handlers (horizontal swipe switches photos without hijacking vertical scroll)
  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || images.length <= 1) return;

    const touch = event.changedTouches[0];
    if (!touch) return;

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;

    // Only trigger swipe when gesture is clearly horizontal and exceeds 45px
    if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
      if (deltaX < 0) {
        showNextImage();
      } else {
        showPreviousImage();
      }
    }
  };

  if (images.length === 0 || !activePhoto) {
    return (
      <div className="flex flex-1 items-center justify-center p-10 text-gray-400">
        No photos to display yet.
      </div>
    );
  }

  const isTopAligned = align === "top";
  const activeRatio =
    activePhoto.aspectRatio && activePhoto.aspectRatio > 0
      ? activePhoto.aspectRatio
      : 1.5;

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`relative flex w-full select-none ${
        isTopAligned
          ? `h-full min-h-[240px] flex-1 items-start justify-center ${
              stageMaxHeightClass ||
              "[--slide-max-h:calc(var(--vh-full)*0.68)] lg:[--slide-max-h:calc(var(--vh-full)-92px)] xl2:[--slide-max-h:calc(var(--vh-full)-108px)] xl25:[--slide-max-h:calc(var(--vh-full)-152px)] xxl:[--slide-max-h:calc(var(--vh-full)-188px)]"
            }`
          : `items-center justify-center ${
              stageMaxHeightClass ||
              "[--slide-max-h:calc(var(--vh-full)-120px)] sm:[--slide-max-h:calc(var(--vh-full)-108px)] lg:[--slide-max-h:calc(var(--vh-full)-116px)]"
            }`
      } ${className}`}
    >
      {isTopAligned ? (
        /* Slideshow stage: centered wrapper locked to the exact photo width so title, See album, and arrows always align flush with the photo edges */
        <div
          style={{
            width: `min(100%, calc(var(--slide-max-h) * ${activeRatio}))`,
          }}
          className="mx-auto flex max-w-full flex-col"
        >
          {abovePhotoSlot}

          <div
            data-protected-photo="true"
            onContextMenu={(event) => event.preventDefault()}
            onDragStart={(event) => event.preventDefault()}
            className="group relative max-h-[var(--slide-max-h)] w-full select-none overflow-hidden bg-gray-50/75"
          >
            {/* Universal padding-bottom ratio sizer works on every browser & Smart TV */}
            <div
              aria-hidden="true"
              style={{ paddingBottom: `${(100 / activeRatio).toFixed(4)}%` }}
            />

            <ProtectedCanvasImage
              key={activePhoto.src}
              src={activePhoto.src}
              blurPreviewUrl={activePhoto.blurPreviewUrl}
              alt={activePhoto.alt || "Portfolio photo"}
              eager
              fit="contain"
              className="absolute inset-0 z-10 block h-full w-full"
            />

            {images.length > 1 && (
              <>
                {/* Left 1/5 clickable zone — always neatly inside the photo frame */}
                <button
                  type="button"
                  onClick={showPreviousImage}
                  aria-label="Previous photo"
                  className="group/nav absolute inset-y-0 left-0 z-20 flex w-1/5 cursor-pointer items-center justify-start border-0 bg-transparent pl-2.5 focus:outline-none sm:pl-3 xl25:pl-4"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/35 text-black backdrop-blur-[2px] transition-all duration-200 group-hover/nav:bg-white/75 group-focus-visible/nav:opacity-100 sm:h-10 sm:w-10 lg:opacity-0 lg:group-hover:opacity-100 xl25:h-11 xl25:w-11">
                    <ArrowLeft
                      className="h-5 w-5 sm:h-[22px] sm:w-[22px] xl25:h-6 xl25:w-6"
                      strokeWidth={1.75}
                    />
                  </span>
                </button>

                {/* Right 1/5 clickable zone — always neatly inside the photo frame */}
                <button
                  type="button"
                  onClick={showNextImage}
                  aria-label="Next photo"
                  className="group/nav absolute inset-y-0 right-0 z-20 flex w-1/5 cursor-pointer items-center justify-end border-0 bg-transparent pr-2.5 focus:outline-none sm:pr-3 xl25:pr-4"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/35 text-black backdrop-blur-[2px] transition-all duration-200 group-hover/nav:bg-white/75 group-focus-visible/nav:opacity-100 sm:h-10 sm:w-10 lg:opacity-0 lg:group-hover:opacity-100 xl25:h-11 xl25:w-11">
                    <ArrowRight
                      className="h-5 w-5 sm:h-[22px] sm:w-[22px] xl25:h-6 xl25:w-6"
                      strokeWidth={1.75}
                    />
                  </span>
                </button>
              </>
            )}

            {photoOverlaySlot}
          </div>

          {belowPhotoSlot}
        </div>
      ) : (
        /* Fullscreen lightbox stage: centered on every screen with arrows neatly inside the photo frame */
        <div className="flex w-full max-w-full flex-col items-center">
          <div
            key={activePhoto.id}
            data-protected-photo="true"
            onContextMenu={(event) => event.preventDefault()}
            onDragStart={(event) => event.preventDefault()}
            style={{
              width: `min(100%, calc(var(--slide-max-h) * ${activeRatio}))`,
            }}
            className="group relative max-h-[var(--slide-max-h)] max-w-full select-none overflow-hidden bg-gray-50/60 transition-[width,max-height] duration-300 ease-out"
          >
            {/* Universal padding-bottom ratio sizer guarantees exact height cap even on older TV browsers */}
            <div
              aria-hidden="true"
              style={{ paddingBottom: `${(100 / activeRatio).toFixed(4)}%` }}
            />

            <ProtectedCanvasImage
              key={activePhoto.src}
              src={activePhoto.src}
              blurPreviewUrl={activePhoto.blurPreviewUrl}
              alt={activePhoto.alt || "Portfolio photo"}
              eager
              fit="contain"
              className="absolute inset-0 z-10 block h-full w-full"
            />

            {images.length > 1 && (
              <>
                {/* Left 1/5 clickable zone — always neatly inside the photo frame */}
                <button
                  type="button"
                  onClick={showPreviousImage}
                  aria-label="Previous photo"
                  className="group/nav absolute inset-y-0 left-0 z-20 flex w-1/5 cursor-pointer items-center justify-start border-0 bg-transparent pl-2.5 focus:outline-none sm:pl-3 xl25:pl-4"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/35 text-black backdrop-blur-[2px] transition-all duration-200 group-hover/nav:bg-white/75 group-focus-visible/nav:opacity-100 sm:h-10 sm:w-10 lg:opacity-0 lg:group-hover:opacity-100 xl25:h-11 xl25:w-11">
                    <ArrowLeft
                      className="h-5 w-5 sm:h-[22px] sm:w-[22px] xl25:h-6 xl25:w-6"
                      strokeWidth={1.75}
                    />
                  </span>
                </button>

                {/* Right 1/5 clickable zone — always neatly inside the photo frame */}
                <button
                  type="button"
                  onClick={showNextImage}
                  aria-label="Next photo"
                  className="group/nav absolute inset-y-0 right-0 z-20 flex w-1/5 cursor-pointer items-center justify-end border-0 bg-transparent pr-2.5 focus:outline-none sm:pr-3 xl25:pr-4"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/35 text-black backdrop-blur-[2px] transition-all duration-200 group-hover/nav:bg-white/75 group-focus-visible/nav:opacity-100 sm:h-10 sm:w-10 lg:opacity-0 lg:group-hover:opacity-100 xl25:h-11 xl25:w-11">
                    <ArrowRight
                      className="h-5 w-5 sm:h-[22px] sm:w-[22px] xl25:h-6 xl25:w-6"
                      strokeWidth={1.75}
                    />
                  </span>
                </button>
              </>
            )}
          </div>

          {belowPhotoSlot}
        </div>
      )}
    </div>
  );
}
