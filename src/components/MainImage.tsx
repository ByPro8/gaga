import { useEffect, useState } from "react";
import { useSiteSettings } from "../context/SiteSettingsContext";
import {
  buildOptimizedImageUrl,
  getBlurPreviewUrl,
  getImageAspectRatio,
} from "../lib/sanity";
import {
  MAIN_CONTENT_PADDING,
  MAIN_CONTENT_PADDING_COLLAPSED,
} from "../context/spacingClasses";
import { useSidebar } from "../context/useSidebar";
import ProtectedCanvasImage from "./ProtectedCanvasImage";

export default function MainImage() {
  const { settings } = useSiteSettings();
  const { isSidebarCollapsed } = useSidebar();

  // Only watch the 2560px threshold so ultrawide monitors get a sharper Sanity image
  const [isUltraWide, setIsUltraWide] = useState(
    () => window.matchMedia("(min-width: 2560px)").matches,
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 2560px)");
    const handleChange = (event: MediaQueryListEvent) => {
      setIsUltraWide(event.matches);
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  // Load Home wallpaper directly from Sanity (maximum crispness on big/4K displays)
  const imageSrc = settings?.homeWallpaper
    ? buildOptimizedImageUrl(settings.homeWallpaper, {
        width: isUltraWide ? 3400 : 2400,
        quality: 90,
      })
    : "";
  const blurPreviewUrl = getBlurPreviewUrl(settings?.homeWallpaper);
  const ratio = getImageAspectRatio(settings?.homeWallpaper);

  return (
    /* Top-aligned: sticks neatly below the nav on tablet, and flush with GAGALENS on desktop & 2560px+ */
    <main
      className={`hidden min-w-0 flex-1 select-none items-start justify-center pb-8 transition-[padding] duration-150 ease-out [--home-max-h:calc(var(--vh-full)*0.74)] sm:flex lg:h-[var(--vh-full)] ${
        isSidebarCollapsed ? "lg:justify-center" : "lg:justify-start"
      } lg:pb-10 lg:[--home-max-h:calc(var(--vh-full)-108px)] xl2:[--home-max-h:calc(var(--vh-full)-130px)] xl25:[--home-max-h:calc(var(--vh-full)-180px)] ${
        isSidebarCollapsed ? MAIN_CONTENT_PADDING_COLLAPSED : MAIN_CONTENT_PADDING
      }`}
    >
      {imageSrc && (
        <div
          data-protected-photo="true"
          onContextMenu={(event) => event.preventDefault()}
          onDragStart={(event) => event.preventDefault()}
          style={{
            width: `min(100%, calc(var(--home-max-h) * ${ratio}))`,
          }}
          className="relative max-h-[var(--home-max-h)] max-w-full select-none overflow-hidden bg-gray-50/75"
        >
          {/* Universal padding-bottom aspect sizer works even on older Smart TV browsers */}
          <div
            aria-hidden="true"
            style={{ paddingBottom: `${(100 / ratio).toFixed(4)}%` }}
          />
          <ProtectedCanvasImage
            src={imageSrc}
            blurPreviewUrl={blurPreviewUrl}
            alt="Levan Gaga Kapanadze portfolio wallpaper"
            eager
            fit="contain"
            className="absolute inset-0 z-10 block h-full w-full"
          />
        </div>
      )}
    </main>
  );
}
