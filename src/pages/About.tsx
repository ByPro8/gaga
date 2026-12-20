import { useMemo } from "react";
import { Link } from "react-router-dom";
import { PortableText, type PortableTextComponents } from "@portabletext/react";
import type { PortableTextBlock } from "@portabletext/types";
import PageContainer from "../components/PageContainer";
import Menu from "../components/Menu";
import ContentContainer from "../components/ContentContainer";
import LazyImage from "../components/LazyImage";
import { useSiteSettings } from "../context/SiteSettingsContext";
import { useDesignLab } from "../context/useDesignLab";
import { useSidebar } from "../context/useSidebar";
import { DESKTOP_PAGE_TITLE } from "../context/spacingClasses";
import {
  buildOptimizedImageUrl,
  getBlurPreviewUrl,
  getImageAspectRatio,
} from "../lib/sanity";

// How Sanity's rich-text bio paragraphs, bold, and italic text render
const bioTextComponents: PortableTextComponents = {
  block: {
    normal: ({ children }) => (
      <p className="mb-5 text-[16px] leading-[1.8] text-gray-500 last:mb-0 sm:text-[17px] xl2:text-[19px] xl25:text-[22px]">
        {children}
      </p>
    ),
  },
  marks: {
    strong: ({ children }) => (
      <strong className="font-demi text-gray-700">{children}</strong>
    ),
    em: ({ children }) => <em className="italic">{children}</em>,
  },
};

const compactBioComponents: PortableTextComponents = {
  block: {
    normal: ({ children }) => (
      <p className="mb-3 text-[14px] leading-[1.7] text-gray-500 last:mb-0 xl2:text-[16px] xl25:text-[18px]">
        {children}
      </p>
    ),
  },
  marks: {
    strong: ({ children }) => (
      <strong className="font-demi text-gray-700">{children}</strong>
    ),
    em: ({ children }) => <em className="italic">{children}</em>,
  },
};

function getBlockPlainText(block: PortableTextBlock): string {
  if (!Array.isArray(block.children)) return "";
  return block.children
    .map((child) =>
      "text" in child && typeof child.text === "string" ? child.text : "",
    )
    .join("")
    .trim();
}

