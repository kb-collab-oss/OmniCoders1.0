function Banniere({ titre, texte, image, children }) {
  const fond = image
    ? { backgroundImage: `linear-gradient(120deg, rgba(30,58,138,0.9), rgba(23,46,110,0.7)), url(${image})` }
    : {};

  return (
    <div className="banniere" style={fond}>
      <span className="ban-cercle b1"></span>
      <span className="ban-cercle b2"></span>

      <div className="ban-texte">
        <h1>{titre}</h1>
        {texte && <p>{texte}</p>}
      </div>

      {children && <div className="ban-droite">{children}</div>}
    </div>
  );
}

export default Banniere;