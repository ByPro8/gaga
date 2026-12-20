import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import SliderImage, { type SlideImageItem } from "../components/SliderImage";
import PhotoFilmstrip from "../components/PhotoFilmstrip";
import {
  buildOptimizedImageUrl,
  fetchGalleries,
  getAllGalleryPhotos,
  getBlurPreviewUrl,
  getImageAspectRatio,
  getResponsiveSlideWidth,
} from "../lib/sanity";
import type { CmsGallery } from "../types/cms";

interface FromAlbumSlidesProps {
  galleryType?: "album" | "photoStory";
  basePath?: string;
}

// Always guarantee comfortable top & bottom white margins + room for the strip & counter
// across phones, laptops, 4K monitors, AND older Smart TV browsers via var(--vh-full).
const MAX_HEIGHT_NO_STRIP =
  "[--slide-max-h:calc(var(--vh-full)-120px)] sm:[--slide-max-h:calc(var(--vh-full)-108px)] lg:[--slide-max-h:calc(var(--vh-full)-116px)] xl2:[--slide-max-h:calc(var(--vh-full)-132px)]";
const MAX_HEIGHT_WITH_STRIP =
  "[--slide-max-h:calc(var(--vh-full)-188px)] sm:[--slide-max-h:calc(var(--vh-full)-184px)] lg:[--slide-max-h:calc(var(--vh-full)-192px)] xl2:[--slide-max-h:calc(var(--vh-full)-208px)]";

