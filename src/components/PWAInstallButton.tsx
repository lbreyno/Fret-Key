import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const PWAInstallButton: React.FC = function () {
  var _deferred = useState<BeforeInstallPromptEvent | null>(null);
  var deferredPrompt = _deferred[0];
  var setDeferredPrompt = _deferred[1];

  var _installed = useState(false);
  var isInstalled = _installed[0];
  var setIsInstalled = _installed[1];

  var _ios = useState(false);
  var isIOS = _ios[0];
  var setIsIOS = _ios[1];

  var _showGuide = useState(false);
  var showIOSGuide = _showGuide[0];
  var setShowIOSGuide = _showGuide[1];

  useEffect(function () {
    var standalone = false;
    try {
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) {
        standalone = true;
      }
      if ((window.navigator as unknown as { standalone?: boolean }).standalone === true) {
        standalone = true;
      }
    } catch (err) {
      standalone = false;
    }
    setIsInstalled(standalone);

    var ua = (window.navigator.userAgent || '').toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    var onBeforeInstall = function (e: Event) {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    var onAppInstalled = function () {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    return function () {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (isInstalled) return null;

  var handleInstall = function () {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(function (choice) {
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
    });
  };

  if (deferredPrompt) {
    return (
      <button type="button" className="fk-header-action-btn" onClick={handleInstall}>
        <Download size={15} />
        <span className="fk-btn-label">Install</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          className="fk-header-action-btn"
          onClick={function () {
            setShowIOSGuide(true);
          }}
        >
          <Download size={15} />
          <span className="fk-btn-label">Install</span>
        </button>

        {showIOSGuide ? (
          <div
            className="fk-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Add to Home Screen instructions"
            onClick={function () {
              setShowIOSGuide(false);
            }}
          >
            <div
              className="fk-modal-panel fk-modal-compact"
              onClick={function (e) {
                e.stopPropagation();
              }}
            >
              <div className="fk-modal-header">
                <h2 className="fk-modal-title">Add to Home Screen</h2>
                <button
                  type="button"
                  className="fk-close-btn"
                  onClick={function () {
                    setShowIOSGuide(false);
                  }}
                  aria-label="Close instructions"
                >
                  <X size={19} />
                </button>
              </div>
              <div className="fk-modal-body">
                <p className="fk-ios-step">
                  1. Open this page in <strong>Safari</strong> on your iPhone or iPad.
                </p>
                <p className="fk-ios-step">
                  2. Tap the <strong>Share</strong> icon (square with an upward arrow) in the toolbar.
                </p>
                <p className="fk-ios-step">
                  3. Scroll and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                </p>
                <p className="fk-ios-note">
                  Once added, Fret &amp; Key launches full-screen and runs completely offline with all sounds synthesized on your device.
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </>
    );
  }

  return null;
};
