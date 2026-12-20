import { createClient } from "@sanity/client";
import { createImageUrlBuilder } from "@sanity/image-url";
import type {
  CmsGallery,
  CmsGalleryPhoto,
  CmsImage,
  CmsProjectYear,
  CmsSiteSettings,
  CmsSlideshowPhoto,
  CmsVideo,
  OptimizableImage,
} from "../types/cms";

// Connection to your Gagalens Sanity cloud project.
// Uses the fast global CDN in production, and live uncached API on localhost so edits show up immediately.
export const sanityClient = createClient({
  projectId: "vhc079ss",
  dataset: "production",
  apiVersion: "2025-01-01",
  useCdn: !import.meta.env.DEV,
});

const imageUrlBuilder = createImageUrlBuilder(sanityClient);

// Converts any Sanity image into an automatic WebP/AVIF URL sized for the screen.
// Example: width = 800 for fast album grids, width = 2200 for sharp fullscreen photos.
export function buildOptimizedImageUrl(
  image: OptimizableImage | null | undefined,
  options: { width?: number; height?: number; quality?: number } = {},
): string {
  // Guard against empty/unfinished image slots in Sanity (e.g. { asset: null })
  if (!image) return "";
  if (typeof image === "object" && "asset" in image && !image.asset) return "";

  const { width, height, quality = 82 } = options;
  try {
    let builder = imageUrlBuilder
      .image(image)
      .auto("format") // Automatically serves WebP or AVIF
      .fit("max") // Never stretches small images larger than their original size
      .quality(quality);

    if (width) builder = builder.width(width);
    if (height) builder = builder.height(height);

    return builder.url();
  } catch {
    return "";
  }
}

// Reads Sanity's built-in tiny blur preview (base64 data URL) for instant loading
export function getBlurPreviewUrl(image?: CmsImage | null): string | undefined {
  return image?.asset?.metadata?.lqip;
}

// Computes the exact display aspect ratio (width / height) honoring any Sanity Studio crop
export function getImageAspectRatio(image?: CmsImage | null): number {
  const raw = image?.asset?.metadata?.dimensions?.aspectRatio;
  const baseRatio = raw && raw > 0 ? raw : 1.5;

  if (!image?.crop) {
    return Math.max(0.4, Math.min(3.2, baseRatio));
  }

  const widthFactor = 1 - (image.crop.left || 0) - (image.crop.right || 0);
  const heightFactor = 1 - (image.crop.top || 0) - (image.crop.bottom || 0);
  if (widthFactor <= 0 || heightFactor <= 0) {
    return Math.max(0.4, Math.min(3.2, baseRatio));
  }

  return Math.max(0.4, Math.min(3.2, (baseRatio * widthFactor) / heightFactor));
}

// Reusable Sanity projection for every image field (gets URL + blur preview + dimensions + crop)
const IMAGE_FIELDS = `{
  asset->{
    _id,
    url,
    metadata {
      lqip,
      dimensions { width, height, aspectRatio }
    }
  },
  crop,
  hotspot
}`;

const GALLERY_PHOTO_FIELDS = `{
  _key,
  includeInSlideshow,
  cornerNote,
  altText,
  asset->{
    _id,
    url,
    metadata {
      lqip,
      dimensions { width, height, aspectRatio }
    }
  },
  crop,
  hotspot
}`;

// Simple in-memory cache so navigating back & forth between pages is instant
const queryCache = new Map<string, Promise<unknown>>();

function fetchWithCache<T>(cacheKey: string, query: string): Promise<T> {
  if (!queryCache.has(cacheKey)) {
    const request = sanityClient.fetch<T>(query).catch((error) => {
      // If a request fails (e.g. offline), remove it from cache so retry works
      queryCache.delete(cacheKey);
      throw error;
    });
    queryCache.set(cacheKey, request);
  }
  return queryCache.get(cacheKey) as Promise<T>;
}

// 1. Fetch Home, About, Contact, Social Links, Browser Tab, and Grid settings
export function fetchSiteSettings(): Promise<CmsSiteSettings | null> {
  const query = `coalesce(*[_id == "siteSettings"][0], *[_type == "siteSettings"][0]) {
    homeWallpaper ${IMAGE_FIELDS},
    instagramUrl,
    vimeoUrl,
    linkedinUrl,
    profilePhoto ${IMAGE_FIELDS},
    aboutBio,
    "clientLogos": coalesce(clientLogos[defined(logo.asset)], [])[] {
      _key,
      name,
      logo ${IMAGE_FIELDS}
    },
    contactIntroText,
    contactEmail,
    photoStoriesIntro,
    videosPerRow,
    videosPerRowLaptop,
    videosPerRowDesktop,
    videosPerRowUltrawide,
    shareDescription,
    sharePreviewImage ${IMAGE_FIELDS}
  }`;

  return fetchWithCache<CmsSiteSettings | null>("siteSettings", query);
}

