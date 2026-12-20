import type { ReactNode } from "react";
import BackToHome from "./BackToHome";
import { MAIN_CONTENT_PADDING } from "../context/spacingClasses";

interface ContentContainerProps {
  children: ReactNode;
  className?: string;
  title?: string;
  // Optional muted text beside the title (e.g. album years "2007–2016")
  titleMeta?: string;
  // Show the page <h1> on tablet (640–1023px) — off by default since tablet always shows nav
  showTitleOnTablet?: boolean;
  // Show the page <h1> on desktop (1024px+)
  showTitleOnDesktop?: boolean;
  // Center the title & optional meta cleanly (used inside Albums & Photo Stories)
  centerTitle?: boolean;
  // Optional back-button destination & accessible label
  backTo?: string;
  backLabel?: string;
  // Hide the back arrow completely
  hideBackButton?: boolean;
  // Optional header block shown above the main content
  headerContent?: ReactNode;
  // Hide headerContent on desktop (e.g. when desktop shows description under left menu)
  hideHeaderOnDesktop?: boolean;
}

export default function ContentContainer({
  children,
  className = "",
  title = "",
  titleMeta,
  showTitleOnTablet = false,
  showTitleOnDesktop = false,
  centerTitle = false,
  backTo = "/",
  backLabel = "Back to home",
  hideBackButton = false,
  headerContent,
  hideHeaderOnDesktop = false,
}: ContentContainerProps) {
  // Control visibility across Mobile (<640), Tablet (640-1023), Desktop (1024+)
  const titleVisibilityClass = [
    showTitleOnTablet ? "sm:flex" : "sm:hidden",
    showTitleOnDesktop ? "lg:flex" : "lg:hidden",
  ].join(" ");

  return (
    <main
      className={`w-full min-w-0 flex-1 pb-16 lg:pb-20 ${MAIN_CONTENT_PADDING}`}
    >
      {title && (
        <h1
          className={`mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-[24px] font-normal leading-tight text-gray-700 sm:text-[27px] lg:mb-8 lg:text-[28px] lg:text-gray-600 xl2:text-[34px] xl25:text-[40px] ${
            centerTitle ? "justify-center text-center" : ""
          } ${titleVisibilityClass}`}
        >
          {!hideBackButton && !centerTitle && (
            <span className="lg:hidden">
              <BackToHome to={backTo} label={backLabel} />
            </span>
          )}
          <span>{title}</span>
          {titleMeta && (
            <span className="text-sm font-normal text-gray-400 sm:text-base xl2:text-[18px] xl25:text-[21px] xxl:text-[26px]">
              {titleMeta}
            </span>
          )}
        </h1>
      )}

      {headerContent && (
        <div
          className={`mb-8 lg:mb-10 ${hideHeaderOnDesktop ? "lg:hidden" : ""}`}
        >
          {headerContent}
        </div>
      )}
      <div className={className}>{children}</div>
    </main>
  );
}
