import type { PortableTextBlock } from "@portabletext/types";
import type { SanityImageSource } from "@sanity/image-url";

// An image returned from Sanity, including its built-in tiny blur preview (blurPreviewUrl)
export interface CmsImage {
  asset?: {
    _id: string;
    url: string;
    metadata?: {
      lqip?: string;
      dimensions?: {
        width: number;
        height: number;
        aspectRatio: number;
      };
    };
  };
  crop?: {
    top: number;
    bottom: number;
    left: number;
    right: number;
  };
  hotspot?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

// Helper type accepted by our image URL builder
export type OptimizableImage = CmsImage | SanityImageSource;

// Modular layout styles available per gallery or per custom chapter in Sanity
export type GalleryLayoutPreset =
  | "justified"
  | "uniform"
  | "hero-grid"
  | "magazine-rhythm"
  | "filmstrip";

export type GalleryColumns = 1 | 2 | 3 | 4 | 5 | 6;

export type GalleryMode = "normal" | "hero" | "sections";

export type SectionLayoutType = "normal" | "hero";

export type GalleryTextPlacement = "auto" | "sidebar" | "above";

// Single photo inside a Photo Album or Photo Story
export interface CmsGalleryPhoto extends CmsImage {
  _key: string;
  includeInSlideshow?: boolean;
  cornerNote?: string;
  altText?: string;
}

// Optional labeled section/chapter inside an album (e.g. Products, Culinary, Curated Chaos)
export interface CmsGallerySection {
  _key: string;
  sectionTitle?: string;
  sectionDescription?: string;
  sectionLayoutType?: SectionLayoutType;
  layoutPreset?: GalleryLayoutPreset;
  columns?: GalleryColumns;
  heroColumns?: 2 | 3 | 4 | 5 | 6;
  photos: CmsGalleryPhoto[];
}

// A full Photo Album or Photo Story document
export interface CmsGallery {
  _id: string;
  _type: "album" | "photoStory";
  title: string;
  years?: string;
  includeInSlideshow?: boolean;
  coverImage?: CmsImage;
  galleryMode?: GalleryMode;
  layoutPreset?: GalleryLayoutPreset;
  photosPerRow?: GalleryColumns;
  heroGridColumns?: 2 | 3 | 4 | 5 | 6;
  textPlacement?: GalleryTextPlacement;
  mainDescription?: PortableTextBlock[];
  secondaryNote?: string;
  photos: CmsGalleryPhoto[];
  sections?: CmsGallerySection[];
}

// A single photo flattened for the random Slideshow page
export interface CmsSlideshowPhoto {
  photoKey: string;
  galleryType: "album" | "photoStory";
  galleryTitle: string;
  image: CmsGalleryPhoto;
  cornerNote?: string;
  altText?: string;
}

// A video from the Videography section
export interface CmsVideo {
  _id: string;
  title: string;
  vimeoId: string;
  embedUrl: string;
  description?: string;
  customCoverImage?: CmsImage;
  vimeoThumbnailUrl?: string;
  aspectRatio?: string;
}

// A single credit inside a project year
export interface CmsProjectEntry {
  _key: string;
  role: string;
  title: string;
  company?: string;
  isFeatured?: boolean;
}

// A year group on the Projects page (for example: "2024" or "2020 - 2022")
export interface CmsProjectYear {
  _id: string;
  yearLabel: string;
  sortYear: number;
  entries: CmsProjectEntry[];
}

// A client logo shown on the Projects page
export interface CmsClientLogo {
  _key: string;
  name: string;
  logo?: CmsImage;
}

// Global settings for Home, About, Contact, Social Links, Browser Tab, and Grids
export interface CmsSiteSettings {
  homeWallpaper?: CmsImage;
  instagramUrl?: string;
  vimeoUrl?: string;
  linkedinUrl?: string;
  profilePhoto?: CmsImage;
  aboutBio?: PortableTextBlock[];
  clientLogos?: CmsClientLogo[];
  contactIntroText?: string;
  contactEmail?: string;
  photoStoriesIntro?: string;
  videosPerRow?: 3 | 4 | 5;
  videosPerRowLaptop?: 2 | 3 | 4 | 5;
  videosPerRowDesktop?: 2 | 3 | 4 | 5 | 6;
  videosPerRowUltrawide?: 3 | 4 | 5 | 6;
  shareDescription?: string;
  sharePreviewImage?: CmsImage;
}
