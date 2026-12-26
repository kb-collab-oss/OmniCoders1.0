import { useEffect } from "react";

function Toast({ toast, ouvrir, fermer }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(fermer, 5000);
    return () => clearTimeout(t);
  }, [toast]);

  if (!toast) return null;

  return (
    <div className="toast" onClick={() => ouvrir(toast.contact)}>
      <div className="toast-icone">💬</div>
      <div className="toast-corps">
        <strong>{toast.contact}</strong>
        <span>{toast.texte}</span>
      </div>
      <button
        className="toast-fermer"
        onClick={(e) => {
          e.stopPropagation();
          fermer();
        }}
      >
        ✕
      </button>
    </div>
  );
}

export default Toast;