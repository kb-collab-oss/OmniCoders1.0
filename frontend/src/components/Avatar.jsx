const palettes = [
  { fond: "#e8edf9", texte: "#1e3a8a" },
  { fond: "#dcf5ec", texte: "#0f766e" },
  { fond: "#fdebd8", texte: "#9a4a0c" },
  { fond: "#f1e6fb", texte: "#7e22ce" },
  { fond: "#fde4ec", texte: "#be185d" },
];

export const initiales = (nom) =>
  nom
    .split(" ")
    .map((mot) => mot.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();

function Avatar({ nom }) {
  const somme = [...nom].reduce((total, c) => total + c.charCodeAt(0), 0);
  const p = palettes[somme % palettes.length];

  return (
    <span
      className="eleve-avatar"
      style={{ background: p.fond, color: p.texte }}
    >
      {initiales(nom)}
    </span>
  );
}

export default Avatar;