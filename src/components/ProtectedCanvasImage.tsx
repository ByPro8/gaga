import { useEffect, useRef, useState } from "react";

interface ProtectedCanvasImageProps {
  src: string;
  alt: string;
  blurPreviewUrl?: string;
  eager?: boolean;
  fit?: "cover" | "contain";
  className?: string;
  /** Subtle fade + micro-settle animation when photo finishes decoding */
  smoothReveal?: boolean;
  onReady?: () => void;
}

// Track URLs already decoded in this browser session so return visits to an album
// paint immediately with zero 500ms fade-in delay, while first-time views still glide in.
const MAX_TRACKED_URLS = 600;
const loadedImageUrls = new Set<string>();

function rememberLoadedUrl(url: string) {
  if (loadedImageUrls.size >= MAX_TRACKED_URLS) {
    const oldest = loadedImageUrls.values().next().value;
    if (oldest) loadedImageUrls.delete(oldest);
  }
  loadedImageUrls.add(url);
}

// One shared IntersectionObserver for the whole app (instead of 1 observer per photo)
// so 50+ photo albums stay ultra-lightweight and fast on phones.
const observerCallbacks = new Map<Element, () => void>();
let sharedObserver: IntersectionObserver | null = null;

function observeVisible(element: Element, onVisible: () => void): () => void {
  if (typeof IntersectionObserver === "undefined") {
    onVisible();
    return () => {};
  }

  if (!sharedObserver) {
    sharedObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const callback = observerCallbacks.get(entry.target);
          if (callback) {
            observerCallbacks.delete(entry.target);
            sharedObserver?.unobserve(entry.target);
            callback();
          }
        }
      },
      { rootMargin: "350px 0px" },
    );
  }

  observerCallbacks.set(element, onVisible);
  sharedObserver.observe(element);

  return () => {
    observerCallbacks.delete(element);
    sharedObserver?.unobserve(element);
  };
}

/**
 * Single centralized image renderer for the entire portfolio:
 * - Renders inside a CORS-tainted <canvas> (blocks Chrome image-downloader extensions)
 * - Uses one shared IntersectionObserver for fast lazy loading
 * - Draws blur preview on a background canvas so 20px LQIP never shrinks layout boxes
 * - Smooth, barely-perceptible 500ms opacity + 0.8% scale settle on reveal
 * - Frees GPU will-change hints after reveal and releases canvas memory on unmount
 */
