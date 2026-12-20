import { useCallback, useEffect, useState, type ReactNode } from "react";
import { DesignLabContext } from "./useDesignLab";
import {
  DEFAULT_DESIGN_LAB_STATE,
  type DesignLabState,
} from "./designLabTypes";

const STORAGE_KEY = "gagalens-design-lab-v3";

function loadSavedLabState(): DesignLabState {
  if (typeof window === "undefined") return DEFAULT_DESIGN_LAB_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_DESIGN_LAB_STATE;
    const parsed = JSON.parse(raw) as Partial<DesignLabState>;
    const merged: DesignLabState = { ...DEFAULT_DESIGN_LAB_STATE, ...parsed };

    if (
      (merged.aboutDesktopLayout as string) === "centered-photo-bottom" ||
      (merged.aboutDesktopLayout as string) === "centered-plain"
    ) {
      merged.aboutDesktopLayout = "plain-2col";
    }
    if (
      (merged.aboutMobile as string) === "editorial-band" ||
      (merged.aboutMobile as string) === "plain-photo-top" ||
      (merged.aboutMobile as string) === "centered-top"
    ) {
      merged.aboutMobile = "side-header";
    }
    if (
      (merged.aboutTablet as string) === "centered-photo-top" ||
      (merged.aboutTablet as string) === "centered-2col"
    ) {
      merged.aboutTablet = "portrait-260";
    }

    return merged;
  } catch {
    return DEFAULT_DESIGN_LAB_STATE;
  }
}

export function DesignLabProvider({ children }: { children: ReactNode }) {
  const [lab, setLab] = useState<DesignLabState>(loadSavedLabState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lab));
    } catch {
      // Ignore storage write errors in private browsing modes
    }
  }, [lab]);

  const updateLab = useCallback((patch: Partial<DesignLabState>) => {
    setLab((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetLab = useCallback(() => {
    setLab(DEFAULT_DESIGN_LAB_STATE);
  }, []);

  return (
    <DesignLabContext.Provider value={{ lab, updateLab, resetLab }}>
      {children}
    </DesignLabContext.Provider>
  );
}
