import { useEffect, useState } from "react";
import { getImageAspectRatio } from "./sanity";
import type {
  CmsGalleryPhoto,
  GalleryColumns,
  GalleryLayoutPreset,
} from "../types/cms";

export type ResponsiveTier = "mobile" | "tablet" | "desktop";

export interface GalleryLayoutBlockSpec {
  photos: CmsGalleryPhoto[];
  layoutPreset: GalleryLayoutPreset;
  columns: GalleryColumns;
  fillLastRow: boolean;
}

export function useResponsiveTier(): ResponsiveTier {
  const getTier = (): ResponsiveTier => {
    if (typeof window === "undefined") return "desktop";
    if (window.innerWidth >= 1024) return "desktop";
    if (window.innerWidth >= 640) return "tablet";
    return "mobile";
  };

  const [tier, setTier] = useState<ResponsiveTier>(getTier);

  useEffect(() => {
    const desktopMq = window.matchMedia("(min-width: 1024px)");
    const tabletMq = window.matchMedia("(min-width: 640px)");

    const update = () => {
      if (desktopMq.matches) setTier("desktop");
      else if (tabletMq.matches) setTier("tablet");
      else setTier("mobile");
    };

    update();
    desktopMq.addEventListener("change", update);
    tabletMq.addEventListener("change", update);
    return () => {
      desktopMq.removeEventListener("change", update);
      tabletMq.removeEventListener("change", update);
    };
  }, []);

  return tier;
}

export function getActiveRowTarget(
  targetCols: GalleryColumns,
  tier: ResponsiveTier,
): number {
  if (tier === "desktop") return targetCols;
  if (tier === "tablet") return targetCols >= 5 ? 3 : Math.min(targetCols, 2);
  return targetCols >= 4 ? 2 : 1;
}

export function chunkIntoRows<T>(items: T[], size: number): T[][] {
  const safeSize = Math.max(1, size);
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    rows.push(items.slice(i, i + safeSize));
  }
  return rows;
}

/**
 * Computes ONE unified CSS maxWidth across one or more gallery blocks (e.g. all sectors of an album)
 * so that:
 * 1) Tall portrait rows never exceed ~84% of the screen height (zero vertical clipping / TV overflow).
 * 2) EVERY row AND EVERY sector in the album shares the exact same razor-straight left & right edges.
 */
export function computeUnifiedGalleryMaxWidth(
  blocks: GalleryLayoutBlockSpec[],
  tier: ResponsiveTier,
): string | undefined {
  if (tier === "mobile") return undefined;

  let minWidthFactor = Number.POSITIVE_INFINITY;
  let limitingGapPx = 0;

  for (const block of blocks) {
    if (!block.photos || block.photos.length === 0) continue;

    if (block.layoutPreset === "hero-grid") {
      const [heroPhoto, ...restPhotos] = block.photos;
      const heroRatio = getImageAspectRatio(heroPhoto);
      // Landscape/square hero photos govern the shared width with the grid below
      if (heroRatio >= 1 && heroRatio < minWidthFactor) {
        minWidthFactor = heroRatio;
        limitingGapPx = 0;
      }

      const gridCols = (block.columns === 1 ? 2 : block.columns) as GalleryColumns;
      const activeRowTarget = getActiveRowTarget(gridCols, tier);
      if (restPhotos.length > 0 && activeRowTarget > 1) {
        const rows = chunkIntoRows(restPhotos, activeRowTarget);
        const avgRatio =
          restPhotos.reduce((sum, p) => sum + getImageAspectRatio(p), 0) /
          restPhotos.length;

        for (const row of rows) {
          const missingSlots = block.fillLastRow
            ? 0
            : Math.max(0, activeRowTarget - row.length);
          const rowRatioSum =
            row.reduce((sum, photo) => sum + getImageAspectRatio(photo), 0) +
            missingSlots * avgRatio;
          const effectiveCols = block.fillLastRow ? row.length : activeRowTarget;
          const rowGapPx = Math.max(0, effectiveCols - 1) * 16;
          // Guard >= 1 so a single portrait leftover photo never squeezes multi-column rows
          if (rowRatioSum >= 1 && rowRatioSum < minWidthFactor) {
            minWidthFactor = rowRatioSum;
            limitingGapPx = rowGapPx;
          }
        }
      }
      continue;
    }

    const activeRowTarget = getActiveRowTarget(block.columns, tier);
    if (activeRowTarget <= 1) continue;

    const rows = chunkIntoRows(block.photos, activeRowTarget);
    const avgRatio =
      block.photos.reduce((sum, p) => sum + getImageAspectRatio(p), 0) /
      block.photos.length;

    for (const row of rows) {
      const missingSlots = block.fillLastRow
        ? 0
        : Math.max(0, activeRowTarget - row.length);
      const rowRatioSum =
        row.reduce((sum, photo) => sum + getImageAspectRatio(photo), 0) +
        missingSlots * avgRatio;
      const effectiveCols = block.fillLastRow ? row.length : activeRowTarget;
      const rowGapPx = Math.max(0, effectiveCols - 1) * 16;
      // Guard >= 1 so a single portrait leftover photo never squeezes multi-column rows
      if (rowRatioSum >= 1 && rowRatioSum < minWidthFactor) {
        minWidthFactor = rowRatioSum;
        limitingGapPx = rowGapPx;
      }
    }
  }

  if (!Number.isFinite(minWidthFactor)) return undefined;
  return `calc(var(--vh-full) * 0.84 * ${minWidthFactor.toFixed(4)} + ${limitingGapPx}px)`;
}
