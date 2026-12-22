import { useState, useEffect } from 'react';
import { Download, X } from 'lucide-react';

export default function InstallPwaButton({ darkMode }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  });
  const [showHelp, setShowHelp] = useState(false);

  const isIos =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !window.MSStream;

  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowHelp(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') setIsInstalled(true);
      setDeferredPrompt(null);
      return;
    }
    setShowHelp((prev) => !prev);
  };

  return (
    <div className="relative">
      <button
        onClick={handleClick}
        className={`p-2 rounded-xl shadow-lg border backdrop-blur-md transition flex items-center justify-center ${
          darkMode
            ? 'bg-gray-900/95 text-blue-400 border-gray-700 hover:bg-gray-800'
            : 'bg-white/95 text-blue-600 border-gray-200 hover:bg-gray-50'
        }`}
        title="Instalar aplicativo"
      >
        <Download size={15} />
      </button>

      {showHelp && (
        <div
          className={`absolute right-0 top-full mt-2 w-64 p-3 rounded-2xl shadow-2xl border text-xs z-50 ${
            darkMode
              ? 'bg-gray-900/95 border-gray-700 text-gray-200'
              : 'bg-white/95 border-gray-200 text-gray-700'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-semibold">Instalar QuadroBranco</span>
            <button
              onClick={() => setShowHelp(false)}
              className="p-0.5 text-gray-400 hover:text-gray-600 rounded"
              title="Fechar"
            >
              <X size={14} />
            </button>
          </div>
          {isIos ? (
            <p className="leading-relaxed opacity-85">
              Toque em <strong>Compartilhar</strong> na barra do Safari e escolha{' '}
              <strong>Adicionar à Tela de Início</strong>.
            </p>
          ) : (
            <p className="leading-relaxed opacity-85">
              Abra o menu do navegador (<strong>⋮</strong>) e selecione{' '}
              <strong>Instalar aplicativo</strong> ou{' '}
              <strong>Adicionar à tela inicial</strong>.
            </p>
          )}
        </div>
      )}
    </div>
  );
}