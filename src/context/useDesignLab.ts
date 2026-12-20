import { createContext, useContext } from "react";
import {
  DEFAULT_DESIGN_LAB_STATE,
  type DesignLabState,
} from "./designLabTypes";

export interface DesignLabContextValue {
  lab: DesignLabState;
  updateLab: (patch: Partial<DesignLabState>) => void;
  resetLab: () => void;
}

export const DesignLabContext = createContext<DesignLabContextValue>({
  lab: DEFAULT_DESIGN_LAB_STATE,
  updateLab: () => {},
  resetLab: () => {},
});

export function useDesignLab() {
  return useContext(DesignLabContext);
}
