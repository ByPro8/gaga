import type { ReactNode } from "react";
import {
  MAIN_CONTENT_PADDING,
  MAIN_CONTENT_PADDING_COLLAPSED,
} from "../context/spacingClasses";
import { useSidebar } from "../context/useSidebar";

interface ContentContainerProps {
  children: ReactNode;
  className?: string;
  // Optional max-width wrapper applied around BOTH the page <h1> title and children
  // so they center cleanly together when the desktop sidebar is collapsed
  innerMaxWidthClass?: string;
  title?: string;
  // Optional muted text beside the title (e.g. album years "2007–2016")
  titleMeta?: string;
  // Show the page <h1> on tablet (640–1023px) — off by default since tablet always shows nav
  showTitleOnTablet?: boolean;
  // Show the page <h1> on desktop (1024px+)
  showTitleOnDesktop?: boolean;
  // Center the title & optional meta cleanly (used inside Albums & Photo Stories)
  centerTitle?: boolean;
  // Kept for backward compatibility with existing callers
  hideBackButton?: boolean;
  // Optional header block shown above the main content
  headerContent?: ReactNode;
  // Hide headerContent on desktop (e.g. when desktop shows description under left menu)
  hideHeaderOnDesktop?: boolean;
}

export default function ContentContainer({
  children,
  className = "",
  innerMaxWidthClass,
  title = "",
  titleMeta,
  showTitleOnTablet = false,
  showTitleOnDesktop = false,
  centerTitle = false,
  headerContent,
  hideHeaderOnDesktop = false,
}: ContentContainerProps) {
  const { isSidebarCollapsed } = useSidebar();

  // Control visibility across Mobile (<640), Tablet (640-1023), Desktop (1024+)
  const titleVisibilityClass = [
    showTitleOnTablet ? "sm:flex" : "sm:hidden",
    showTitleOnDesktop ? "lg:flex" : "lg:hidden",
  ].join(" ");

  const paddingClass = isSidebarCollapsed
    ? MAIN_CONTENT_PADDING_COLLAPSED
    : MAIN_CONTENT_PADDING;

  const content = (
    <>
      {title && (
        <h1
          className={`mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-[24px] font-normal leading-tight text-gray-700 sm:text-[27px] lg:mb-8 lg:text-[28px] lg:text-gray-600 xl2:text-[34px] xl25:text-[40px] ${
            centerTitle ? "justify-center text-center" : ""
          } ${titleVisibilityClass}`}
        >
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
    </>
  );

  return (
    <main
      className={`w-full min-w-0 flex-1 pb-16 transition-[padding] duration-150 ease-out lg:pb-20 ${paddingClass}`}
    >
      {innerMaxWidthClass ? (
        <div
          className={`w-full ${innerMaxWidthClass} ${
            isSidebarCollapsed ? "lg:mx-auto" : ""
          }`}
        >
          {content}
        </div>
      ) : (
        content
      )}
    </main>
  );
}
