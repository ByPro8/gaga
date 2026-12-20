import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { SidebarContext, type SidebarContextValue } from "./useSidebar";

const STORAGE_KEY = "gagalens-sidebar-collapsed";

// Desktop collapsible sidebar is enabled ONLY on visual showcase pages:
// Photography & its albums, Photo Stories & its albums, individual Video pages, and Slideshow.
function canCollapseSidebarOnPath(pathname: string): boolean {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/photography" || clean.startsWith("/photography/")) {
    return true;
  }
  if (clean === "/photo-stories" || clean.startsWith("/photo-stories/")) {
    return true;
  }
  if (clean === "/slideshow") {
    return true;
  }
  if (clean.startsWith("/videography/")) {
    return true;
  }
  return false;
}

function loadInitialCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function SidebarProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [storedCollapsed, setStoredCollapsed] =
    useState<boolean>(loadInitialCollapsed);

  const canCollapseSidebar = canCollapseSidebarOnPath(pathname);
  const isSidebarCollapsed = canCollapseSidebar && storedCollapsed;

  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, storedCollapsed ? "1" : "0");
    } catch {
      // Ignore private-browsing storage errors
    }
  }, [storedCollapsed]);

  const toggleSidebar = useCallback(() => {
    setStoredCollapsed((prev) => !prev);
  }, []);

  const collapseSidebar = useCallback(() => {
    setStoredCollapsed(true);
  }, []);

  const expandSidebar = useCallback(() => {
    setStoredCollapsed(false);
  }, []);

  const value = useMemo<SidebarContextValue>(
    () => ({
      canCollapseSidebar,
      isSidebarCollapsed,
      toggleSidebar,
      collapseSidebar,
      expandSidebar,
    }),
    [
      canCollapseSidebar,
      collapseSidebar,
      expandSidebar,
      isSidebarCollapsed,
      toggleSidebar,
    ],
  );

  return (
    <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>
  );
}
