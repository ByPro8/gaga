import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { PanelLeftClose, X } from "lucide-react";
import GAGALENS from "./GAGALENS";
import ContactIcons from "./ContactIcons";
import {
  DESKTOP_SIDEBAR_TRACK_WIDTH,
  DESKTOP_SIDEBAR_WIDTH,
  DESKTOP_TOP_PADDING,
} from "../context/spacingClasses";
import { useSidebar } from "../context/useSidebar";
import {
  fetchGalleries,
  fetchProjects,
  fetchSlideshowPhotos,
  fetchVideos,
} from "../lib/sanity";

interface MenuProps {
  isHome?: boolean;
}

// Warm up Sanity's in-memory query cache the moment a visitor hovers/touches a nav link
// (~200-400ms before the click lands) so pages open immediately with zero Loading flash.
function prefetchRouteData(path: string) {
  switch (path) {
    case "/photography":
      void fetchGalleries("album").catch(() => undefined);
      break;
    case "/photo-stories":
      void fetchGalleries("photoStory").catch(() => undefined);
      break;
    case "/videography":
      void fetchVideos().catch(() => undefined);
      break;
    case "/projects":
      void fetchProjects().catch(() => undefined);
      break;
    case "/slideshow":
      void fetchSlideshowPhotos().catch(() => undefined);
      break;
    default:
      break;
  }
}

// Single source of truth for all site navigation links
const NAV_LINKS = [
  { to: "/about", label: "About" },
  { to: "/projects", label: "Projects" },
  { to: "/photography", label: "Photography" },
  { to: "/photo-stories", label: "Photo Stories" },
  { to: "/videography", label: "Videography" },
  { to: "/slideshow", label: "Shuffle/Slideshow" },
  { to: "/contact", label: "Contact" },
] as const;

// Match both exact pages (/photography) and nested detail pages (/photography/Horizon)
function isNavLinkActive(pathname: string, targetPath: string): boolean {
  return pathname === targetPath || pathname.startsWith(`${targetPath}/`);
}

