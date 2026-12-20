import { useSiteSettings } from "../context/SiteSettingsContext";
import { buildOptimizedImageUrl, getBlurPreviewUrl } from "../lib/sanity";
import ProtectedCanvasImage from "./ProtectedCanvasImage";

export default function MobileBGIMG() {
  const { settings } = useSiteSettings();

  const homeWallpaper = settings?.homeWallpaper;

  const imageSrc = homeWallpaper
    ? buildOptimizedImageUrl(homeWallpaper, {
        width: 1000,
        quality: 82,
      })
    : "";
  const blurPreviewUrl = getBlurPreviewUrl(homeWallpaper);

  if (!imageSrc) {
    return null;
  }

  return (
    <div
      data-protected-photo="true"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 select-none sm:hidden"
    >
      <ProtectedCanvasImage
        src={imageSrc}
        blurPreviewUrl={blurPreviewUrl}
        alt=""
        eager
        fit="cover"
        className="h-full w-full"
      />
      {/* Soft white gallery wash so centered links and GAGALENS title stay effortlessly readable */}
      <div className="absolute inset-0 bg-white/75 backdrop-blur-[1px]" />
    </div>
  );
}
