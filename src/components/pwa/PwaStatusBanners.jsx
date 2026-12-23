import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { WifiOff, RefreshCw, Download, Share, PlusSquare, X } from "lucide-react";
import { usePwaStatus } from "../../hooks/usePwaStatus";

const FORM_ROUTE_REGEX = /\/(new|edit|record|status)(\/|$)/i;

function isInputFocused() {
  if (typeof document === "undefined") return false;
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    el.isContentEditable
  );
}

export const PwaStatusBanners = () => {
  const {
    isOnline,
    needRefresh,
    updateApp,
    isIos,
    showIosHelp,
    setShowIosHelp,
    promptInstall,
    isAutoPopupEligible,
    dismissInstallPopup,
    markIosInstalled,
  } = usePwaStatus();
  const { pathname } = useLocation();
  const [inputFocused, setInputFocused] = useState(isInputFocused);

  useEffect(() => {
    const syncFocus = () => setInputFocused(isInputFocused());
    document.addEventListener("focusin", syncFocus);
    document.addEventListener("focusout", syncFocus);
    return () => {
      document.removeEventListener("focusin", syncFocus);
      document.removeEventListener("focusout", syncFocus);
    };
  }, []);

  const isFillingForm = inputFocused || FORM_ROUTE_REGEX.test(pathname);
  const showInstallPopup = isAutoPopupEligible && !isFillingForm && !showIosHelp;

  return (
    <>
      {/* Offline Banner */}
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="sticky top-0 z-50 w-full bg-[#171a21] text-white px-4 py-2 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-sm"
        >
          <WifiOff className="w-4 h-4 text-[#f59e0b] shrink-0" />
          <span>No internet connection — write actions are disabled</span>
        </div>
      )}

      {/* Update Available Banner (never auto-reloads) */}
      {needRefresh && (
        <div
          role="alert"
          className="fixed bottom-20 md:bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 z-50 bg-[#171a21] text-white rounded-2xl px-4 py-3 shadow-xl border border-white/10 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <RefreshCw className="w-4 h-4 text-[#c62828] shrink-0" />
            <span className="text-xs sm:text-sm font-semibold truncate">
              Update available - Refresh
            </span>
          </div>
          <button
            type="button"
            onClick={updateApp}
            className="shrink-0 px-3.5 py-1.5 rounded-xl bg-[#c62828] hover:bg-[#b71c1c] text-white text-xs font-bold transition-colors cursor-pointer min-h-[36px]"
          >
            Refresh
          </button>
        </div>
      )}

      {/* Mobile Web Install App Bottom Sheet Popup */}
      {showInstallPopup && (
        <div
          className="md:hidden fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-xs"
          onClick={dismissInstallPopup}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-pwa-title"
            className="w-full bg-white rounded-t-3xl p-5 shadow-2xl border-t border-[#e5e7eb] space-y-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-gray-200 mx-auto" />

            <div className="flex items-start gap-3.5">
              <img
                src="/icons/icon-192x192.png"
                alt="Aditya Vision"
                className="w-12 h-12 rounded-2xl border border-rose-100 shrink-0 object-cover"
              />
              <div className="flex-1 min-w-0">
                <h3 id="install-pwa-title" className="text-base font-bold text-[#171a21]">
                  Install Aditya Vision
                </h3>
                <p className="text-xs text-[#555d6b] mt-0.5 leading-snug">
                  Open faster from your home screen with full-screen app access.
                </p>
              </div>
              <button
                type="button"
                onClick={dismissInstallPopup}
                className="w-10 h-10 -mr-1 -mt-1 rounded-xl flex items-center justify-center text-[#555d6b] hover:bg-gray-100 cursor-pointer shrink-0"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIos ? (
              <>
                <ol className="space-y-2 text-xs text-[#171a21]">
                  <li className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#f6f7f9]">
                    <span className="w-5 h-5 rounded-full bg-[#c62828] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <span>
                      In <strong>Safari</strong>, tap the{" "}
                      <strong className="inline-flex items-center gap-1">
                        Share <Share className="w-3.5 h-3.5 inline text-[#c62828]" />
                      </strong>{" "}
                      button.
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#f6f7f9]">
                    <span className="w-5 h-5 rounded-full bg-[#c62828] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <span>
                      Tap{" "}
                      <strong className="inline-flex items-center gap-1">
                        Add to Home Screen <PlusSquare className="w-3.5 h-3.5 inline text-[#c62828]" />
                      </strong>{" "}
                      and then <strong>Add</strong>.
                    </span>
                  </li>
                </ol>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={dismissInstallPopup}
                    className="h-12 rounded-2xl border border-[#d5d9e0] bg-white text-sm font-semibold text-[#171a21] cursor-pointer"
                  >
                    Not now
                  </button>
                  <button
                    type="button"
                    onClick={markIosInstalled}
                    className="h-12 rounded-2xl bg-[#c62828] text-white text-sm font-bold cursor-pointer"
                  >
                    I have installed it
                  </button>
                </div>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={dismissInstallPopup}
                  className="h-12 rounded-2xl border border-[#d5d9e0] bg-white text-sm font-semibold text-[#171a21] cursor-pointer"
                >
                  Not now
                </button>
                <button
                  type="button"
                  onClick={promptInstall}
                  className="h-12 rounded-2xl bg-[#c62828] text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Install</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* iPhone Add to Home Screen Instructions Modal (Manual trigger from More / Login) */}
      {showIosHelp && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 backdrop-blur-xs p-0 md:p-4"
          onClick={() => setShowIosHelp(false)}
        >
          <div
            className="w-full md:max-w-md bg-white rounded-t-3xl md:rounded-2xl p-6 shadow-2xl border border-[#e5e7eb] space-y-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#171a21]">
                  Install Aditya Vision on iPhone
                </h3>
                <p className="text-xs text-[#555d6b] mt-0.5">
                  Add to Home Screen in Safari for full-screen app experience
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIosHelp(false)}
                className="w-11 h-11 rounded-xl flex items-center justify-center text-[#555d6b] hover:bg-gray-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ol className="space-y-3 text-sm text-[#171a21]">
              <li className="flex items-start gap-3 p-3 rounded-xl bg-[#f6f7f9]">
                <span className="w-6 h-6 rounded-full bg-[#c62828] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <div className="flex-1">
                  Tap the <strong className="inline-flex items-center gap-1">Share <Share className="w-3.5 h-3.5 inline text-[#c62828]" /></strong> button at the bottom of Safari.
                </div>
              </li>
              <li className="flex items-start gap-3 p-3 rounded-xl bg-[#f6f7f9]">
                <span className="w-6 h-6 rounded-full bg-[#c62828] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <div className="flex-1">
                  Scroll down and tap <strong className="inline-flex items-center gap-1">Add to Home Screen <PlusSquare className="w-3.5 h-3.5 inline text-[#c62828]" /></strong>.
                </div>
              </li>
              <li className="flex items-start gap-3 p-3 rounded-xl bg-[#f6f7f9]">
                <span className="w-6 h-6 rounded-full bg-[#c62828] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  3
                </span>
                <div className="flex-1">
                  Tap <strong>Add</strong> in the top-right corner to install.
                </div>
              </li>
            </ol>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowIosHelp(false)}
                className="h-[52px] rounded-2xl border border-[#d5d9e0] bg-white text-sm font-semibold text-[#171a21] cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={markIosInstalled}
                className="h-[52px] rounded-2xl bg-[#171a21] text-white text-sm font-bold cursor-pointer"
              >
                I have installed it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const InstallAppButton = ({ className = "", variant = "default" }) => {
  const { canInstall, isInstalled, isIos, promptInstall } = usePwaStatus();

  if (isInstalled || !canInstall) return null;

  const baseClass =
    variant === "pill"
      ? "inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFF1F0] text-[#c62828] border border-rose-200 text-xs font-bold hover:bg-rose-100 transition-colors cursor-pointer min-h-[44px]"
      : variant === "outline"
        ? "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white border border-[#d5d9e0] text-[#171a21] text-[15px] font-bold hover:bg-gray-50 transition-colors cursor-pointer min-h-[52px]"
        : "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#171a21] text-white text-sm font-semibold hover:bg-black transition-colors cursor-pointer min-h-[44px]";

  return (
    <button
      type="button"
      onClick={promptInstall}
      className={`${baseClass} ${className}`}
    >
      <Download className="w-4 h-4 shrink-0" />
      <span>{isIos ? "Add to Home Screen" : "Install App"}</span>
    </button>
  );
};