export default function ProtectedCanvasImage({
  src,
  alt,
  blurPreviewUrl,
  eager = false,
  fit = "cover",
  className = "",
  smoothReveal = true,
  onReady,
}: ProtectedCanvasImageProps) {
  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const blurCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const isPreviouslyLoaded = Boolean(src && loadedImageUrls.has(src));
  const [shouldLoad, setShouldLoad] = useState(eager || isPreviouslyLoaded);
  const [isLoaded, setIsLoaded] = useState(false);
  const [skipTransition, setSkipTransition] = useState(isPreviouslyLoaded);
  const [hasBlurDrawn, setHasBlurDrawn] = useState(false);

  // Sync eager prop changes or reset load state when src changes
  useEffect(() => {
    const alreadySeen = Boolean(src && loadedImageUrls.has(src));
    if (eager || alreadySeen) {
      setShouldLoad(true);
    }
    setIsLoaded(false);
    setSkipTransition(alreadySeen);
    setHasBlurDrawn(false);
  }, [eager, src]);

  // Lazy-load photos via the shared observer just before they enter the viewport
  useEffect(() => {
    if (eager || shouldLoad) return;
    const canvas = mainCanvasRef.current;
    if (!canvas) {
      setShouldLoad(true);
      return;
    }

    return observeVisible(canvas, () => setShouldLoad(true));
  }, [eager, shouldLoad]);

  // Draw optional tiny blur preview onto a separate background canvas
  useEffect(() => {
    if (!blurPreviewUrl) return;
    const blurCanvas = blurCanvasRef.current;
    if (!blurCanvas) return;

    let isCancelled = false;
    const blurImg = new Image();

    const drawBlur = () => {
      if (isCancelled || blurImg.naturalWidth <= 0) return;
      const ctx = blurCanvas.getContext("2d");
      if (!ctx) return;
      blurCanvas.width = blurImg.naturalWidth;
      blurCanvas.height = blurImg.naturalHeight;
      ctx.drawImage(
        blurImg,
        0,
        0,
        blurImg.naturalWidth,
        blurImg.naturalHeight,
      );
      setHasBlurDrawn(true);
    };

    blurImg.onload = drawBlur;
    blurImg.src = blurPreviewUrl;
    if (blurImg.complete && blurImg.naturalWidth > 0) {
      drawBlur();
    }

    return () => {
      isCancelled = true;
      blurImg.onload = null;
    };
  }, [blurPreviewUrl]);

  // Load full image off-DOM WITHOUT crossOrigin so the <canvas> stays tainted
  useEffect(() => {
    if (!shouldLoad || !src) return;
    const canvas = mainCanvasRef.current;
    if (!canvas) return;

    let isCancelled = false;
    let frameId: number | null = null;
    const loader = new Image();
    loader.decoding = "async";

    const drawFull = (wasInstant: boolean) => {
      if (isCancelled || loader.naturalWidth <= 0) return;
      loader.onload = null;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      canvas.width = loader.naturalWidth;
      canvas.height = loader.naturalHeight;
      ctx.drawImage(loader, 0, 0, loader.naturalWidth, loader.naturalHeight);
      rememberLoadedUrl(src);

      if (wasInstant) {
        setSkipTransition(true);
        setIsLoaded(true);
        onReadyRef.current?.();
        return;
      }

      // Reveal on the next animation frame so the subtle transition always glides smoothly
      frameId = window.requestAnimationFrame(() => {
        if (!isCancelled) {
          setIsLoaded(true);
          onReadyRef.current?.();
        }
      });
    };

    const wasAlreadyCached = loadedImageUrls.has(src);
    loader.onload = () => drawFull(wasAlreadyCached);
    loader.onerror = () => {
      if (!isCancelled) {
        setIsLoaded(true);
        onReadyRef.current?.();
      }
    };
    loader.src = src;

    if (loader.complete && loader.naturalWidth > 0) {
      drawFull(wasAlreadyCached);
    }

    return () => {
      isCancelled = true;
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      loader.onload = null;
      loader.onerror = null;
    };
  }, [shouldLoad, src]);

  // Release canvas backing GPU memory on unmount (important for long 50-photo albums on iOS)
  useEffect(() => {
    const mainCanvas = mainCanvasRef.current;
    const blurCanvas = blurCanvasRef.current;
    return () => {
      if (mainCanvas) {
        mainCanvas.width = 0;
        mainCanvas.height = 0;
      }
      if (blurCanvas) {
        blurCanvas.width = 0;
        blurCanvas.height = 0;
      }
    };
  }, []);

  const objectFitClass = fit === "contain" ? "object-contain" : "object-cover";
  const revealClass =
    skipTransition && isLoaded
      ? "opacity-100 scale-100"
      : smoothReveal
        ? isLoaded
          ? "opacity-100 scale-100"
          : "opacity-0 scale-[1.008] will-change-[opacity,transform]"
        : isLoaded
          ? "opacity-100"
          : "opacity-0";

  const transitionClass = skipTransition
    ? "transition-none"
    : "transition-[opacity,transform] duration-500 ease-out";

  return (
    <>
      {blurPreviewUrl ? (
        <canvas
          ref={blurCanvasRef}
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-0 h-full w-full scale-105 select-none object-cover blur-xl ${
            skipTransition
              ? "transition-none"
              : "transition-opacity duration-500 ease-out"
          } ${hasBlurDrawn && !isLoaded ? "opacity-90" : "opacity-0"}`}
        />
      ) : (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-0 bg-gray-100 ${
            skipTransition
              ? "transition-none"
              : "transition-opacity duration-500 ease-out"
          } ${isLoaded ? "opacity-0" : "animate-pulse opacity-100"}`}
        />
      )}

      <canvas
        ref={mainCanvasRef}
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt === "" ? true : undefined}
        draggable={false}
        onContextMenu={(event) => event.preventDefault()}
        onDragStart={(event) => event.preventDefault()}
        className={`pointer-events-none select-none ${transitionClass} ${objectFitClass} ${revealClass} ${className}`}
      />
    </>
  );
}
