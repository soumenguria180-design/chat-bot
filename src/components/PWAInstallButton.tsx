import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    if (variant === 'card') {
      return (
        <button
          type="button"
          onClick={() => void install()}
          className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#0b7d5c] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#086348] transition-colors whitespace-nowrap"
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>Install Barta App</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Install app"
        className="min-h-[40px] flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25 transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>Install</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Install on iOS"
          className={
            variant === 'card'
              ? 'w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-[#0b7d5c]/30 bg-[#0b7d5c]/10 px-4 py-2.5 text-sm font-medium text-[#0b7d5c] hover:bg-[#0b7d5c]/15 transition-colors whitespace-nowrap'
              : 'min-h-[40px] flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25 transition-colors whitespace-nowrap shrink-0'
          }
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>{variant === 'card' ? 'Install on iPhone / iPad' : 'Install'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl text-[#111b21]">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Install Barta on iOS</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#54656f] hover:bg-black/5"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ol className="mt-3 space-y-2.5 text-sm text-[#3b4a54]">
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-[#0b7d5c]">1.</span>
                  <span>
                    Tap the <Share className="inline h-4 w-4 mx-0.5 text-[#0b7d5c]" />{' '}
                    <strong>Share</strong> button in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-[#0b7d5c]">2.</span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#0b7d5c] py-2.5 text-sm font-medium text-white hover:bg-[#086348] transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
