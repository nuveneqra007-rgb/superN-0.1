// =============================================================
// MobileOrientationGuard.tsx — Aviso de giro horizontal + Fullscreen móvil
// =============================================================

import React, { useEffect } from 'react';
import { Maximize2, RotateCw, Smartphone } from 'lucide-react';
import { useMobileDevice } from '../hooks/useMobileDevice';

interface MobileOrientationGuardProps {
  children: React.ReactNode;
}

export const MobileOrientationGuard: React.FC<MobileOrientationGuardProps> = ({ children }) => {
  const { isMobile, isPortrait, isFullscreen, enterFullscreenLandscape } = useMobileDevice();

  // Al girar a horizontal en móvil, intentar entrar en pantalla completa automáticamente
  useEffect(() => {
    if (isMobile && !isPortrait && !isFullscreen) {
      void enterFullscreenLandscape();
    }
  }, [isMobile, isPortrait, isFullscreen, enterFullscreenLandscape]);

  return (
    <div
      className="relative w-full h-dvh overflow-hidden touch-none"
      onTouchStart={() => {
        if (isMobile && !isPortrait && !isFullscreen) {
          void enterFullscreenLandscape();
        }
      }}
    >
      {children}

      {/* Botón flotante discreto en menú cuando el navegador bloqueó fullscreen automático (nunca tapa la arena ni modales) */}
      {isMobile && !isPortrait && !isFullscreen && typeof document !== 'undefined' && document.body.dataset.state === 'title' && (
        <button
          onClick={() => void enterFullscreenLandscape()}
          className="fixed bottom-1.5 left-1/2 -translate-x-1/2 z-[90] flex items-center gap-1 px-2 py-1 bg-black/80 border border-amber-400/60 text-amber-300 text-[9px] font-bold uppercase tracking-wider shadow-lg active:scale-95"
          title="Activar pantalla completa"
        >
          <Maximize2 className="w-3 h-3" />
          <span>FullScreen</span>
        </button>
      )}

      {/* Overlay bloqueante cuando el móvil está en orientación vertical (Portrait) */}
      {isMobile && isPortrait && (
        <div className="fixed inset-0 z-[100] bg-[#0d0f12] flex flex-col items-center justify-center p-6 text-center select-none font-pixel">
          <div className="relative mb-6 flex items-center justify-center">
            <div className="w-24 h-24 bg-[#161a20] border-2 border-[#f59e0b] flex items-center justify-center shadow-[4px_4px_0_#000]">
              <Smartphone className="w-12 h-12 text-[#fbbf24] -rotate-90" />
            </div>
            <RotateCw className="w-6 h-6 text-[#e5e7eb] absolute -top-2 -right-2 animate-spin" style={{ animationDuration: '4s' }} />
          </div>

          <h2 className="text-sm sm:text-base font-black tracking-wider text-[#e5e7eb] uppercase mb-3">
            GIRA TU TELÉFONO EN HORIZONTAL
          </h2>
          <p className="text-[9px] text-[#d1d5db] max-w-xs leading-relaxed mb-5">
            <strong className="text-[#e5e7eb] drop-shadow-[2px_2px_0_#000]">
              super<span className="text-[#dc2626]">N</span>
            </strong>{' '}
            está diseñado para jugarse en horizontal con controles táctiles en pantalla completa.
          </p>

          <div className="px-4 py-2 bg-[#161a20] border-2 border-[#2f3640] text-[8px] text-[#fbbf24] shadow-[3px_3px_0_#000]">
            Al girarlo se activará la pantalla completa
          </div>
        </div>
      )}
    </div>
  );
};
