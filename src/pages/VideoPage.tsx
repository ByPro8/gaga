import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import Menu from "../components/Menu";
import PageContainer from "../components/PageContainer";
import ContentContainer from "../components/ContentContainer";
import { fetchVideos } from "../lib/sanity";
import type { CmsVideo } from "../types/cms";

// Computes universal padding-bottom percentage for each Vimeo player aspect ratio
// (works on modern browsers AND older Smart TV browsers that don't support CSS aspect-ratio)
function getVideoFrameConfig(ratio: string): {
  paddingBottom: string;
  maxWidth?: string;
} {
  switch (ratio) {
    case "1/1":
      return { paddingBottom: "100%", maxWidth: "500px" };
    case "256/135":
      return { paddingBottom: `${(167 / 310) * 100}%` };
    case "1024/429":
      return { paddingBottom: `${(429 / 1024) * 100}%` };
    case "96/41":
      return { paddingBottom: `${(41 / 96) * 100}%` };
    case "64/27":
      return { paddingBottom: `${(27 / 64) * 100}%` };
    case "8/5":
      return { paddingBottom: `${(5 / 8) * 100}%` };
    default: {
      const match = /^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(ratio);
      if (match) {
        const w = Number(match[1]);
        const h = Number(match[2]);
        if (w > 0 && h > 0) {
          return { paddingBottom: `${(h / w) * 100}%` };
        }
      }
      return { paddingBottom: "56.25%" };
    }
  }
}

export default function VideoPage() {
  const { vimeoId } = useParams<{ vimeoId: string }>();
  const [video, setVideo] = useState<CmsVideo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);

    fetchVideos()
      .then((allVideos) => {
        if (!isMounted) return;
        const matched = allVideos.find((item) => item.vimeoId === vimeoId);
        setVideo(matched || null);
      })
      .catch((error) => {
        console.error("Could not load Video from Sanity:", error);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [vimeoId]);

  useEffect(() => {
    if (video?.title) {
      document.title = `${video.title} — GAGALENS`;
    }
  }, [video?.title]);

  if (isLoading) {
    return (
      <PageContainer>
        <Menu />
        <ContentContainer
          title="Videography"
          showTitleOnDesktop={true}
          backTo="/videography"
          backLabel="Back to Videography"
        >
          <p className="text-gray-400">Loading...</p>
        </ContentContainer>
      </PageContainer>
    );
  }

  if (!video) {
    return (
      <PageContainer>
        <Menu />
        <ContentContainer
          title="Video not found"
          showTitleOnDesktop={true}
          backTo="/videography"
          backLabel="Back to Videography"
        >
          <p className="text-gray-500">Video not found.</p>
        </ContentContainer>
      </PageContainer>
    );
  }

  const videoFrame = getVideoFrameConfig(video.aspectRatio || "16/9");

  return (
    <PageContainer>
      <Menu />
      <ContentContainer
        title={video.title}
        showTitleOnDesktop={true}
        backTo="/videography"
        backLabel="Back to Videography"
      >
        <div className="max-w-[1040px] xl2:max-w-[1260px] xl25:max-w-[1540px] xxl:max-w-[1960px]">
          <div
            className="relative mx-auto w-full bg-gray-50"
            style={
              videoFrame.maxWidth
                ? { maxWidth: videoFrame.maxWidth }
                : undefined
            }
          >
            <div
              aria-hidden="true"
              style={{ paddingBottom: videoFrame.paddingBottom }}
            />
            <iframe
              src={video.embedUrl}
              title={video.title}
              allow="autoplay; fullscreen; picture-in-picture"
              allowFullScreen
              className="absolute left-0 top-0 h-full w-full border-none"
            />
          </div>

          {video.description && (
            <p className="mt-6 max-w-[780px] whitespace-pre-line text-[17px] leading-relaxed text-gray-500 sm:text-[18px] xl2:max-w-[900px] xl2:text-[20px] xl25:text-[23px] xxl:text-[28px]">
              {video.description}
            </p>
          )}
        </div>
      </ContentContainer>
    </PageContainer>
  );
}
