import { useEffect, useState } from "react";
import Menu from "../components/Menu";
import MainImage from "../components/MainImage";
import MobileBGIMG from "../components/MobileBGIMG";

export default function Home() {
  // Mount ONLY the active viewport's wallpaper so phones never download the 2400px+ desktop
  // wallpaper in the background (and desktops never download the mobile wallpaper).
  const [isTabletOrDesktop, setIsTabletOrDesktop] = useState(() =>
    typeof window === "undefined"
      ? true
      : window.matchMedia("(min-width: 640px)").matches,
  );

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 640px)");
    const handleChange = (event: MediaQueryListEvent) => {
      setIsTabletOrDesktop(event.matches);
    };
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, []);

  return (
    <div className="relative isolate mx-auto flex min-h-[var(--vh-full)] w-full max-w-[2560px] flex-col lg:h-[var(--vh-full)] lg:flex-row lg:overflow-hidden">
      {/* Single semantic heading for SEO & screen readers on the Home page */}
      <h1 className="sr-only">GAGALENS — Levan Gaga Kapanadze</h1>

      {/* Mobile-only full-bleed background photo with soft readability wash */}
      {!isTabletOrDesktop && <MobileBGIMG />}

      {/* Unified responsive navigation (mobile centered, tablet top bar, desktop sidebar) */}
      <Menu isHome={true} />

      {/* Tablet & desktop hero wallpaper */}
      {isTabletOrDesktop && <MainImage />}
    </div>
  );
}
