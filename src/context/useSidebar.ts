import { createContext, useContext } from "react";

export interface SidebarContextValue {
  canCollapseSidebar: boolean;
  isSidebarCollapsed: boolean;
  toggleSidebar: () => void;
  collapseSidebar: () => void;
  expandSidebar: () => void;
}

export const SidebarContext = createContext<SidebarContextValue>({
  canCollapseSidebar: false,
  isSidebarCollapsed: false,
  toggleSidebar: () => undefined,
  collapseSidebar: () => undefined,
  expandSidebar: () => undefined,
});

export function useSidebar(): SidebarContextValue {
  return useContext(SidebarContext);
}
