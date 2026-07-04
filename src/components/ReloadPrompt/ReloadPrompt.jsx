import React from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import './ReloadPrompt.css';

function ReloadPrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r) {
      console.log('SW Registered: ', r);
    },
    onRegisterError(error) {
      console.log('SW registration error', error);
    },
  });

  const close = () => {
    setOfflineReady(false);
    setNeedRefresh(false);
  };

  if (!offlineReady && !needRefresh) return null;

  return (
    <div className="ReloadPrompt-container">
      <div className="ReloadPrompt-toast">
        <div className="ReloadPrompt-message">
          {offlineReady
            ? <span>App lista para trabajar offline</span>
            : <span>¡Nueva versión disponible! Haz clic en actualizar para aplicarla.</span>}
        </div>
        <div className="ReloadPrompt-buttons">
          {needRefresh && (
            <button className="ReloadPrompt-toast-button" onClick={() => updateServiceWorker(true)}>
              Actualizar Ahora
            </button>
          )}
          <button className="ReloadPrompt-toast-button close-btn" onClick={() => close()}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

export default ReloadPrompt;
