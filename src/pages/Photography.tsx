import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Menu from "../components/Menu";
import LazyImage from "../components/LazyImage";
import PageContainer from "../components/PageContainer";
import ContentContainer from "../components/ContentContainer";
import { useSiteSettings } from "../context/SiteSettingsContext";
import {
  buildOptimizedImageUrl,
  fetchGalleries,
  getBlurPreviewUrl,
} from "../lib/sanity";
import type { CmsGallery } from "../types/cms";

interface PhotographyProps {
  // Reuse this exact page for both Photography ("album") and Photo Stories ("photoStory")
  galleryType?: "album" | "photoStory";
  basePath?: string;
  pageTitle?: string;
}

// Clean automatic responsive cover grid for both Photography and Photo Stories:
// Phone (< 640px): 1 | Tablet & Small Laptop (640–1279px): 2 | Laptop (1280–1899px): 3 | Full HD+ (1900px+): 4
const GALLERY_OVERVIEW_MAX_W =
  "max-w-[1920px] xl25:max-w-[2200px] xxl:max-w-[2600px]";
const GALLERY_OVERVIEW_GRID =
  "grid-cols-1 sm:grid-cols-2 lg2:grid-cols-3 xl2:grid-cols-4";

export default function Photography({
  galleryType = "album",
  basePath = "/photography",
  pageTitle = "Photography",
}: PhotographyProps) {
  const { settings } = useSiteSettings();
  const [galleries, setGalleries] = useState<CmsGallery[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const isStories = galleryType === "photoStory";

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);

    fetchGalleries(galleryType)
      .then((data) => {
        if (isMounted) setGalleries(data);
      })
      .catch((error) => {
        console.error(`Could not load ${galleryType} list from Sanity:`, error);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [galleryType]);

  const storiesIntro = settings?.photoStoriesIntro?.trim() || "";

  const storiesHeader = (
    <header className="mb-8 max-w-[820px] lg:mb-11 xl:max-w-[880px] xl2:max-w-[1120px] xl25:max-w-[1440px]">
      <h1 className="block text-[24px] font-normal leading-tight text-gray-600 sm:hidden lg:block lg:text-[28px] xl2:text-[34px] xl25:text-[40px]">
        Stories
      </h1>
      {storiesIntro && (
        <p className="mt-3 whitespace-pre-line text-sm leading-[1.75] text-gray-500 sm:mt-0 sm:text-[15px] lg:mt-4 lg:text-[16px] xl2:text-[19px] xl25:text-[22px] xxl:text-[26px]">
          {storiesIntro}
        </p>
      )}
    </header>
  );

  return (
    <PageContainer>
      <Menu />

      <ContentContainer innerMaxWidthClass={GALLERY_OVERVIEW_MAX_W}>
        {isStories ? (
          storiesHeader
        ) : (
          <h1 className="sr-only">{pageTitle}</h1>
        )}

        <div className={`grid gap-6 lg:gap-7 ${GALLERY_OVERVIEW_GRID}`}>
          {isLoading ? (
            <p className="text-gray-400">Loading...</p>
          ) : galleries.length === 0 ? (
            <p className="text-gray-400">No items published yet.</p>
          ) : (
            galleries.map((gallery, index) => {
              const coverWidth =
                typeof window !== "undefined" && window.innerWidth < 640
                  ? 720
                  : typeof window !== "undefined" &&
                      (window.innerWidth >= 1900 ||
                        (window.devicePixelRatio || 1) >= 1.5)
                    ? 1050
                    : 850;
              const coverUrl = buildOptimizedImageUrl(gallery.coverImage, {
                width: coverWidth,
                quality: 84,
              });
              const blurPreview = getBlurPreviewUrl(gallery.coverImage);

              return (
                <Link
                  key={gallery._id}
                  to={`${basePath}/${encodeURIComponent(gallery.title)}`}
                  className="group block"
                >
                  {/* Universal padding-bottom 1:1 square frame works on all browsers including older Smart TVs */}
                  <div className="relative w-full overflow-hidden bg-gray-100 pb-[100%] transition-opacity duration-300 group-hover:opacity-90">
                    <div className="absolute inset-0">
                      {coverUrl && (
                        <LazyImage
                          src={coverUrl}
                          blurPreviewUrl={blurPreview}
                          alt={gallery.title}
                          eager={index < 3}
                        />
                      )}
                    </div>
                  </div>

                  {/* Photography hides cover labels (titles sit inside the cover art);
                      Photo Stories shows clean Title + Years stacked underneath like gagalens.com */}
                  {isStories && (
                    <div className="mt-2.5">
                      <h2 className="text-[15px] leading-snug text-gray-700 transition-colors group-hover:text-black xl2:text-[18px] xl25:text-[21px] xxl:text-[25px]">
                        {gallery.title}
                      </h2>
                      {gallery.years && (
                        <p className="mt-0.5 text-xs text-gray-400 xl2:text-[14px] xl25:text-[16px] xxl:text-[19px]">
                          {gallery.years}
                        </p>
                      )}
                    </div>
                  )}
                </Link>
              );
            })
          )}
        </div>
      </ContentContainer>
    </PageContainer>
  );
}
