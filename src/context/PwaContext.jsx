import { useState, useEffect, useCallback } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { PwaContext } from "./pwaContextDef";

export { PwaContext };

const KEY_INSTALLED_FLAG = "av_pwa_installed";
const KEY_IOS_INSTALLED_FLAG = "av_pwa_ios_installed";
const KEY_DISMISSED_UNTIL = "av_pwa_install_dismissed_until";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function detectIsIos() {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent || "";
  const isAppleTouch = /iPad|iPhone|iPod/.test(ua);
  const isIpadOs =
    window.navigator.platform === "MacIntel" &&
    window.navigator.maxTouchPoints > 1;
  return isAppleTouch || isIpadOs;
}

function detectIsMobilePhone() {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent || "";
  const mobileUa = /Android|iPhone|iPod|Mobile/i.test(ua);
  const narrowScreen = window.innerWidth < 768;
  return (
    narrowScreen &&
    (mobileUa || detectIsIos() || window.matchMedia("(pointer: coarse)").matches)
  );
}

function detectIsInstalled() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function readFlag(key) {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeFlag(key, value) {
  try {
    if (value) localStorage.setItem(key, "1");
    else localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

function readDismissedUntil() {
  try {
    const raw = Number(localStorage.getItem(KEY_DISMISSED_UNTIL) || 0);
    return Number.isFinite(raw) ? raw : 0;
  } catch {
    return 0;
  }
}

export const PwaProvider = ({ children }) => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(detectIsInstalled);
  const [hasInstalledFlag, setHasInstalledFlag] = useState(() =>
    readFlag(KEY_INSTALLED_FLAG)
  );
  const [hasIosInstalledFlag, setHasIosInstalledFlag] = useState(() =>
    readFlag(KEY_IOS_INSTALLED_FLAG)
  );
  const [relatedAppInstalled, setRelatedAppInstalled] = useState(false);
  const [isSnoozed, setIsSnoozed] = useState(
    () => readDismissedUntil() > Date.now()
  );
  const [isPhoneViewport, setIsPhoneViewport] = useState(detectIsMobilePhone);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [popupSnoozedSession, setPopupSnoozedSession] = useState(false);
  const isIos = detectIsIos();

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error) {
      console.warn("SW registration error:", error);
    },
  });

  useEffect(() => {
    let active = true;
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.getInstalledRelatedApps === "function"
    ) {
      navigator
        .getInstalledRelatedApps()
        .then((apps) => {
          if (active && Array.isArray(apps) && apps.length > 0) {
            setRelatedAppInstalled(true);
          }
        })
        .catch(() => {
          // ignore unsupported browser errors
        });
    }
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleResize = () => setIsPhoneViewport(detectIsMobilePhone());

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("resize", handleResize);

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      // If beforeinstallprompt fires again, the app was uninstalled — clear the installed flag.
      writeFlag(KEY_INSTALLED_FLAG, false);
      setHasInstalledFlag(false);
      setRelatedAppInstalled(false);
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      writeFlag(KEY_INSTALLED_FLAG, true);
      setHasInstalledFlag(true);
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowIosHelp(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    const mediaQuery = window.matchMedia("(display-mode: standalone)");
    const handleDisplayModeChange = (e) => {
      if (e.matches) setIsInstalled(true);
    };
    mediaQuery.addEventListener?.("change", handleDisplayModeChange);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
      mediaQuery.removeEventListener?.("change", handleDisplayModeChange);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (isIos) {
      setShowIosHelp(true);
      return true;
    }
    if (!deferredPrompt) return false;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }, [deferredPrompt, isIos]);

  const dismissInstallPopup = useCallback(() => {
    const until = Date.now() + SEVEN_DAYS_MS;
    try {
      localStorage.setItem(KEY_DISMISSED_UNTIL, String(until));
    } catch {
      // ignore
    }
    setIsSnoozed(true);
    setPopupSnoozedSession(true);
  }, []);

  const markIosInstalled = useCallback(() => {
    writeFlag(KEY_IOS_INSTALLED_FLAG, true);
    setHasIosInstalledFlag(true);
    setShowIosHelp(false);
    setPopupSnoozedSession(true);
  }, []);

  const updateApp = useCallback(() => {
    updateServiceWorker(true);
  }, [updateServiceWorker]);

  const canInstall = !isInstalled && (Boolean(deferredPrompt) || isIos);

  const isAutoPopupEligible =
    isPhoneViewport &&
    isOnline &&
    !isInstalled &&
    !relatedAppInstalled &&
    !popupSnoozedSession &&
    !isSnoozed &&
    (isIos
      ? !hasIosInstalledFlag
      : Boolean(deferredPrompt) && !hasInstalledFlag);

  return (
    <PwaContext.Provider
      value={{
        isOnline,
        needRefresh,
        updateApp,
        canInstall,
        hasNativePrompt: Boolean(deferredPrompt),
        isIos,
        isInstalled,
        showIosHelp,
        setShowIosHelp,
        promptInstall,
        isAutoPopupEligible,
        dismissInstallPopup,
        markIosInstalled,
      }}
    >
      {children}
    </PwaContext.Provider>
  );
};
