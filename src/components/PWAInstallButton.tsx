import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          compact
            ? 'min-h-[40px] px-3 text-xs bg-[#D7F2E6] text-[#064E3B] hover:bg-[#C2EADA]'
            : 'min-h-[44px] px-4 text-sm bg-[#10996D] text-white hover:bg-[#0B7A56]'
        }`}
      >
        <Download className="w-4 h-4" />
        Install app
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          compact
            ? 'min-h-[40px] px-3 text-xs bg-[#E8F3EE] text-[#10261E] hover:bg-[#DCEAE2]'
            : 'min-h-[44px] px-4 text-sm bg-[#E8F3EE] text-[#10261E] hover:bg-[#DCEAE2]'
        }`}
      >
        <Smartphone className="w-4 h-4" />
        {isIOS ? 'Add to Home Screen' : 'Install on phone'}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#10261E]/40 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-white border border-[#CFE2D8] rounded-3xl p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-base font-bold text-[#10261E]">
                {isIOS ? 'Install on iPhone / iPad' : 'Install on Android'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="min-w-[40px] min-h-[40px] -mt-1 -mr-1 rounded-xl flex items-center justify-center text-[#48665A] hover:bg-[#E8F3EE] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIOS ? (
              <ol className="text-sm text-[#48665A] space-y-2 list-decimal list-inside leading-relaxed">
                <li>Tap the <strong>Share</strong> button in Safari.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> to launch MintRig full-screen.</li>
              </ol>
            ) : (
              <ol className="text-sm text-[#48665A] space-y-2 list-decimal list-inside leading-relaxed">
                <li>Open MintRig in <strong>Chrome</strong> on your Android phone.</li>
                <li>Tap the menu icon (three dots) in the top-right corner.</li>
                <li>Select <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#10996D] text-white text-sm font-semibold hover:bg-[#0B7A56] transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
