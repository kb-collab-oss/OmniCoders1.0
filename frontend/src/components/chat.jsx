
import { useState, useEffect, useRef } from "react";
import { Send } from "lucide-react";
import Banniere from "./Banniere";
import Avatar from "./Avatar";

const nomComplet = (contact) =>
  `${contact.prenom || ""} ${contact.nom || ""}`.trim();

const abrege = (nom) =>
  nom
    .split(/\s+/)
    .filter(Boolean)
    .map((mot) => mot.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();

function Chat({
  classe,
  contacts,
  messages,
  nonLus,
  contactActif,
  setContactActif,
  envoyer,
}) {
  const [texte, setTexte] = useState("");
  const bas = useRef(null);

  const contactSelectionne = contacts.find(
    (c) => Number(c.utilisateur_id) === Number(contactActif)
  );

  const nomActif = contactSelectionne
    ? nomComplet(contactSelectionne)
    : "";

  const conversation = contactActif
    ? messages[contactActif] || []
    : [];

  useEffect(() => {
    bas.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, contactActif]);

  const valider = async () => {
    if (!texte.trim() || !contactActif) return;

    const contenu = texte.trim();
    await envoyer(contactActif, contenu);
    setTexte("");
  };

  return (
    <section>
      <Banniere
        titre={`Messagerie · ${classe.nom}`}
        texte="Échangez avec les parents autorisés de vos classes."
      />

      <div className="carte-chevauche chat-carte">
        <div className="chat-liste">
          {contacts.map((c) => {
            const id = c.utilisateur_id;
            const nom = nomComplet(c);

            return (
              <button
                key={id}
                className={
                  Number(id) === Number(contactActif)
                    ? "chat-contact actif"
                    : "chat-contact"
                }
                onClick={() => setContactActif(id)}
              >
                <Avatar nom={abrege(nom)} />
                <span className="chat-contact-nom">{nom}</span>
                {nonLus[id] > 0 && (
                  <span className="pastille">{nonLus[id]}</span>
                )}
              </button>
            );
          })}

          {contacts.length === 0 && (
            <p className="chat-vide">
              Aucun parent autorisé à contacter pour le moment.
            </p>
          )}
        </div>

        <div className="chat-droite">
          <div className="chat-entete">
            {nomActif || "Sélectionnez un parent"}
          </div>

          <div className="chat-fil">
            {contactActif && conversation.length === 0 && (
              <p className="chat-vide">
                Aucun message pour le moment.
              </p>
            )}

            {conversation.map((m, i) => (
              <div key={m.id || i} className={`chat-ligne ${m.de}`}>
                {m.de === "autre" && (
                  <Avatar nom={abrege(nomActif)} />
                )}

                <div className={`chat-bulle ${m.de}`}>
                  <span>{m.texte}</span>
                  <small>{m.heure}</small>
                </div>
              </div>
            ))}

            <div ref={bas} />
          </div>

          <div className="chat-pied">
            <input
              className="chat-input"
              placeholder="Écrire un message…"
              value={texte}
              disabled={!contactActif}
              onChange={(e) => setTexte(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && valider()}
            />

            <button
              className="chat-envoyer"
              onClick={valider}
              disabled={!contactActif || !texte.trim()}
              aria-label="Envoyer"
            >
              <Send size={26} strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Chat;
