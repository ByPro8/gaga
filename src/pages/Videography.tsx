import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import LazyImage from "../components/LazyImage";
import PageContainer from "../components/PageContainer";
import Menu from "../components/Menu";
import ContentContainer from "../components/ContentContainer";
import { useSiteSettings } from "../context/SiteSettingsContext";
import {
  buildOptimizedImageUrl,
  fetchVideos,
  getBlurPreviewUrl,
} from "../lib/sanity";
import type { CmsVideo } from "../types/cms";

// Explicit static Tailwind classes so every Sanity column combination compiles reliably.
// Fixed responsive base: Phone (< 640px) = 2, Tablet (640–1023px) = 2, Small Laptop (1024–1279px) = 3.
const LAPTOP_VIDEO_COLS: Record<number, string> = {
  2: "lg2:grid-cols-2",
  3: "lg2:grid-cols-3",
  4: "lg2:grid-cols-4",
  5: "lg2:grid-cols-5",
};

const DESKTOP_VIDEO_COLS: Record<number, string> = {
  2: "xl2:grid-cols-2",
  3: "xl2:grid-cols-3",
  4: "xl2:grid-cols-4",
  5: "xl2:grid-cols-5",
  6: "xl2:grid-cols-6",
};

const ULTRAWIDE_VIDEO_COLS: Record<number, string> = {
  3: "xl25:grid-cols-3",
  4: "xl25:grid-cols-4",
  5: "xl25:grid-cols-5",
  6: "xl25:grid-cols-6",
};

function getVideoGridClass(
  laptopCols: number,
  desktopCols: number,
  ultrawideCols: number,
): string {
  const lg2Class = LAPTOP_VIDEO_COLS[laptopCols] || "lg2:grid-cols-3";
  const xl2Class = DESKTOP_VIDEO_COLS[desktopCols] || "xl2:grid-cols-4";
  const xl25Class = ULTRAWIDE_VIDEO_COLS[ultrawideCols] || "xl25:grid-cols-5";

  return `grid-cols-2 lg:grid-cols-3 ${lg2Class} ${xl2Class} ${xl25Class}`;
}

export default function Videography() {
  const { settings } = useSiteSettings();
  const [videos, setVideos] = useState<CmsVideo[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    fetchVideos()
      .then((data) => {
        if (isMounted) setVideos(data);
      })
      .catch((error) => {
        console.error("Could not load Videos from Sanity:", error);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Use per-screen settings from Sanity (falling back cleanly to legacy videosPerRow or sensible defaults)
  const laptopCols = settings?.videosPerRowLaptop ?? settings?.videosPerRow ?? 3;
  const desktopCols =
    settings?.videosPerRowDesktop ?? settings?.videosPerRow ?? 4;
  const ultrawideCols =
    settings?.videosPerRowUltrawide ?? settings?.videosPerRow ?? 5;

  return (
    <PageContainer>
      <Menu />
      <ContentContainer
        innerMaxWidthClass="max-w-[2200px] xxl:max-w-[2600px]"
        className={`grid gap-4 sm:gap-6 lg:gap-7 ${getVideoGridClass(
          laptopCols,
          desktopCols,
          ultrawideCols,
        )}`}
        title="Videography"
        showTitleOnDesktop={true}
        hideBackButton={true}
      >
        {isLoading ? (
          <p className="text-gray-400">Loading...</p>
        ) : videos.length === 0 ? (
          <p className="text-gray-400">No videos published yet.</p>
        ) : (
          videos.map((video, index) => {
            // Prefer Gaga's custom uploaded cover photo; fall back to Vimeo's thumbnail URL
            const videoCoverWidth =
              typeof window !== "undefined" && window.innerWidth < 640
                ? 640
                : typeof window !== "undefined" &&
                    (window.innerWidth >= 1900 ||
                      (window.devicePixelRatio || 1) >= 1.5)
                  ? 960
                  : 760;
            const customCoverUrl = buildOptimizedImageUrl(
              video.customCoverImage,
              { width: videoCoverWidth, quality: 85 },
            );
            const coverUrl = customCoverUrl || video.vimeoThumbnailUrl || "";
            const blurPreview = customCoverUrl
              ? getBlurPreviewUrl(video.customCoverImage)
              : undefined;

            return (
              <Link
                key={video._id}
                to={`/videography/${video.vimeoId}`}
                className="group flex flex-col"
              >
                {/* Universal padding-bottom 16:9 frame reserves exact space immediately on all browsers & Smart TVs */}
                <div className="relative w-full overflow-hidden bg-gray-100 pb-[56.25%] transition duration-300 group-hover:opacity-90">
                  <div className="absolute inset-0">
                    {coverUrl && (
                      <LazyImage
                        src={coverUrl}
                        blurPreviewUrl={blurPreview}
                        alt={video.title}
                        eager={index < 4}
                      />
                    )}
                  </div>
                </div>
                <h2 className="mt-2 text-sm font-demi leading-snug text-gray-700 transition-colors group-hover:text-black sm:mt-2.5 sm:text-base lg:mt-3 lg:text-[17px] xl2:text-[19px] xl25:text-[22px] xxl:text-[26px]">
                  {video.title}
                </h2>
              </Link>
            );
          })
        )}
      </ContentContainer>
    </PageContainer>
  );
}
