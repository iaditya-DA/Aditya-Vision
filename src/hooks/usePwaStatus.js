import { useContext } from "react";
import { PwaContext } from "../context/pwaContextDef";

export function usePwaStatus() {
  return useContext(PwaContext);
}