// 2. Fetch all visible Photo Albums OR Photo Stories in Gaga's drag-and-drop order
export function fetchGalleries(
  galleryType: "album" | "photoStory",
): Promise<CmsGallery[]> {
  const query = `*[_type == "${galleryType}" && showOnSite != false] | order(orderRank asc) {
    _id,
    _type,
    title,
    years,
    includeInSlideshow,
    galleryMode,
    layoutPreset,
    photosPerRow,
    heroGridColumns,
    textPlacement,
    mainDescription,
    secondaryNote,
    coverImage ${IMAGE_FIELDS},
    "photos": coalesce(photos[defined(asset)], [])[] ${GALLERY_PHOTO_FIELDS},
    "sections": coalesce(sections, [])[] {
      _key,
      sectionTitle,
      sectionDescription,
      sectionLayoutType,
      layoutPreset,
      columns,
      heroColumns,
      "photos": coalesce(photos[defined(asset)], [])[] ${GALLERY_PHOTO_FIELDS}
    }
  }`;

  return fetchWithCache<CmsGallery[]>(`galleries-${galleryType}`, query);
}

// Collect all photos in display order across custom sections (if any) and top-level photos
export function getAllGalleryPhotos(gallery: CmsGallery): CmsGalleryPhoto[] {
  const seenKeys = new Set<string>();
  const collected: CmsGalleryPhoto[] = [];

  const appendUnique = (list?: CmsGalleryPhoto[]) => {
    for (const photo of list || []) {
      if (!seenKeys.has(photo._key)) {
        seenKeys.add(photo._key);
        collected.push(photo);
      }
    }
  };

  if (gallery.galleryMode === "sections") {
    for (const section of gallery.sections || []) {
      appendUnique(section.photos);
    }
    return collected;
  }

  if (gallery.galleryMode === "normal" || gallery.galleryMode === "hero") {
    appendUnique(gallery.photos);
    return collected;
  }

  for (const section of gallery.sections || []) {
    appendUnique(section.photos);
  }
  appendUnique(gallery.photos);

  return collected;
}

// Picks the sharpest optimal Sanity image width for the visitor's screen & retina density:
// - Phones stay lightweight & fast (1000px)
// - Standard laptops get 1800px
// - Full HD & Retina laptops get 2600px
// - 2500px+ monitors, 4K/5K displays, and TVs get 3600px (Sanity fit("max") never stretches smaller originals)
export function getResponsiveSlideWidth(): number {
  if (typeof window === "undefined") return 2200;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const targetWidth = window.innerWidth * pixelRatio;
  if (targetWidth <= 900) return 1000;
  if (targetWidth <= 1800) return 1800;
  if (window.innerWidth >= 2500 || targetWidth > 2800) return 3600;
  return 2600;
}

// 3. Fetch Slideshow photos from enabled Photo Albums (ON by default) and enabled Photo Stories (OFF by default).
// Individual photos can also be toggled off inside each gallery via the Sanity Slideshow Manager.
export async function fetchSlideshowPhotos(): Promise<CmsSlideshowPhoto[]> {
  const [albums, stories] = await Promise.all([
    fetchGalleries("album"),
    fetchGalleries("photoStory"),
  ]);

  const slideshowPhotos: CmsSlideshowPhoto[] = [];

  const collectGallery = (gallery: CmsGallery, defaultIncluded: boolean) => {
    const isGalleryEnabled =
      gallery.includeInSlideshow === undefined
        ? defaultIncluded
        : gallery.includeInSlideshow;
    if (!isGalleryEnabled) return;

    for (const photo of getAllGalleryPhotos(gallery)) {
      if (photo.includeInSlideshow !== false && photo.asset?.url) {
        slideshowPhotos.push({
          photoKey: photo._key,
          galleryType: gallery._type,
          galleryTitle: gallery.title,
          image: photo,
          altText: photo.altText || gallery.title,
        });
      }
    }
  };

  for (const album of albums) {
    collectGallery(album, true);
  }
  for (const story of stories) {
    collectGallery(story, false);
  }

  return slideshowPhotos;
}

// 4. Fetch all Videos in Gaga's drag-and-drop order
export function fetchVideos(): Promise<CmsVideo[]> {
  const query = `*[_type == "video"] | order(orderRank asc) {
    _id,
    title,
    vimeoId,
    embedUrl,
    description,
    vimeoThumbnailUrl,
    aspectRatio,
    customCoverImage ${IMAGE_FIELDS}
  }`;

  return fetchWithCache<CmsVideo[]>("videos", query);
}

// 5. Fetch all Projects grouped by year (newest first)
export function fetchProjects(): Promise<CmsProjectYear[]> {
  const query = `*[_type == "projectYear"] | order(sortYear desc) {
    _id,
    yearLabel,
    sortYear,
    "entries": coalesce(entries, [])[] {
      _key,
      role,
      title,
      company,
      isFeatured
    }
  }`;

  return fetchWithCache<CmsProjectYear[]>("projects", query);
}
