import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import PageContainer from "../components/PageContainer";
import Menu from "../components/Menu";
import SliderImage, { type SlideImageItem } from "../components/SliderImage";
import shuffleArray from "../functions/shuffleArr";
import {
  MAIN_CONTENT_PADDING,
  MAIN_CONTENT_PADDING_COLLAPSED,
} from "../context/spacingClasses";
import { useSidebar } from "../context/useSidebar";
import {
  buildOptimizedImageUrl,
  fetchSlideshowPhotos,
  getBlurPreviewUrl,
  getImageAspectRatio,
  getResponsiveSlideWidth,
} from "../lib/sanity";

// Reserve clean top/bottom breathing room + album link bar so photos never clip (works on old TV browsers too)
const SLIDESHOW_MAX_H_WITH_BAR =
  "[--slide-max-h:calc(var(--vh-full)*0.64)] lg:[--slide-max-h:calc(var(--vh-full)-134px)] xl2:[--slide-max-h:calc(var(--vh-full)-150px)] xl25:[--slide-max-h:calc(var(--vh-full)-178px)]";

export default function Slideshow() {
  const { isSidebarCollapsed } = useSidebar();
  const [slides, setSlides] = useState<SlideImageItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [slideWidth] = useState(getResponsiveSlideWidth);

  useEffect(() => {
    let isMounted = true;

    fetchSlideshowPhotos()
      .then((photos) => {
        if (!isMounted) return;

        let mappedSlides: SlideImageItem[] = photos.map((photo) => {
          const basePath =
            photo.galleryType === "photoStory"
              ? "/photo-stories"
              : "/photography";
          return {
            id: photo.photoKey,
            src: buildOptimizedImageUrl(photo.image, {
              width: slideWidth,
              quality: 92,
            }),
            blurPreviewUrl: getBlurPreviewUrl(photo.image),
            aspectRatio: getImageAspectRatio(photo.image),
            albumTitle: photo.galleryTitle,
            albumPath: `${basePath}/${encodeURIComponent(photo.galleryTitle)}`,
            alt: photo.altText || photo.galleryTitle,
          };
        });

        // Shuffle for a fresh random sequence on every visit
        mappedSlides = shuffleArray(mappedSlides);

        // Always open on a horizontal/landscape frame (ratio >= 1.25, never tall portrait or square)
        // while keeping the opening photo completely random on every visit/refresh.
        const firstLandscapeIndex = mappedSlides.findIndex(
          (slide) => (slide.aspectRatio ?? 0) >= 1.25,
        );
        if (firstLandscapeIndex > 0) {
          const [openingSlide] = mappedSlides.splice(firstLandscapeIndex, 1);
          mappedSlides.unshift(openingSlide);
        }

        setSlides(mappedSlides);
        setActiveIndex(0);
      })
      .catch((error) => {
        console.error("Could not load Slideshow photos from Sanity:", error);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [slideWidth]);

  const handleSlideChange = useCallback((nextIndex: number) => {
    setActiveIndex(nextIndex);
  }, []);

  const activeSlide = slides[activeIndex];
  const albumTitle = activeSlide?.albumTitle || "";
  const albumPath = activeSlide?.albumPath || "/photography";

  const abovePhotoSlot = activeSlide ? (
    <div className="mb-2.5 flex justify-center">
      <Link
        to={albumPath}
        aria-label={`Open ${albumTitle} album`}
        className="group inline-flex max-w-full items-center gap-2 text-xs uppercase tracking-[0.18em] text-gray-500 transition-colors hover:text-gray-900 xl2:text-[14px] xl25:text-[16px] xxl:text-[20px]"
      >
        <span className="truncate">{albumTitle}</span>
        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-gaga transition-transform duration-150 group-hover:translate-x-0.5 xl2:h-4 xl2:w-4 xl25:h-[18px] xl25:w-[18px]" />
      </Link>
    </div>
  ) : undefined;

  return (
    <PageContainer>
      <Menu />

      {/* Top-aligned: sticks neatly below the nav on mobile/tablet, and flush with GAGALENS on desktop & 2560px+ */}
      <main
        className={`flex min-h-0 flex-1 flex-col bg-white pb-8 transition-[padding] duration-150 ease-out lg:h-[var(--vh-full)] lg:pb-8 ${
          isSidebarCollapsed ? MAIN_CONTENT_PADDING_COLLAPSED : MAIN_CONTENT_PADDING
        }`}
      >
        <h1 className="sr-only">Slideshow</h1>

        {isLoading ? (
          <div className="flex h-[calc(var(--vh-full)*0.68)] min-h-0 w-full shrink-0 items-start justify-center [--slide-max-h:calc(var(--vh-full)*0.68)] lg:h-full lg:flex-1 lg:[--slide-max-h:calc(var(--vh-full)-92px)] xl2:[--slide-max-h:calc(var(--vh-full)-108px)] xl25:[--slide-max-h:calc(var(--vh-full)-152px)] xxl:[--slide-max-h:calc(var(--vh-full)-188px)]">
            <div
              aria-label="Loading slideshow"
              style={{
                width: "min(100%, calc(var(--slide-max-h) * 1.5))",
              }}
              className="relative max-h-[var(--slide-max-h)] max-w-full animate-pulse overflow-hidden bg-gray-100/70"
            >
              <div aria-hidden="true" style={{ paddingBottom: "66.6667%" }} />
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 w-full flex-1">
            <SliderImage
              images={slides}
              startIndex={activeIndex}
              align="top"
              stageMaxHeightClass={SLIDESHOW_MAX_H_WITH_BAR}
              abovePhotoSlot={abovePhotoSlot}
              onSlideChange={handleSlideChange}
            />
          </div>
        )}
      </main>
    </PageContainer>
  );
}
