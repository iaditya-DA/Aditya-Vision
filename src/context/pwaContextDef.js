import { createContext } from "react";

export const PwaContext = createContext({
  isOnline: true,
  needRefresh: false,
  updateApp: () => { },
  canInstall: false,
  hasNativePrompt: false,
  isIos: false,
  isInstalled: false,
  showIosHelp: false,
  setShowIosHelp: () => { },
  promptInstall: async () => false,
});