// Pure white distraction-free fullscreen gallery view with toggleable infinite circular filmstrip
export default function FromAlbumSlides({
  galleryType = "album",
  basePath = "/photography",
}: FromAlbumSlidesProps) {
  const navigate = useNavigate();
  const { albumId, photoId } = useParams<{
    albumId: string;
    photoId: string;
  }>();

  const [gallery, setGallery] = useState<CmsGallery | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRiverVisible, setIsRiverVisible] = useState(true);
  const [slideWidth] = useState(getResponsiveSlideWidth);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);

    fetchGalleries(galleryType)
      .then((allGalleries) => {
        if (!isMounted) return;
        const matched = allGalleries.find((item) => item.title === albumId);
        setGallery(matched || null);
      })
      .catch((error) => {
        console.error("Could not load gallery slides from Sanity:", error);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [galleryType, albumId]);

  const slideImages: SlideImageItem[] = useMemo(() => {
    if (!gallery) return [];
    return getAllGalleryPhotos(gallery).map((photo) => ({
      id: photo._key,
      src: buildOptimizedImageUrl(photo, { width: slideWidth, quality: 92 }),
      thumbSrc: buildOptimizedImageUrl(photo, { width: 180, quality: 70 }),
      blurPreviewUrl: getBlurPreviewUrl(photo),
      aspectRatio: getImageAspectRatio(photo),
      alt: photo.altText || photo.cornerNote || gallery.title,
    }));
  }, [gallery, slideWidth]);

  const albumPath = albumId
    ? `${basePath}/${encodeURIComponent(albumId)}`
    : basePath;

  const currentIndex = useMemo(() => {
    const found = slideImages.findIndex((slide) => slide.id === photoId);
    return found === -1 ? 0 : found;
  }, [slideImages, photoId]);

  const handleSlideChange = useCallback(
    (_nextIndex: number, activeSlide: SlideImageItem) => {
      if (!albumId) return;
      // Replace history entry so browser Back returns cleanly to the album grid
      navigate(
        `${basePath}/${encodeURIComponent(albumId)}/${activeSlide.id}`,
        { replace: true },
      );
    },
    [albumId, basePath, navigate],
  );

  const handleSelectThumbnail = useCallback(
    (index: number) => {
      const target = slideImages[index];
      if (!target || index === currentIndex) return;
      handleSlideChange(index, target);
    },
    [slideImages, currentIndex, handleSlideChange],
  );

  const handleBackToAlbum = useCallback(() => {
    navigate(albumPath);
  }, [navigate, albumPath]);

  if (isLoading) {
    return (
      <div className="flex h-[var(--vh-full)] w-full items-center justify-center bg-white p-8 text-gray-400">
        Loading...
      </div>
    );
  }

  if (!gallery || slideImages.length === 0) {
    return (
      <div className="flex h-[var(--vh-full)] w-full flex-col items-center justify-center gap-4 bg-white p-8 text-gray-500">
        <p>Photo not found.</p>
        <Link
          to={basePath}
          className="text-sm text-gray-600 underline underline-offset-4 hover:text-black"
        >
          Back to gallery
        </Link>
      </div>
    );
  }

  const hasMultiplePhotos = slideImages.length > 1;
  const showToggleRiver = hasMultiplePhotos && isRiverVisible;

  const stageMaxHeightClass = showToggleRiver
    ? MAX_HEIGHT_WITH_STRIP
    : MAX_HEIGHT_NO_STRIP;

  return (
    <div className="relative flex h-[var(--vh-full)] w-full flex-col items-center justify-center overflow-hidden bg-white px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-7">
      {/* Floated top-right × button scaled proportionally across mobile -> 4K */}
      <Link
        to={albumPath}
        aria-label={`Close and return to ${gallery.title}`}
        className="absolute right-3 top-2.5 z-30 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-600 transition-colors hover:bg-gray-100/80 hover:text-black sm:right-4 sm:top-3 sm:h-10 sm:w-10 lg:right-5 lg:top-4 xl2:right-6 xl2:top-5 xl2:h-11 xl2:w-11 xl25:right-8 xl25:top-6 xl25:h-12 xl25:w-12 xxl:h-14 xxl:w-14"
      >
        <X
          className="h-5 w-5 sm:h-[22px] sm:w-[22px] xl2:h-6 xl2:w-6 xl25:h-7 xl25:w-7 xxl:h-8 xxl:w-8"
          strokeWidth={1.75}
        />
      </Link>

      {/* Vertically centered unit: Photo -> Strip (when shown) -> 1/N + Hide/Show strip */}
      <main className="flex min-h-0 w-full flex-col items-center justify-center">
        <SliderImage
          images={slideImages}
          startIndex={currentIndex}
          stageMaxHeightClass={stageMaxHeightClass}
          onSlideChange={handleSlideChange}
          onEscape={handleBackToAlbum}
          belowPhotoSlot={
            hasMultiplePhotos ? (
              <div className="flex w-full flex-col items-center">
                <div
                  aria-hidden={!showToggleRiver}
                  className={`grid w-full max-w-[920px] transition-[grid-template-rows,opacity,margin] duration-300 ease-out ${
                    showToggleRiver
                      ? "mt-2.5 grid-rows-[1fr] opacity-100 sm:mt-3"
                      : "pointer-events-none mt-0 grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden px-2 sm:px-8">
                    <PhotoFilmstrip
                      images={slideImages}
                      activeIndex={currentIndex}
                      onSelect={handleSelectThumbnail}
                      size="md"
                      activeIndicator="ring"
                      alwaysCenter
                    />
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-center gap-3.5 sm:mt-3">
                  <span className="text-xs tabular-nums text-gray-400 xl2:text-[14px] xl25:text-[16px]">
                    {currentIndex + 1} / {slideImages.length}
                  </span>

                  <button
                    type="button"
                    onClick={() => setIsRiverVisible((visible) => !visible)}
                    aria-expanded={isRiverVisible}
                    className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-[11px] text-gray-500 transition-colors hover:border-gaga hover:text-gray-900 focus:outline-none xl2:px-3 xl2:py-1 xl2:text-[13px] xl25:text-[15px]"
                  >
                    {isRiverVisible ? (
                      <>
                        <ChevronDown className="h-3 w-3 text-gray-400 xl2:h-3.5 xl2:w-3.5" />
                        <span>Hide strip</span>
                      </>
                    ) : (
                      <>
                        <ChevronUp className="h-3 w-3 text-gaga xl2:h-3.5 xl2:w-3.5" />
                        <span>Show strip</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : undefined
          }
        />
      </main>
    </div>
  );
}
