import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { ArrowUp } from "lucide-react";
import Menu from "../components/Menu";
import PageContainer from "../components/PageContainer";
import ContentContainer from "../components/ContentContainer";
import GalleryDescription from "../components/GalleryDescription";
import GalleryLayoutRenderer from "../components/GalleryLayoutRenderer";
import {
  computeUnifiedGalleryMaxWidth,
  useResponsiveTier,
  type GalleryLayoutBlockSpec,
} from "../lib/galleryLayout";
import { useSidebar } from "../context/useSidebar";
import { fetchGalleries, getAllGalleryPhotos } from "../lib/sanity";
import type { CmsGallery } from "../types/cms";

interface AlbumProps {
  // Reuse this exact page for both Photography albums and Photo Stories
  galleryType?: "album" | "photoStory";
  basePath?: string;
}

export default function Album({
  galleryType = "album",
  basePath = "/photography",
}: AlbumProps) {
  const { albumId } = useParams<{ albumId: string }>();
  const tier = useResponsiveTier();
  const { isSidebarCollapsed } = useSidebar();

  const [gallery, setGallery] = useState<CmsGallery | null>(null);
  const [isLoading, setIsLoading] = useState(true);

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
        console.error("Could not load gallery from Sanity:", error);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [galleryType, albumId]);

  const totalPhotosCount = useMemo(
    () => (gallery ? getAllGalleryPhotos(gallery).length : 0),
    [gallery],
  );

  if (isLoading) {
    return (
      <PageContainer>
        <Menu />
        <ContentContainer
          title={albumId || ""}
          showTitleOnTablet={true}
          centerTitle={true}
          hideBackButton={true}
        >
          <p className="text-gray-400">Loading...</p>
        </ContentContainer>
      </PageContainer>
    );
  }

  if (!gallery) {
    return (
      <PageContainer>
        <Menu />
        <ContentContainer
          title="Not found"
          showTitleOnTablet={true}
          showTitleOnDesktop={true}
          centerTitle={true}
          hideBackButton={true}
        >
          <p className="text-center text-gray-500">Gallery not found.</p>
        </ContentContainer>
      </PageContainer>
    );
  }

  const encodedTitle = encodeURIComponent(gallery.title);
  const hasDescription =
    Boolean(gallery.mainDescription && gallery.mainDescription.length > 0) ||
    Boolean(gallery.secondaryNote && gallery.secondaryNote.trim().length > 0);

  const hasCustomSections = Boolean(
    gallery.sections && gallery.sections.length > 0,
  );
  const isSectionsMode =
    gallery.galleryMode === "sections" ||
    (!gallery.galleryMode && hasCustomSections && gallery.photos.length === 0);
  const showSections =
    isSectionsMode || (!gallery.galleryMode && hasCustomSections);
  const showSinglePhotos = !isSectionsMode && gallery.photos.length > 0;
  const fillLastRow = true;

  // Compute ONE unified max-width across ALL sectors in this gallery so every sector shares
  // identical razor-straight left & right edges (and centered sector headlines align on one centerline).
  const sectionSpecs: GalleryLayoutBlockSpec[] = showSections
    ? (gallery.sections || [])
        .filter((section) => section.photos && section.photos.length > 0)
        .map((section) => {
          const sectionLayout =
            section.sectionLayoutType === "hero" ||
            (!section.sectionLayoutType &&
              section.layoutPreset === "hero-grid")
              ? "hero-grid"
              : "justified";
          const sectionCols =
            section.sectionLayoutType === "hero"
              ? section.heroColumns ?? section.columns ?? 2
              : section.columns ?? 3;
          return {
            photos: section.photos,
            layoutPreset: sectionLayout,
            columns: sectionCols,
            fillLastRow,
          };
        })
    : [];

  const unifiedSectionsMaxWidth =
    sectionSpecs.length > 0
      ? computeUnifiedGalleryMaxWidth(sectionSpecs, tier)
      : undefined;

  // Follow the exact layout & column count saved in Sanity (Normal Grid, 1 Big + Grid, or Multi-Sector)
  // Always use natural-ratio Justified Mosaic (never legacy 3:2 padded uniform boxes).
  const galleryLayout =
    gallery.galleryMode === "hero" ||
    (!gallery.galleryMode && gallery.layoutPreset === "hero-grid")
      ? "hero-grid"
      : "justified";
  const galleryCols =
    gallery.galleryMode === "hero"
      ? gallery.heroGridColumns ?? gallery.photosPerRow ?? 2
      : gallery.photosPerRow ?? 2;

  // Compute one overall gallery column width across all blocks (sectors OR normal/hero)
  // so when the desktop sidebar is collapsed, Title + Description + ALL photos + Back to Top
  // center cleanly as one unified razor-straight column!
  const overallBlocks: GalleryLayoutBlockSpec[] = [
    ...sectionSpecs,
    ...(showSinglePhotos
      ? [
          {
            photos: gallery.photos,
            layoutPreset: galleryLayout,
            columns: galleryCols,
            fillLastRow,
          } satisfies GalleryLayoutBlockSpec,
        ]
      : []),
  ];
  const unifiedAlbumMaxWidth =
    overallBlocks.length > 0
      ? computeUnifiedGalleryMaxWidth(overallBlocks, tier)
      : undefined;

  const descriptionNode = hasDescription ? (
    <GalleryDescription
      mainDescription={gallery.mainDescription}
      secondaryNote={gallery.secondaryNote}
    />
  ) : null;

  const albumHeader = (
    <header className="mb-8 max-w-[820px] sm:mb-10 lg:mb-11 xl:max-w-[880px] xl2:max-w-[1120px] xl25:max-w-[1440px]">
      <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
        <h1 className="text-[24px] font-normal leading-tight text-gray-700 sm:text-[27px] lg:text-[28px] xl2:text-[34px] xl25:text-[40px] xxl:text-[50px]">
          {gallery.title}
        </h1>
        {gallery.years && (
          <span className="text-sm text-gray-400 sm:text-[15px] xl2:text-[18px] xl25:text-[21px] xxl:text-[26px]">
            {gallery.years}
          </span>
        )}
      </div>
      {descriptionNode && (
        <div className="mt-3.5 lg:mt-4">{descriptionNode}</div>
      )}
    </header>
  );

  return (
    <PageContainer>
      <Menu />

      <ContentContainer hideBackButton={true}>
        <div
          className={`w-full max-w-[2200px] xxl:max-w-[2600px] ${
            isSidebarCollapsed ? "lg:mx-auto" : ""
          }`}
        >
          <div
            style={
              isSidebarCollapsed && unifiedAlbumMaxWidth
                ? { maxWidth: unifiedAlbumMaxWidth }
                : undefined
            }
            className={`w-full ${isSidebarCollapsed ? "lg:mx-auto" : ""}`}
          >
            {albumHeader}

            {totalPhotosCount === 0 ? (
              <p className="text-center text-gray-400">
                No photos in this gallery yet.
              </p>
            ) : (
              <div className="space-y-12 lg:space-y-16">
                {/* 1. Custom Multi-Sector Chapters */}
                {showSections &&
                  gallery.sections?.map((section, sectionIdx) => {
                    if (!section.photos || section.photos.length === 0) {
                      return null;
                    }

                    const sectionLayout =
                      section.sectionLayoutType === "hero" ||
                      (!section.sectionLayoutType &&
                        section.layoutPreset === "hero-grid")
                        ? "hero-grid"
                        : "justified";
                    const sectionCols =
                      section.sectionLayoutType === "hero"
                        ? section.heroColumns ?? section.columns ?? 2
                        : section.columns ?? 3;

                    const sectionHeader =
                      section.sectionTitle || section.sectionDescription ? (
                        <header className="mx-auto mb-5 max-w-[780px] text-center sm:mb-6 xl:max-w-[860px] xl2:max-w-[1060px] xl25:max-w-[1360px]">
                          {section.sectionTitle && (
                            <h2 className="text-sm font-normal tracking-wide text-gray-600 sm:text-[15px] xl2:text-[18px] xl25:text-[21px] xxl:text-[25px]">
                              {section.sectionTitle}
                            </h2>
                          )}
                          {section.sectionDescription && (
                            <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-gray-400 sm:text-sm xl2:text-[16px] xl25:text-[18px] xxl:text-[22px]">
                              {section.sectionDescription}
                            </p>
                          )}
                        </header>
                      ) : null;

                    return (
                      <section key={section._key}>
                        <GalleryLayoutRenderer
                          photos={section.photos}
                          galleryTitle={gallery.title}
                          basePath={basePath}
                          encodedTitle={encodedTitle}
                          layoutPreset={sectionLayout}
                          columns={sectionCols}
                          isFirstSection={sectionIdx === 0}
                          fillLastRow={fillLastRow}
                          header={sectionHeader}
                          useUnifiedMaxWidth={true}
                          unifiedMaxWidth={unifiedSectionsMaxWidth}
                        />
                      </section>
                    );
                  })}

                {/* 2. Standard Photos List (Normal 1–6 and 1/2–1/6 hero modes) */}
                {showSinglePhotos && (
                  <GalleryLayoutRenderer
                    photos={gallery.photos}
                    galleryTitle={gallery.title}
                    basePath={basePath}
                    encodedTitle={encodedTitle}
                    layoutPreset={galleryLayout}
                    columns={galleryCols}
                    isFirstSection={!showSections}
                    fillLastRow={fillLastRow}
                  />
                )}
              </div>
            )}

            {/* Quiet Back to Top link on tall albums */}
            {totalPhotosCount >= 6 && (
              <div className="mt-14 flex justify-center">
                <button
                  type="button"
                  onClick={() =>
                    window.scrollTo({ top: 0, behavior: "smooth" })
                  }
                  className="inline-flex items-center gap-1.5 border-0 bg-transparent px-3 py-1.5 text-xs tracking-wide text-gray-400 transition-colors hover:text-gray-900 focus:outline-none xl2:text-sm xl25:text-base"
                >
                  <ArrowUp className="h-3.5 w-3.5 xl2:h-4 xl2:w-4" />
                  <span>Back to Top</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </ContentContainer>
    </PageContainer>
  );
}
