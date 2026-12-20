export type AboutMobileLook =
  | "side-header"
  | "plain-wrap-right"
  | "centered-monograph";
export type AboutTabletLook =
  | "portrait-260"
  | "portrait-200"
  | "side-header"
  | "centered-monograph"
  | "float-colophon";
// Desktop & Laptop screens (1024px+) all share the same 7 About layouts
export type AboutDesktopLayout =
  | "plain-2col"
  | "colophon-2col"
  | "tight-wrap"
  | "exhibitions-rail"
  | "editorial-facts"
  | "centered-balanced"
  | "facts-below-2col";
export type AboutPortraitSize = "270" | "215";

export type ProjectsDesignVariant =
  | "client-cards"
  | "editorial-grid"
  | "magazine-years"
  | "year-accordion"
  | "logo-replaces-name"
  | "logo-and-name-cards"
  | "vertical-timeline"
  | "museum-index"
  | "soft-bento"
  | "live-search"
  | "split-showcase"
  | "a24-focus"
  | "static-cards-corner-logos"
  | "plain-paper"
  | "plain-ledger"
  | "plain-centered"
  | "plain-bare";

export const PROJECTS_DESIGN_OPTIONS: Array<{
  value: ProjectsDesignVariant;
  label: string;
}> = [
  { value: "client-cards", label: "1. Client Cards" },
  { value: "editorial-grid", label: "2. Card Grid + Roles" },
  { value: "magazine-years", label: "3. Big Yellow Years" },
  { value: "year-accordion", label: "4. Year Accordion" },
  { value: "logo-replaces-name", label: "5. Logo Instead of Name" },
  { value: "logo-and-name-cards", label: "6. Logo + Name Cards" },
  { value: "vertical-timeline", label: "7. Soft Timeline" },
  { value: "museum-index", label: "8. Museum Index" },
  { value: "soft-bento", label: "9. Soft Yellow Bento" },
  { value: "live-search", label: "10. Live Search + Chips" },
  { value: "split-showcase", label: "11. Split Client Sidebar" },
  { value: "a24-focus", label: "12. Quiet Hover-Focus" },
  { value: "static-cards-corner-logos", label: "13. Flat Grid + Corner Logos" },
  { value: "plain-paper", label: "14. Pure Paper List" },
  { value: "plain-ledger", label: "15. Simple Year Ledger" },
  { value: "plain-centered", label: "16. Plain Yellow Rules" },
  { value: "plain-bare", label: "17. Bare Gallery Text" },
];

export interface DesignLabState {
  aboutMobile: AboutMobileLook;
  aboutTablet: AboutTabletLook;
  aboutDesktopLayout: AboutDesktopLayout;
  aboutPortraitSize: AboutPortraitSize;
  projectsLook: ProjectsDesignVariant;
  projectsShowAll: boolean;
}

export const DEFAULT_DESIGN_LAB_STATE: DesignLabState = {
  aboutMobile: "side-header",
  aboutTablet: "portrait-260",
  aboutDesktopLayout: "plain-2col",
  aboutPortraitSize: "270",
  projectsLook: "static-cards-corner-logos",
  projectsShowAll: true,
};
