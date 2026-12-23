import { useContext } from "react";
import { PwaContext } from "../context/PwaContext";

export function usePwaStatus() {
  return useContext(PwaContext);
}
