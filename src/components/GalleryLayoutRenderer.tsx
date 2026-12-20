import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import LazyImage from "./LazyImage";
import {
  buildOptimizedImageUrl,
  getBlurPreviewUrl,
  getImageAspectRatio,
  getResponsiveSlideWidth,
} from "../lib/sanity";
import {
  chunkIntoRows,
  computeUnifiedGalleryMaxWidth,
  getActiveRowTarget,
  useResponsiveTier,
  type ResponsiveTier,
} from "../lib/galleryLayout";
import type {
  CmsGalleryPhoto,
  GalleryColumns,
  GalleryLayoutPreset,
} from "../types/cms";

interface GalleryLayoutRendererProps {
  photos: CmsGalleryPhoto[];
  galleryTitle: string;
  basePath: string;
  encodedTitle: string;
  layoutPreset?: GalleryLayoutPreset;
  columns?: GalleryColumns;
  isFirstSection?: boolean;
  /** When true (Photo Albums), partial last rows stretch edge-to-edge; when false (Photo Stories), keep trailing spacers */
  fillLastRow?: boolean;
  /** Optional sector header rendered inside the exact photo-grid width so centered titles align dead-center over the images */
  header?: ReactNode;
  /** When true (Multi-Sector albums), use the album-wide unifiedMaxWidth so every sector shares identical left & right edges */
  useUnifiedMaxWidth?: boolean;
  unifiedMaxWidth?: string;
}

function getWidthForColumns(cols: number, tier: ResponsiveTier): number {
  if (tier === "mobile") {
    return cols <= 1 ? 1000 : 600;
  }

  const isHiResDesktop =
    tier === "desktop" &&
    typeof window !== "undefined" &&
    (window.innerWidth >= 1900 || (window.devicePixelRatio || 1) >= 1.5);

  if (isHiResDesktop) {
    if (cols <= 1) return 2000;
    if (cols === 2) return 1500;
    if (cols === 3) return 1050;
    if (cols === 4) return 820;
    if (cols === 5) return 700;
    return 600;
  }

  if (cols <= 1) return 1400;
  if (cols === 2) return 1050;
  if (cols === 3) return 780;
  if (cols <= 5) return 600;
  return 480;
}

