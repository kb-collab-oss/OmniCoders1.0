import { useState } from "react";

function Img({ src, alt = "", className = "" }) {
  const [erreur, setErreur] = useState(false);

  if (erreur) {
    return <div className={`img-vide ${className}`}>🖼️</div>;
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setErreur(true)}
    />
  );
}

export default Img;