export default function Menu({ isHome = false }: MenuProps) {
  const { pathname } = useLocation();
  const { canCollapseSidebar, isSidebarCollapsed, collapseSidebar, expandSidebar } =
    useSidebar();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Automatically close the mobile menu whenever the route changes
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  // Lock background page scroll while the frosted mobile menu is open, and close cleanly on Escape or resize past mobile
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsMobileMenuOpen(false);
    };
    const mq = window.matchMedia("(min-width: 640px)");
    const handleResize = (event: MediaQueryListEvent) => {
      if (event.matches) setIsMobileMenuOpen(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    mq.addEventListener("change", handleResize);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      mq.removeEventListener("change", handleResize);
    };
  }, [isMobileMenuOpen]);

  const topPaddingClass = DESKTOP_TOP_PADDING;
  const sidebarWidthClass = DESKTOP_SIDEBAR_WIDTH;

  const tabletLinks = (
    <ul className="flex select-none flex-wrap items-center justify-center gap-x-4 gap-y-1.5 md:gap-x-7">
      {NAV_LINKS.map((item) => {
        const isActive = isNavLinkActive(pathname, item.to);
        return (
          <li key={item.to}>
            <Link
              to={item.to}
              onMouseEnter={() => prefetchRouteData(item.to)}
              onFocus={() => prefetchRouteData(item.to)}
              onTouchStart={() => prefetchRouteData(item.to)}
              aria-current={isActive ? "page" : undefined}
              className={`relative block whitespace-nowrap py-1.5 text-[15px] transition-colors duration-200 md:text-[17px] ${
                isActive
                  ? "font-demi text-gray-900 after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:rounded-full after:bg-gaga"
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      {/* =================================================================
          1. MOBILE NAVIGATION (< 640px)
             - On Home: centered menu over the soft-washed wallpaper
             - On inner pages: slim top bar + calm frosted white overlay
         ================================================================= */}
      {isHome ? (
        <header className="relative z-10 flex min-h-[var(--vh-full)] w-full flex-col items-center justify-start px-6 pb-10 pt-[clamp(4.5rem,17vh,9.5rem)] text-center sm:hidden">
          <GAGALENS
            className="select-none items-center"
            titleClassName="text-[44px] text-gaga"
            subtitleClassName="mt-1.5 text-[14px] text-gray-600"
          />

          <nav
            aria-label="Main navigation"
            className="mt-8 w-full max-w-[260px]"
          >
            <ul className="flex select-none flex-col">
              {NAV_LINKS.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    onMouseEnter={() => prefetchRouteData(item.to)}
                    onFocus={() => prefetchRouteData(item.to)}
                    onTouchStart={() => prefetchRouteData(item.to)}
                    className="block py-2 text-[20px] font-normal text-gray-700 transition-colors duration-200 hover:text-black"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <ContactIcons className="mt-7 select-none" />
          </nav>
        </header>
      ) : (
        <>
          <header className="sticky top-0 z-40 w-full border-b border-gray-100 bg-white/95 backdrop-blur-sm sm:hidden">
            <div className="grid grid-cols-[52px_1fr_52px] items-center px-4 py-3.5">
              {/* Empty left spacer keeps GAGALENS dead-center */}
              <div aria-hidden="true" />

              <div className="flex justify-center">
                <GAGALENS
                  className="select-none items-center"
                  titleClassName="text-[26px] text-gaga"
                  showSubtitle={false}
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen((open) => !open)}
                  aria-expanded={isMobileMenuOpen}
                  aria-controls="mobile-nav-overlay"
                  aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
                  className="inline-flex h-10 items-center justify-center border-0 bg-transparent px-1 text-gray-500 transition-colors hover:text-gray-900 focus:outline-none"
                >
                  {isMobileMenuOpen ? (
                    <X className="h-5 w-5" strokeWidth={1.5} />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="flex flex-col items-end gap-[5px]"
                    >
                      <span className="block h-[1.5px] w-5 bg-current" />
                      <span className="block h-[1.5px] w-3.5 bg-current" />
                    </span>
                  )}
                </button>
              </div>
            </div>
          </header>

          {/* Frosted white full-screen veil rendered outside <header>; tap any empty space to close */}
          {isMobileMenuOpen && (
            <div
              id="mobile-nav-overlay"
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 z-50 flex flex-col bg-white/35 px-4 pb-8 pt-3.5 backdrop-blur-md sm:hidden"
            >
              <div className="grid grid-cols-[52px_1fr_52px] items-center">
                <div aria-hidden="true" />
                <div className="flex justify-center">
                  <GAGALENS
                    className="select-none items-center"
                    titleClassName="text-[26px] text-gaga"
                    showSubtitle={false}
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen(false)}
                    aria-label="Close menu"
                    className="inline-flex h-10 w-10 items-center justify-center border-0 bg-transparent text-gray-400 hover:text-gray-900 focus:outline-none"
                  >
                    <X className="h-5 w-5" strokeWidth={1.5} />
                  </button>
                </div>
              </div>

              <nav
                aria-label="Main navigation"
                onClick={(event) => event.stopPropagation()}
                className="my-auto flex flex-col items-center text-center"
              >
                <ul className="flex select-none flex-col items-center gap-1">
                  {NAV_LINKS.map((item) => {
                    const isActive = isNavLinkActive(pathname, item.to);
                    return (
                      <li key={item.to}>
                        <Link
                          to={item.to}
                          onMouseEnter={() => prefetchRouteData(item.to)}
                          onFocus={() => prefetchRouteData(item.to)}
                          onTouchStart={() => prefetchRouteData(item.to)}
                          aria-current={isActive ? "page" : undefined}
                          className={`relative inline-block py-2 text-[21px] tracking-wide transition-colors duration-200 ${
                            isActive
                              ? "font-demi text-gray-900 after:absolute after:bottom-1 after:left-0 after:right-0 after:h-[2px] after:bg-gaga"
                              : "text-gray-600 hover:text-gray-900"
                          }`}
                        >
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                <ContactIcons className="mt-8 select-none" />
              </nav>
            </div>
          )}
        </>
      )}

      {/* =================================================================
          2. TABLET NAVIGATION (640px – 1023px)
             Clean centered wordmark + top-right social icons + single-row links
         ================================================================= */}
      <header
        className={`hidden w-full shrink-0 flex-col items-center bg-white px-4 pt-7 text-center sm:flex md:px-6 lg:hidden ${
          isHome ? "pb-3" : "border-b border-gray-100 pb-4"
        }`}
      >
        <div className="grid w-full grid-cols-[1fr_auto_1fr] items-start">
          <div aria-hidden="true" />
          <GAGALENS
            className="select-none items-center"
            titleClassName="text-[42px] text-gaga1"
            subtitleClassName="mt-1 text-[14px] text-gray-400"
          />
          <ContactIcons
            align="right"
            className="select-none pt-2"
            iconClassName="h-[15px] w-[15px]"
          />
        </div>

        <nav aria-label="Main navigation" className="mt-4 w-full">
          {tabletLinks}
        </nav>
      </header>

      {/* =================================================================
          3. DESKTOP SIDEBAR (1024px+ including Ultrawide 2560px+)
             Classic right-aligned GAGALENS sidebar, sticky while page scrolls.
             When collapsed on visual pages, "AGALENS" + nav fold away while
             the exact same "G" glides smoothly left to the top-left corner!
         ================================================================= */}
      <aside
        className={`relative z-40 hidden transition-[width] duration-150 ease-out lg:sticky lg:top-0 lg:flex lg:h-[var(--vh-full)] lg:shrink-0 lg:flex-col lg:overflow-visible lg:text-right ${
          isSidebarCollapsed
            ? "lg:pointer-events-none lg:w-0"
            : DESKTOP_SIDEBAR_TRACK_WIDTH
        }`}
      >
        {/* Top wordmark row: ONE continuous "G" + "AGALENS" node that never unmounts */}
        <div
          className={`relative flex w-full min-w-max items-center justify-end pl-6 pr-2 ${topPaddingClass} xl:pl-7 xl25:pl-9`}
        >
          {/* Quiet collapse icon in the top-left spot where G lands (fades out immediately on click) */}
          {canCollapseSidebar && (
            <button
              type="button"
              tabIndex={isSidebarCollapsed ? -1 : undefined}
              onClick={collapseSidebar}
              aria-label="Hide menu"
              title="Hide menu"
              className={`group absolute left-6 top-[56px] inline-flex h-8 w-8 items-center justify-center rounded-full border-0 bg-transparent text-gray-300 transition-opacity duration-100 hover:bg-gray-100/70 hover:text-gray-800 focus:outline-none xl:left-7 xl2:top-[72px] xl25:left-9 xl25:top-[100px] ${
                isSidebarCollapsed
                  ? "pointer-events-none opacity-0"
                  : "opacity-100"
              }`}
            >
              <PanelLeftClose
                className="h-[18px] w-[18px] transition-transform duration-150 group-hover:-translate-x-0.5 xl2:h-5 xl2:w-5"
                strokeWidth={1.6}
              />
            </button>
          )}

          {/* Continuous GAGALENS wordmark: "G" stays alive & glides smoothly to the top-left */}
          <div className="inline-flex select-none items-baseline font-demi text-[46px] leading-none tracking-tight text-gaga1 lg2:text-[50px] xl2:text-[56px] xl25:text-[64px]">
            <Link
              to="/"
              onClick={(event) => {
                if (isSidebarCollapsed) {
                  event.preventDefault();
                  expandSidebar();
                }
              }}
              aria-label={isSidebarCollapsed ? "Show menu" : "GAGALENS Home"}
              title={isSidebarCollapsed ? "Show menu" : undefined}
              className={`pointer-events-auto inline-block text-inherit no-underline transition-transform duration-150 hover:text-inherit hover:no-underline focus:outline-none focus:no-underline ${
                isSidebarCollapsed ? "hover:scale-105" : ""
              }`}
            >
              G
            </Link>
            <Link
              to="/"
              tabIndex={isSidebarCollapsed ? -1 : undefined}
              aria-hidden={isSidebarCollapsed || undefined}
              className={`inline-block overflow-hidden whitespace-nowrap text-inherit no-underline transition-[max-width,opacity] duration-150 ease-out hover:text-inherit hover:no-underline focus:no-underline ${
                isSidebarCollapsed
                  ? "pointer-events-none max-w-0 opacity-0"
                  : "max-w-[320px] opacity-100"
              }`}
            >
              AGALENS
            </Link>
          </div>
        </div>

        {/* Subtitle, nav links & socials retract cleanly behind w-0 while G remains */}
        <div
          aria-hidden={isSidebarCollapsed || undefined}
          className={`min-h-0 w-full flex-1 overflow-x-hidden transition-[opacity,transform] duration-100 ease-out ${
            isSidebarCollapsed
              ? "pointer-events-none -translate-x-3 overflow-y-hidden opacity-0"
              : "translate-x-0 overflow-y-auto opacity-100"
          }`}
        >
          <div className={`flex shrink-0 flex-col ${sidebarWidthClass} pb-10`}>
            <Link
              to="/"
              tabIndex={isSidebarCollapsed ? -1 : undefined}
              className="mt-1 select-none whitespace-nowrap text-[15px] font-normal leading-snug text-gray-400 no-underline hover:text-gray-400 hover:no-underline focus:no-underline lg2:text-[17px] xl2:text-[19px] xl25:text-[22px]"
            >
              By Levan Gaga Kapanadze
            </Link>

            <nav aria-label="Main navigation" className="mt-6 xl2:mt-7">
              <ul className="flex select-none flex-col">
                {NAV_LINKS.map((item) => {
                  const isActive = isNavLinkActive(pathname, item.to);
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        tabIndex={isSidebarCollapsed ? -1 : undefined}
                        onMouseEnter={() => prefetchRouteData(item.to)}
                        onFocus={() => prefetchRouteData(item.to)}
                        onTouchStart={() => prefetchRouteData(item.to)}
                        aria-current={isActive ? "page" : undefined}
                        className={`inline-flex items-center justify-end gap-2.5 whitespace-nowrap py-2 text-[19px] transition-colors duration-200 focus:outline-none focus-visible:underline xl2:text-[21px] xl25:text-[24px] ${
                          isActive
                            ? "font-demi text-gray-900"
                            : "text-gray-400 hover:text-gray-900"
                        }`}
                      >
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-gaga"
                          />
                        )}
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>

              <ContactIcons align="right" className="mt-5 select-none" />
            </nav>
          </div>
        </div>
      </aside>
    </>
  );
}
