import type { CSSProperties } from "react";
import ProtectedCanvasImage from "./ProtectedCanvasImage";

interface LazyImageProps {
  src: string;
  alt: string;
  // Tiny base64 blur image returned automatically by Sanity (metadata.lqip)
  blurPreviewUrl?: string;
  // Set eager={true} for main/fullscreen photos so they start downloading immediately
  eager?: boolean;
  // Explicit image fit prevents Tailwind "object-cover" from overriding "object-contain"
  fit?: "cover" | "contain";
  // Mark above-the-fold hero / active slide photos as high download priority
  highPriority?: boolean;
  className?: string;
  wrapperClassName?: string;
  style?: CSSProperties;
}

export default function LazyImage({
  src,
  alt,
  blurPreviewUrl,
  eager = false,
  fit = "cover",
  highPriority = false,
  className = "",
  wrapperClassName = "h-full w-full",
  style,
}: LazyImageProps) {
  const positionClass = wrapperClassName.includes("absolute") ? "" : "relative";

  return (
    <div
      data-protected-photo="true"
      onContextMenu={(event) => event.preventDefault()}
      onDragStart={(event) => event.preventDefault()}
      className={`${positionClass} select-none overflow-hidden bg-gray-50/75 ${wrapperClassName}`}
      style={style}
    >
      <ProtectedCanvasImage
        src={src}
        alt={alt}
        blurPreviewUrl={blurPreviewUrl}
        eager={eager || highPriority}
        fit={fit}
        className={`relative z-10 h-full w-full ${className}`}
      />
    </div>
  );
}
