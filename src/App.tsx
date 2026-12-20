import "./App.css";
import { useEffect } from "react";
import { Link, Routes, Route, useLocation } from "react-router-dom";
import { SiteSettingsProvider } from "./context/SiteSettingsContext";
import { DesignLabProvider } from "./context/DesignLabContext";
import { SidebarProvider } from "./context/SidebarContext";
import DesignLabBar from "./components/DesignLabBar";
import PageContainer from "./components/PageContainer";
import Menu from "./components/Menu";
import ContentContainer from "./components/ContentContainer";

import Slideshow from "./pages/Slideshow";
import Contact from "./pages/Contact";
import About from "./pages/About";
import Photography from "./pages/Photography";
import Videography from "./pages/Videography";
import Projects from "./pages/Projects";
import Home from "./pages/Home";
import Album from "./pages/Album";
import FromAlbumSlides from "./pages/FromAlbumSlides";
import VideoPage from "./pages/VideoPage";

const ADMIN_STUDIO_URL = "https://gagalens.sanity.studio";

function AdminRedirect() {
  useEffect(() => {
    window.location.replace(ADMIN_STUDIO_URL);
  }, []);

  return (
    <div className="flex min-h-[var(--vh-full)] w-full flex-col items-center justify-center bg-white px-6 text-center text-gray-500">
      <p className="text-sm text-gray-500">Opening GAGALENS Admin…</p>
      <a
        href={ADMIN_STUDIO_URL}
        className="mt-3 text-sm text-gray-700 underline decoration-gray-300 underline-offset-4 transition-colors hover:text-black hover:decoration-gaga"
      >
        Click here if it doesn’t open automatically →
      </a>
    </div>
  );
}

function NotFound() {
  return (
    <PageContainer>
      <Menu />
      <ContentContainer hideBackButton={true}>
        <div className="max-w-[520px] py-8">
          <p className="text-xs uppercase tracking-[0.2em] text-gray-400">
            404
          </p>
          <h1 className="mt-2 text-[28px] font-normal text-gray-700">
            Page not found
          </h1>
          <p className="mt-3 text-[16px] leading-relaxed text-gray-500">
            The page you’re looking for doesn’t exist or may have moved.
          </p>
          <Link
            to="/"
            className="mt-6 inline-block text-sm text-gray-600 underline decoration-gray-300 underline-offset-4 transition-colors hover:text-black hover:decoration-gaga"
          >
            Back to Home →
          </Link>
        </div>
      </ContentContainer>
    </PageContainer>
  );
}

function getPageTitle(pathname: string): string {
  const brand = "GAGALENS";
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/") return "GAGALENS — Levan Gaga Kapanadze";
  if (clean === "/about") return `About — ${brand}`;
  if (clean === "/projects") return `Projects — ${brand}`;
  if (clean === "/photography") return `Photography — ${brand}`;
  if (clean === "/photo-stories") return `Photo Stories — ${brand}`;
  if (clean === "/videography") return `Videography — ${brand}`;
  if (clean === "/slideshow") return `Slideshow — ${brand}`;
  if (clean === "/contact") return `Contact — ${brand}`;
  if (clean === "/admin" || clean.startsWith("/admin/")) return `Admin — ${brand}`;

  const segments = clean.split("/").filter(Boolean);
  if (
    (segments[0] === "photography" || segments[0] === "photo-stories") &&
    segments[1]
  ) {
    try {
      return `${decodeURIComponent(segments[1])} — ${brand}`;
    } catch {
      return `${segments[1]} — ${brand}`;
    }
  }
  if (segments[0] === "videography" && segments[1]) {
    return `Videography — ${brand}`;
  }

  return `Page Not Found — ${brand}`;
}

function App() {
  const location = useLocation();

  // Always start new pages cleanly at the top and update the browser tab title per route
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    document.title = getPageTitle(location.pathname);
  }, [location.pathname]);

  // Block right-click save and drag-to-desktop on protected photos while keeping normal text/links usable
  useEffect(() => {
    const isProtectedTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return false;
      if (target.tagName === "IMG" || target.tagName === "CANVAS") return true;
      return Boolean(target.closest("[data-protected-photo]"));
    };

    const handleProtectedEvent = (event: MouseEvent | DragEvent) => {
      if (isProtectedTarget(event.target)) {
        event.preventDefault();
      }
    };

    document.addEventListener("contextmenu", handleProtectedEvent);
    document.addEventListener("dragstart", handleProtectedEvent);
    return () => {
      document.removeEventListener("contextmenu", handleProtectedEvent);
      document.removeEventListener("dragstart", handleProtectedEvent);
    };
  }, []);

  return (
    <SiteSettingsProvider>
      <DesignLabProvider>
        <SidebarProvider>
          <div className="min-h-[var(--vh-full)] w-full bg-white font-custom text-gray-500">
          <Routes location={location}>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/slideshow" element={<Slideshow />} />
            <Route path="/projects" element={<Projects />} />

            {/* Photography (Photo Albums) */}
            <Route path="/photography" element={<Photography />} />
            <Route path="/photography/:albumId" element={<Album />} />
            <Route
              path="/photography/:albumId/:photoId"
              element={<FromAlbumSlides />}
            />

            {/* Photo Stories (reuses the exact same gallery pages) */}
            <Route
              path="/photo-stories"
              element={
                <Photography
                  galleryType="photoStory"
                  basePath="/photo-stories"
                  pageTitle="Photo Stories"
                />
              }
            />
            <Route
              path="/photo-stories/:albumId"
              element={
                <Album galleryType="photoStory" basePath="/photo-stories" />
              }
            />
            <Route
              path="/photo-stories/:albumId/:photoId"
              element={
                <FromAlbumSlides
                  galleryType="photoStory"
                  basePath="/photo-stories"
                />
              }
            />

            <Route path="/videography" element={<Videography />} />
            <Route path="/videography/:vimeoId" element={<VideoPage />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/admin" element={<AdminRedirect />} />
            <Route path="/admin/*" element={<AdminRedirect />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          <DesignLabBar />
        </div>
        </SidebarProvider>
      </DesignLabProvider>
    </SiteSettingsProvider>
  );
}

export default App;
