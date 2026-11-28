import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';

export function PWAInstallButton({
  variant = 'compact',
}: {
  variant?: 'compact' | 'prominent';
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'prominent'
            ? 'inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[36px] rounded-lg border border-teal-600/30 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        {isIOS ? <Smartphone className="w-3.5 h-3.5 shrink-0" /> : <Download className="w-3.5 h-3.5 shrink-0" />}
        <span>{isInstallable ? 'Install App' : isIOS ? 'Add to iPhone' : 'Install App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="HousingPilot app icon"
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-700 object-cover"
                />
                <div>
                  <h3 className="font-display text-base font-bold text-[#0A192F] dark:text-white">
                    Install HousingPilot App
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Standalone mobile experience on Android, iOS & Desktop
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-sm text-slate-700 dark:text-slate-300 space-y-2 list-decimal list-inside">
                <li>Tap the <strong>Share</strong> icon in your Safari toolbar.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> to launch HousingPilot full-screen like a native iOS app.</li>
              </ol>
            ) : (
              <ol className="text-sm text-slate-700 dark:text-slate-300 space-y-2 list-decimal list-inside">
                <li>Open HousingPilot in Chrome, Edge, or Samsung Internet.</li>
                <li>Click the <strong>Install</strong> icon in the address bar or open browser menu → <strong>Install app</strong>.</li>
                <li>For Google Play Store (.aab) and Apple App Store (.ipa) packaging, open <strong>Mobile App & Stores</strong> in the sidebar.</li>
              </ol>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-2 min-h-[40px] rounded-lg bg-[#0A192F] dark:bg-teal-600 text-white text-xs font-semibold hover:opacity-95 cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg no-print"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Showing cached workspace data</span>
    </div>
  );
}