export default function GalleryLayoutRenderer({
  photos,
  galleryTitle,
  basePath,
  encodedTitle,
  layoutPreset = "justified",
  columns = 2,
  isFirstSection = true,
  fillLastRow = true,
  header,
  useUnifiedMaxWidth = false,
  unifiedMaxWidth,
}: GalleryLayoutRendererProps) {
  const tier = useResponsiveTier();

  if (photos.length === 0) {
    return null;
  }

  const getAlt = (photo: CmsGalleryPhoto) =>
    photo.altText || photo.cornerNote || galleryTitle;

  const getSlidePath = (photo: CmsGalleryPhoto) =>
    `${basePath}/${encodedTitle}/${photo._key}`;

  // Full-width uncropped print block capped at 80% screen height (works on all browsers & Smart TVs)
  const renderSinglePrint = (photo: CmsGalleryPhoto, isEager: boolean) => {
    const ratio = getImageAspectRatio(photo);
    const singleWidth = Math.min(getResponsiveSlideWidth(), 2200);
    const src = buildOptimizedImageUrl(photo, {
      width: singleWidth,
      quality: 88,
    });
    const blur = getBlurPreviewUrl(photo);

    return (
      <Link
        key={photo._key}
        to={getSlidePath(photo)}
        className="group flex w-full justify-center transition-opacity duration-200 hover:opacity-90"
      >
        <div
          style={{
            width: `min(100%, calc(var(--vh-full) * 0.80 * ${ratio}))`,
          }}
          className="relative max-h-[calc(var(--vh-full)*0.80)] max-w-full overflow-hidden bg-gray-50/75"
        >
          <div
            aria-hidden="true"
            style={{ paddingBottom: `${(100 / ratio).toFixed(4)}%` }}
          />
          <LazyImage
            src={src}
            blurPreviewUrl={blur}
            alt={getAlt(photo)}
            fit="contain"
            eager={isEager}
            wrapperClassName="absolute inset-0 h-full w-full"
          />
        </div>
      </Link>
    );
  };

  // Resolve one shared desktop max-width for this gallery block (or inherit the album-wide unified width)
  const resolvedMaxWidth = useUnifiedMaxWidth
    ? unifiedMaxWidth
    : computeUnifiedGalleryMaxWidth(
        [
          {
            photos,
            layoutPreset,
            columns,
            fillLastRow,
          },
        ],
        tier,
      );

  // Large hero print for 1/2..1/6 modes
  const renderHeroPrint = (
    photo: CmsGalleryPhoto,
    isEager: boolean,
    isWidthManagedByParent: boolean,
  ) => {
    const ratio = getImageAspectRatio(photo);
    const heroWidth = Math.min(getResponsiveSlideWidth(), 2600);
    const src = buildOptimizedImageUrl(photo, {
      width: heroWidth,
      quality: 88,
    });
    const blur = getBlurPreviewUrl(photo);

    if (isWidthManagedByParent && ratio >= 1) {
      return (
        <Link
          key={photo._key}
          to={getSlidePath(photo)}
          className="group block w-full transition-opacity duration-200 hover:opacity-90"
        >
          <div className="relative w-full overflow-hidden bg-gray-50/75">
            <div
              aria-hidden="true"
              style={{ paddingBottom: `${(100 / ratio).toFixed(4)}%` }}
            />
            <LazyImage
              src={src}
              blurPreviewUrl={blur}
              alt={getAlt(photo)}
              fit="contain"
              eager={isEager}
              highPriority={isEager}
              wrapperClassName="absolute inset-0 h-full w-full"
            />
          </div>
        </Link>
      );
    }

    return (
      <Link
        key={photo._key}
        to={getSlidePath(photo)}
        className="group flex w-full justify-center transition-opacity duration-200 hover:opacity-90"
      >
        <div
          style={{
            width: `min(100%, calc(var(--vh-full) * 0.82 * ${ratio}))`,
          }}
          className="relative max-h-[calc(var(--vh-full)*0.82)] max-w-full overflow-hidden bg-gray-50/75"
        >
          <div
            aria-hidden="true"
            style={{ paddingBottom: `${(100 / ratio).toFixed(4)}%` }}
          />
          <LazyImage
            src={src}
            blurPreviewUrl={blur}
            alt={getAlt(photo)}
            fit="contain"
            eager={isEager}
            highPriority={isEager}
            wrapperClassName="absolute inset-0 h-full w-full"
          />
        </div>
      </Link>
    );
  };

  // Smart Justified Mosaic rows:
  // - Photo Albums (fillLastRow=true): partial last rows scale up cleanly to fill 100% of the row
  // - Photo Stories (fillLastRow=false): partial last rows keep trailing spacers for uniform tile size
  const renderMosaicRows = (
    items: CmsGalleryPhoto[],
    activeRowTarget: number,
    eagerStartIndex: number,
  ) => {
    const rows = chunkIntoRows(items, activeRowTarget);
    const avgRatio =
      items.reduce((sum, photo) => sum + getImageAspectRatio(photo), 0) /
      items.length;

    return (
      <div className="flex w-full flex-col gap-3 sm:gap-4">
        {rows.map((row, rowIndex) => {
          const missingSlots = fillLastRow
            ? 0
            : Math.max(0, activeRowTarget - row.length);
          const effectiveCols = fillLastRow ? row.length : activeRowTarget;
          const rowImageWidth = getWidthForColumns(effectiveCols, tier);

          return (
            <div
              key={row[0]._key}
              className="flex w-full items-stretch gap-3 sm:gap-4"
            >
              {row.map((photo, itemIdx) => {
                const ratio = getImageAspectRatio(photo);
                const src = buildOptimizedImageUrl(photo, {
                  width: rowImageWidth,
                  quality: 85,
                });
                const blur = getBlurPreviewUrl(photo);
                const globalIndex =
                  eagerStartIndex + rowIndex * activeRowTarget + itemIdx;

                return (
                  <Link
                    key={photo._key}
                    to={getSlidePath(photo)}
                    style={{
                      flexGrow: ratio,
                      flexShrink: 1,
                      flexBasis: "0%",
                    }}
                    className="group relative min-w-0 overflow-hidden transition-opacity duration-200 hover:opacity-90"
                  >
                    <div
                      aria-hidden="true"
                      style={{ paddingBottom: `${(100 / ratio).toFixed(4)}%` }}
                    />
                    <LazyImage
                      src={src}
                      blurPreviewUrl={blur}
                      alt={getAlt(photo)}
                      fit="contain"
                      eager={isFirstSection && globalIndex < 3}
                      wrapperClassName="absolute inset-0 h-full w-full"
                    />
                  </Link>
                );
              })}

              {Array.from({ length: missingSlots }, (_, slotIdx) => (
                <div
                  key={`spacer-${slotIdx}`}
                  aria-hidden="true"
                  style={{ flexGrow: avgRatio, flexShrink: 1, flexBasis: "0%" }}
                />
              ))}
            </div>
          );
        })}
      </div>
    );
  };

  // =========================================================================
  // 1. 1 BIG HERO PHOTO + GRID BELOW (1/2, 1/3, 1/4, 1/5, 1/6)
  // =========================================================================
  if (layoutPreset === "hero-grid") {
    const [heroPhoto, ...restPhotos] = photos;
    const gridCols = (columns === 1 ? 2 : columns) as 2 | 3 | 4 | 5 | 6;
    const activeRowTarget = getActiveRowTarget(gridCols, tier);

    return (
      <div
        style={resolvedMaxWidth ? { maxWidth: resolvedMaxWidth } : undefined}
        className="w-full"
      >
        {header}
        <div className="space-y-4 sm:space-y-5">
          {renderHeroPrint(heroPhoto, isFirstSection, Boolean(resolvedMaxWidth))}
          {restPhotos.length > 0 &&
            (activeRowTarget <= 1 ? (
              <div className="mx-auto flex max-w-[960px] flex-col gap-6 sm:gap-8 xl2:max-w-[1120px]">
                {restPhotos.map((photo, idx) =>
                  renderSinglePrint(photo, isFirstSection && idx === 0),
                )}
              </div>
            ) : (
              renderMosaicRows(restPhotos, activeRowTarget, 1)
            ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. NORMAL GRID: SMART JUSTIFIED MOSAIC (Zero Crop, Unified Straight Edges)
  // =========================================================================
  const activeRowTarget = getActiveRowTarget(columns, tier);

  if (activeRowTarget <= 1) {
    return (
      <div
        style={
          useUnifiedMaxWidth && resolvedMaxWidth
            ? { maxWidth: resolvedMaxWidth }
            : undefined
        }
        className={
          useUnifiedMaxWidth
            ? "w-full"
            : "mx-auto w-full max-w-[960px] xl2:max-w-[1120px]"
        }
      >
        {header}
        <div className="flex flex-col gap-6 sm:gap-8">
          {photos.map((photo, idx) =>
            renderSinglePrint(photo, isFirstSection && idx === 0),
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      style={resolvedMaxWidth ? { maxWidth: resolvedMaxWidth } : undefined}
      className="w-full"
    >
      {header}
      {renderMosaicRows(photos, activeRowTarget, 0)}
    </div>
  );
}
