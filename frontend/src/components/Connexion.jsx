
import { useState } from "react";
import {
  GraduationCap,
  PenLine,
  SquareCheckBig,
  BookOpen,
  MessageSquare,
  User,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
} from "lucide-react";
import { connecter, obtenirProfil } from "../services/api";

function Connexion({ choisir }) {
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [voir, setVoir] = useState(false);
  const [erreur, setErreur] = useState("");
  const [oublie, setOublie] = useState(false);
  const [chargement, setChargement] = useState(false);

  const complet = email.trim() && motDePasse;

  const seConnecter = async (e) => {
    e.preventDefault();
    setErreur("");
    setChargement(true);

    try {
      // 1. Vérifier les identifiants auprès du backend
      const donnees = await connecter(email.trim(), motDePasse);

      // 2. Vérifier que le compte est bien celui d'un enseignant
      if (donnees.role !== "enseignant") {
        throw new Error("Cet espace est réservé aux enseignants.");
      }

      // 3. Récupérer le profil enseignant avec le JWT
      const profil = await obtenirProfil(donnees.token);

      // 4. Transmettre les informations à App.jsx
      choisir({
        ...donnees,
        enseignant: profil.enseignant,
      });
    } catch (err) {
      setErreur(err.message || "Impossible de se connecter au serveur.");
    } finally {
      setChargement(false);
    }
  };

  return (
    <div className="login-page">
      {/* Panneau gauche */}
      <div className="login-gauche">
        <span className="cercle c1"></span>
        <span className="cercle c2"></span>
        <span className="cercle c3"></span>

        <div className="login-marque">
          <div className="login-logo">
            <span className="logo-boite">
              <GraduationCap size={26} />
            </span>
            EduSpace
          </div>
          <small>Espace enseignants</small>
        </div>

        <div className="login-texte">
          <h2>Bonne journée de classe</h2>
          <p>
            Connectez-vous pour retrouver vos classes, vos cours et le suivi de
            vos élèves.
          </p>

          <div className="login-tags">
            <span><PenLine size={24} strokeWidth={1.8} /> Notes</span>
            <span><SquareCheckBig size={24} strokeWidth={1.8} /> Absences</span>
            <span><BookOpen size={24} strokeWidth={1.8} /> Devoirs</span>
            <span><MessageSquare size={24} strokeWidth={1.8} /> Messagerie</span>
          </div>
        </div>

        <svg className="vague" viewBox="0 0 700 140" preserveAspectRatio="none">
          <path
            d="M0 60 C 120 10, 260 20, 380 60 S 600 110, 700 40 L700 140 L0 140 Z"
            fill="rgba(255,255,255,0.22)"
          />
          <path
            d="M0 100 C 140 70, 280 85, 400 100 S 600 125, 700 85 L700 140 L0 140 Z"
            fill="rgba(255,255,255,0.28)"
          />
        </svg>
      </div>

      {/* Formulaire */}
      <div className="login-droite">
        <form className="login-form" onSubmit={seConnecter}>
          <h1>Connexion</h1>
          <p className="login-sous-titre">
            Saisissez vos informations pour accéder à votre espace.
          </p>

          <div className="login-groupe">
            <label htmlFor="email">Adresse e-mail</label>
            <div className="login-champ">
              <User size={22} strokeWidth={1.8} />
              <input
                id="email"
                type="email"
                placeholder="exemple@ecole.dz"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
              />
            </div>
          </div>

          <div className="login-groupe">
            <label htmlFor="mdp">Mot de passe</label>
            <div className="login-champ">
              <Lock size={22} strokeWidth={1.8} />
              <input
                id="mdp"
                type={voir ? "text" : "password"}
                placeholder="Votre mot de passe"
                value={motDePasse}
                onChange={(e) => setMotDePasse(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="login-oeil"
                onClick={() => setVoir(!voir)}
                aria-label="Afficher le mot de passe"
              >
                {voir ? <EyeOff size={24} /> : <Eye size={24} />}
              </button>
            </div>
          </div>

          {erreur && <p className="erreur">{erreur}</p>}

          <button
            className="login-btn"
            type="submit"
            disabled={!complet || chargement}
          >
            {chargement ? "Connexion en cours..." : "Se connecter"}
            {!chargement && <ArrowRight size={22} />}
          </button>

          <button
            type="button"
            className="login-oublie"
            onClick={() => setOublie(!oublie)}
          >
            Mot de passe oublié ?
          </button>

          {oublie && (
            <p className="login-info">
              Contactez l'administration de l'établissement pour réinitialiser
              votre mot de passe.
            </p>
          )}
        </form>
      </div>
    </div>
  );
}

export default Connexion;