export default function About() {
  const { settings } = useSiteSettings();
  const { lab } = useDesignLab();
  const { isSidebarCollapsed } = useSidebar();

  const heading = "About";
  const profilePhotoUrl = settings?.profilePhoto
    ? buildOptimizedImageUrl(settings.profilePhoto, { width: 960, quality: 88 })
    : "";
  const profileBlurPreview = getBlurPreviewUrl(settings?.profilePhoto);
  const profileAspectRatio = getImageAspectRatio(settings?.profilePhoto);

  const allBlocks = useMemo(
    () => (settings?.aboutBio ? settings.aboutBio : []),
    [settings?.aboutBio],
  );

  // Split Bio vs Exhibitions & Publications automatically from Sanity blocks
  const { mainBioBlocks, exhibitionsBlocks } = useMemo(() => {
    const splitIndex = allBlocks.findIndex((block) =>
      getBlockPlainText(block).toLowerCase().startsWith("exhibition"),
    );
    if (splitIndex > 0) {
      return {
        mainBioBlocks: allBlocks.slice(0, splitIndex),
        exhibitionsBlocks: allBlocks.slice(splitIndex),
      };
    }
    return { mainBioBlocks: allBlocks, exhibitionsBlocks: [] };
  }, [allBlocks]);

  const fullBioContent =
    allBlocks.length > 0 ? (
      <PortableText value={allBlocks} components={bioTextComponents} />
    ) : null;

  const isSmallPortraitOn1440 = lab.aboutPortraitSize === "215";

  // Responsive desktop portrait sizing across all screens (1024px+):
  // 1024–1439px: 215px | 1440–1899px: Lab (270px or 215px) | 1900–2559px: 270px | 2560px+: 320px
  const desktopPortraitWidthClass = isSmallPortraitOn1440
    ? "w-[215px] xl2:w-[270px] xl25:w-[320px]"
    : "w-[215px] xl:w-[270px] xl25:w-[320px]";

  const desktopTwoColGridClass = isSmallPortraitOn1440
    ? "grid-cols-[minmax(0,1fr)_215px] xl2:grid-cols-[minmax(0,1fr)_270px] xl25:grid-cols-[minmax(0,1fr)_320px]"
    : "grid-cols-[minmax(0,1fr)_215px] xl:grid-cols-[minmax(0,1fr)_270px] xl25:grid-cols-[minmax(0,1fr)_320px]";

  const threeColExhibClass = isSmallPortraitOn1440
    ? "grid-cols-[minmax(0,1fr)_215px] lg2:grid-cols-[minmax(0,1.15fr)_minmax(210px,0.85fr)_215px] xl2:grid-cols-[minmax(0,1.2fr)_minmax(260px,0.9fr)_270px] xl25:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.9fr)_320px]"
    : "grid-cols-[minmax(0,1fr)_215px] lg2:grid-cols-[minmax(0,1.15fr)_minmax(210px,0.85fr)_215px] xl:grid-cols-[minmax(0,1.2fr)_minmax(230px,0.9fr)_270px] xl2:grid-cols-[minmax(0,1.2fr)_minmax(260px,0.9fr)_270px] xl25:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.9fr)_320px]";

  const factsGridClass = isSmallPortraitOn1440
    ? "grid-cols-[minmax(0,1.1fr)_185px_170px] lg2:grid-cols-[minmax(0,1.2fr)_215px_200px] xl2:grid-cols-[minmax(0,1.2fr)_270px_250px] xl25:grid-cols-[minmax(0,1.2fr)_320px_300px]"
    : "grid-cols-[minmax(0,1.1fr)_185px_170px] lg2:grid-cols-[minmax(0,1.2fr)_215px_200px] xl:grid-cols-[minmax(0,1.2fr)_250px_220px] xl2:grid-cols-[minmax(0,1.2fr)_270px_250px] xl25:grid-cols-[minmax(0,1.2fr)_320px_300px]";

  const tabletPortraitWidthClass =
    lab.aboutTablet === "portrait-200"
      ? "w-[185px] md:w-[200px]"
      : "w-[240px] md:w-[260px]";

  const renderPortrait = (wrapperClassName: string) =>
    profilePhotoUrl ? (
      <div
        className={`relative overflow-hidden bg-gray-50 ${wrapperClassName}`}
      >
        <div
          aria-hidden="true"
          style={{ paddingBottom: `${(100 / profileAspectRatio).toFixed(4)}%` }}
        />
        <LazyImage
          src={profilePhotoUrl}
          alt="Levan Gaga Kapanadze"
          blurPreviewUrl={profileBlurPreview}
          eager
          fit="contain"
          wrapperClassName="absolute inset-0 h-full w-full"
        />
      </div>
    ) : null;

  const colophonCard = (
    <div className="mt-5 border-t border-gray-100 pt-4">
      <p className="text-base font-demi text-gray-700 xl2:text-[18px] xl25:text-[21px]">
        Levan Gaga Kapanadze
      </p>
      <p className="mt-1 text-sm leading-relaxed text-gray-400 xl2:text-[16px] xl25:text-[18px]">
        Filmmaker, Photographer &amp; Media Producer
      </p>
      <p className="mt-1 text-xs uppercase tracking-[0.16em] text-gray-400 xl2:text-[13px] xl25:text-[15px]">
        Tbilisi, Georgia
      </p>
      <div className="my-3.5 h-[2px] w-8 bg-gaga" />
      <Link
        to="/contact"
        className="text-sm text-gray-500 underline underline-offset-4 transition-colors hover:text-gray-900 xl2:text-[16px] xl25:text-[18px]"
      >
        Get in touch →
      </Link>
    </div>
  );

  const factsContent = (
    <div className="text-xs leading-relaxed text-gray-400 xl2:text-[13px] xl25:text-[15px]">
      <p className="uppercase tracking-[0.18em] text-gray-400">Practice</p>
      <p className="mt-1.5 text-sm text-gray-600 xl2:text-[16px] xl25:text-[19px]">
        Documentary &amp; Fine-Art Photography, Film Directing
      </p>

      <p className="mt-5 uppercase tracking-[0.18em] text-gray-400">Studio</p>
      <p className="mt-1.5 text-sm text-gray-600 xl2:text-[16px] xl25:text-[19px]">
        Araki Production · Free University of Tbilisi
      </p>

      <p className="mt-5 uppercase tracking-[0.18em] text-gray-400">Base</p>
      <p className="mt-1.5 text-sm text-gray-600 xl2:text-[16px] xl25:text-[19px]">
        Tbilisi, Georgia
      </p>

      <div className="mt-6">
        <Link
          to="/contact"
          className="text-sm text-gray-600 underline decoration-gray-300 underline-offset-4 transition-colors hover:text-gray-900 hover:decoration-gaga xl2:text-[16px] xl25:text-[19px]"
        >
          Get in touch →
        </Link>
      </div>
    </div>
  );

  const desktopPortraitFrame = renderPortrait(desktopPortraitWidthClass);

  return (
    <PageContainer>
      <Menu />
      <ContentContainer>
        {/* Screen-reader heading on mobile/tablet; desktop renders the visible heading below */}
        <h1 className="sr-only lg:hidden">{heading} — Levan Gaga Kapanadze</h1>

        {/* =================================================================
            MOBILE (< 640px) — 3 CLEAN GALLERY VARIANTS IN DESIGN LAB
           ================================================================= */}
        <article className="sm:hidden">
          {lab.aboutMobile === "side-header" && (
            <>
              <header className="mb-7 flex items-center justify-between gap-5 border-b border-gray-100 pb-7">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-gray-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-gaga" />
                    <span>{heading}</span>
                  </div>
                  <p className="mt-2 text-[23px] font-normal leading-snug text-gray-800">
                    Levan Gaga Kapanadze
                  </p>
                  <p className="mt-2.5 text-sm leading-relaxed text-gray-500">
                    Filmmaker · Photographer · Media Producer
                  </p>
                  <p className="mt-1 text-xs text-gray-400">Tbilisi, Georgia</p>
                </div>

                {renderPortrait("w-[114px] shrink-0")}
              </header>
              {fullBioContent}
            </>
          )}

          {lab.aboutMobile === "plain-wrap-right" && (
            <div className="flow-root">
              {renderPortrait("float-right mb-3 ml-4 w-[132px]")}
              {fullBioContent}
            </div>
          )}

          {lab.aboutMobile === "centered-monograph" && (
            <div className="w-full">
              <header className="mb-6 text-center">
                <p className="text-[22px] font-normal text-gray-800">
                  Levan Gaga Kapanadze
                </p>
                <p className="mt-1 text-xs uppercase tracking-[0.18em] text-gray-400">
                  Tbilisi, Georgia
                </p>
              </header>

              {renderPortrait("mx-auto my-6 w-[185px]")}

              {fullBioContent}
            </div>
          )}
        </article>

        {/* =================================================================
            TABLET (640px – 1023px) — 5 CENTERED GALLERY VARIANTS
           ================================================================= */}
        <div className="hidden sm:block lg:hidden">
          {(lab.aboutTablet === "portrait-260" ||
            lab.aboutTablet === "portrait-200") && (
            <article className="mx-auto flow-root w-full max-w-[780px]">
              {renderPortrait(
                `float-right mb-5 ml-8 ${tabletPortraitWidthClass}`,
              )}

              {fullBioContent}
            </article>
          )}

          {lab.aboutTablet === "side-header" && (
            <article className="mx-auto w-full max-w-[780px]">
              <header className="mb-8 flex items-center justify-between gap-8 border-b border-gray-100 pb-8">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-gray-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-gaga" />
                    <span>{heading}</span>
                  </div>
                  <p className="mt-2.5 text-[28px] font-normal leading-snug text-gray-800">
                    Levan Gaga Kapanadze
                  </p>
                  <p className="mt-2.5 text-[15px] leading-relaxed text-gray-500">
                    Filmmaker · Photographer · Media Producer
                  </p>
                  <p className="mt-1 text-xs uppercase tracking-[0.16em] text-gray-400">
                    Tbilisi, Georgia
                  </p>
                </div>

                {renderPortrait("w-[155px] shrink-0 md:w-[175px]")}
              </header>

              {fullBioContent}
            </article>
          )}

          {lab.aboutTablet === "centered-monograph" && (
            <article className="mx-auto w-full max-w-[740px]">
              <header className="mb-7 text-center">
                <p className="text-[26px] font-normal text-gray-800">
                  Levan Gaga Kapanadze
                </p>
                <p className="mt-1.5 text-xs uppercase tracking-[0.2em] text-gray-400">
                  Tbilisi, Georgia
                </p>
              </header>

              {renderPortrait("mx-auto my-7 w-[205px] md:w-[225px]")}

              {fullBioContent}
            </article>
          )}

          {/* 5. FLOAT + COLOPHON — compact floated portrait with Gaga's colophon right underneath */}
          {lab.aboutTablet === "float-colophon" && (
            <article className="mx-auto flow-root w-full max-w-[780px]">
              <aside className="float-right mb-6 ml-8 w-[195px] md:w-[215px]">
                {renderPortrait("w-full")}
                {colophonCard}
              </aside>

              {fullBioContent}
            </article>
          )}
        </div>

        {/* =================================================================
            ALL DESKTOP / LAPTOP / BIG SCREENS (1024px+) — ALL 7 LAYOUTS
           ================================================================= */}
        <div
          className={`hidden lg:block ${
            isSidebarCollapsed
              ? `lg:mx-auto ${
                  lab.aboutDesktopLayout === "tight-wrap"
                    ? "max-w-[960px] xl:max-w-[1060px] xl2:max-w-[1260px] xl25:max-w-[1520px]"
                    : lab.aboutDesktopLayout === "exhibitions-rail"
                      ? "max-w-[1220px] xl2:max-w-[1380px] xl25:max-w-[1680px]"
                      : lab.aboutDesktopLayout === "editorial-facts"
                        ? "max-w-[1260px] xl2:max-w-[1380px] xl25:max-w-[1680px]"
                        : lab.aboutDesktopLayout === "centered-balanced"
                          ? "max-w-[1020px] xl2:max-w-[1140px] xl25:max-w-[1360px]"
                          : "max-w-[1040px] xl2:max-w-[1160px] xl25:max-w-[1380px]"
                }`
              : ""
          }`}
        >
          <h1 className={DESKTOP_PAGE_TITLE}>{heading}</h1>

          {/* 1. PLAIN 2-COL */}
          {lab.aboutDesktopLayout === "plain-2col" && (
            <article
              className={`grid w-full max-w-[1040px] items-start gap-10 xl:gap-14 xl2:max-w-[1160px] xl2:gap-16 xl25:max-w-[1380px] ${desktopTwoColGridClass}`}
            >
              <div className="max-w-[680px] xl2:max-w-[740px] xl25:max-w-[880px]">
                {fullBioContent}
              </div>
              <aside className="sticky top-[68px]">
                {desktopPortraitFrame}
              </aside>
            </article>
          )}

          {/* 2. 2-COL + QUIET COLOPHON */}
          {lab.aboutDesktopLayout === "colophon-2col" && (
            <article
              className={`grid w-full max-w-[1040px] items-start gap-10 xl:gap-14 xl2:max-w-[1160px] xl2:gap-16 xl25:max-w-[1380px] ${desktopTwoColGridClass}`}
            >
              <div className="max-w-[680px] xl2:max-w-[740px] xl25:max-w-[880px]">
                {fullBioContent}
              </div>
              <aside className="sticky top-[68px]">
                {desktopPortraitFrame}
                {colophonCard}
              </aside>
            </article>
          )}

          {/* 3. WIDE CLASSIC WRAP */}
          {lab.aboutDesktopLayout === "tight-wrap" && (
            <article className="flow-root w-full max-w-[960px] xl:max-w-[1060px] xl2:max-w-[1260px] xl25:max-w-[1520px]">
              {renderPortrait(
                "float-right mb-6 ml-8 w-[220px] xl:ml-10 xl:w-[260px] xl2:ml-12 xl2:w-[310px] xl25:w-[360px]",
              )}
              {fullBioContent}
            </article>
          )}

          {/* 4. BIO + EXHIBITIONS RAIL + PORTRAIT */}
          {lab.aboutDesktopLayout === "exhibitions-rail" && (
            <article
              className={`grid w-full max-w-[1220px] items-start gap-8 xl:gap-10 xl2:max-w-[1380px] xl2:gap-12 xl25:max-w-[1680px] ${threeColExhibClass}`}
            >
              <div>
                {mainBioBlocks.length > 0 && (
                  <PortableText
                    value={mainBioBlocks}
                    components={bioTextComponents}
                  />
                )}

                {exhibitionsBlocks.length > 0 && (
                  <div className="mt-7 border-t border-gray-100 pt-6 lg2:hidden">
                    <PortableText
                      value={exhibitionsBlocks}
                      components={compactBioComponents}
                    />
                  </div>
                )}
              </div>

              {exhibitionsBlocks.length > 0 && (
                <div className="hidden border-l border-gray-100 pl-6 lg2:block xl:pl-8">
                  <PortableText
                    value={exhibitionsBlocks}
                    components={compactBioComponents}
                  />
                </div>
              )}

              <aside className="sticky top-[68px]">
                {desktopPortraitFrame}
              </aside>
            </article>
          )}

          {/* 5. BIO + PORTRAIT + RIGHT MARGIN FACTS */}
          {lab.aboutDesktopLayout === "editorial-facts" && (
            <article
              className={`grid w-full max-w-[1260px] items-start gap-6 lg2:gap-9 xl:gap-11 xl2:max-w-[1380px] xl2:gap-14 xl25:max-w-[1680px] ${factsGridClass}`}
            >
              <div>{fullBioContent}</div>

              <aside className="sticky top-[68px]">
                {renderPortrait("w-full")}
              </aside>

              <aside className="border-l border-gray-100 pl-5 xl:pl-7">
                {factsContent}
              </aside>
            </article>
          )}

          {/* 6. HAIRLINE 2-COL */}
          {lab.aboutDesktopLayout === "centered-balanced" && (
            <article
              className={`grid w-full max-w-[1020px] items-start gap-10 xl:gap-14 xl2:max-w-[1140px] xl2:gap-16 xl25:max-w-[1360px] ${desktopTwoColGridClass}`}
            >
              <div className="max-w-[600px] xl2:max-w-[680px] xl25:max-w-[820px]">
                {fullBioContent}
              </div>
              <aside className="sticky top-[68px] border-l border-gray-100 pl-8 xl:pl-10 xl2:pl-12">
                {desktopPortraitFrame}
              </aside>
            </article>
          )}

          {/* 7. 2-COL + FACTS BELOW PORTRAIT (Practice / Studio / Base / Get in touch under image) */}
          {lab.aboutDesktopLayout === "facts-below-2col" && (
            <article
              className={`grid w-full max-w-[1040px] items-start gap-10 xl:gap-14 xl2:max-w-[1160px] xl2:gap-16 xl25:max-w-[1380px] ${desktopTwoColGridClass}`}
            >
              <div className="max-w-[680px] xl2:max-w-[740px] xl25:max-w-[880px]">
                {fullBioContent}
              </div>
              <aside className="sticky top-[68px]">
                {desktopPortraitFrame}
                <div className="mt-5 border-t border-gray-100 pt-5">
                  {factsContent}
                </div>
              </aside>
            </article>
          )}
        </div>
      </ContentContainer>
    </PageContainer>
  );
}
