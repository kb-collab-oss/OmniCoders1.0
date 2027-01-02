#!/usr/bin/env bash
# Vérification de la plateforme déployée en recette (utilisée par .github/workflows/cd.yml).
# Usage : API_URL=http://127.0.0.1:4000 FRONT_URL=http://127.0.0.1:8080 bash backend/scripts/cd-verify.sh
# Contrôles : infra, durcissement production (SRS §7.3), RBAC sans jeton, parcours élève réel, anti-force-brute.
# Le script compte les échecs et sort en erreur (code 1) s'il y en a au moins un.
# Prérequis : base de RECETTE (comptes de test du seed, mot de passe Test1234).set -uo pipefail

API_URL="${API_URL:-http://127.0.0.1:4000}"
FRONT_URL="${FRONT_URL:-http://127.0.0.1:8080}"
ELEVE_EMAIL="${ELEVE_EMAIL:-eleve.a1@ecole.test}"
PARENT_EMAIL="${PARENT_EMAIL:-parent.a@ecole.test}"
SEED_PASSWORD="${SEED_PASSWORD:-Test1234}"

FAILS=0
pass() { echo "✅ PASS: $1"; }
fail() { echo "❌ FAIL: $1"; FAILS=$((FAILS + 1)); }
skip() { echo "ℹ️  SKIP: $1"; }

http_status() { curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$@"; }


expect_status() {
  local label="$1" expected="$2" status
  shift 2
  status=$(http_status "$@")
  if [[ "$status" == "$expected" ]]; then
    pass "$label ($status)"
  else
    fail "$label : attendu $expected, reçu $status"
  fi
}


expect_protected_if_exists() {
  local label="$1" url="$2" status
  status=$(http_status "$url")
  case "$status" in
    401 | 403) pass "$label protégé ($status)" ;;
    404) skip "$label : route absente (module pas encore mergé)" ;;
    *) fail "$label : attendu 401/403 (ou 404 si absent), reçu $status" ;;
  esac
}

json_field() { python3 -c 'import json,sys; print(json.load(sys.stdin).get(sys.argv[1], ""))' "$1" 2>/dev/null; }

login() {
  curl -s --max-time 10 -X POST "$API_URL/api/auth/login" \
    -H 'Content-Type: application/json' \
    -d "{\"email\":\"$1\",\"password\":\"$SEED_PASSWORD\"}"
}

echo "=== 1. Infrastructure & Frontend ==="
body=$(curl -s --max-time 10 "$API_URL/api/health")
if [[ "$body" == *'"status":"ok"'* ]]; then pass "GET /api/health (API directe)"; else fail "GET /api/health invalide : $body"; fi
expect_status "GET /api/health via le frontend (proxy Nginx /api -> backend)" 200 "$FRONT_URL/api/health"
expect_status "Frontend Nginx répond" 200 "$FRONT_URL/"
expect_status "Route inconnue -> 404" 404 "$API_URL/api/route-inexistante"

echo "=== 2. Durcissement production (SRS §7.3) ==="
expect_status "Endpoint 2FA dev-code désactivé en production" 404 "$API_URL/api/auth/2fa/dev-code?email=test@example.com"
headers=$(curl -sI --max-time 10 "$API_URL/api/health")
if grep -qi 'x-content-type-options' <<<"$headers"; then pass "En-têtes Helmet présents"; else fail "En-tête X-Content-Type-Options manquant"; fi

echo "=== 3. Protection JWT / RBAC (sans jeton) ==="
for route in /api/me/profil /api/me/notes /api/me/bulletin.pdf /api/eleves/1/notes \
  /api/audit-logs /api/admin-requests /api/etablissements /api/settings; do
  expect_status "[sans jeton] $route" 401 "$API_URL$route"
done
expect_status "[TS-11] jeton invalide rejeté" 401 -H "Authorization: Bearer faux.token.jwt" "$API_URL/api/me/notes"


expect_protected_if_exists "[Parent] /api/parents/enfants" "$API_URL/api/parents/enfants"
expect_protected_if_exists "[Enseignant] /api/enseignants/classes" "$API_URL/api/enseignants/classes"
expect_protected_if_exists "[Absences] /api/absences" "$API_URL/api/absences"
expect_protected_if_exists "[Messagerie] /api/messages" "$API_URL/api/messages"
expect_protected_if_exists "[Autorisations] /api/autorisations" "$API_URL/api/autorisations"
expect_protected_if_exists "[Devoirs] /api/devoirs" "$API_URL/api/devoirs"

echo "=== 4. Parcours élève réel (connexion, notes, bulletin PDF, droits) ==="
if [[ "${SKIP_FUNCTIONAL:-false}" == "true" ]]; then
  skip "parcours fonctionnel désactivé (SKIP_FUNCTIONAL=true)"
else
  TOKEN=$(login "$ELEVE_EMAIL" | json_field token)
  if [[ -z "$TOKEN" ]]; then
    fail "Connexion de l'élève $ELEVE_EMAIL impossible (base de recette chargée ? mot de passe de test ?)"
  else
    pass "Connexion de l'élève"
    AUTH=(-H "Authorization: Bearer $TOKEN")
    expect_status "Profil de l'élève" 200 "${AUTH[@]}" "$API_URL/api/me/profil"

    notes=$(curl -s --max-time 10 "${AUTH[@]}" "$API_URL/api/me/notes")
    if [[ "$notes" == *'"bulletinDisponible"'* && "$notes" == *'"notes"'* ]]; then pass "Notes de l'élève"; else fail "Notes de l'élève invalides"; fi

    pdf=$(mktemp)
    code=$(curl -s --max-time 20 -o "$pdf" -w '%{http_code}' "${AUTH[@]}" "$API_URL/api/me/bulletin.pdf?periode_id=1")
    if [[ "$code" == "200" && "$(head -c 5 "$pdf")" == "%PDF-" ]]; then pass "Bulletin PDF généré"; else fail "Bulletin PDF invalide (HTTP $code)"; fi
    rm -f "$pdf"

    expect_status "[IDOR] l'élève ne lit pas les notes d'un autre élève" 403 "${AUTH[@]}" "$API_URL/api/eleves/999999/notes"

    PARENT_TOKEN=$(login "$PARENT_EMAIL" | json_field token)
    if [[ -z "$PARENT_TOKEN" ]]; then
      fail "Connexion du parent $PARENT_EMAIL impossible"
    else
      expect_status "[RBAC] un parent n'entre pas dans l'espace élève" 403 -H "Authorization: Bearer $PARENT_TOKEN" "$API_URL/api/me/notes"
    fi
  fi
fi

echo "=== 5. Anti-force-brute sur /api/auth/login (en dernier : consomme le quota de connexions) ==="
RATE_LIMITED=false
for _ in $(seq 1 15); do
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 -X POST "$API_URL/api/auth/login" \
    -H 'Content-Type: application/json' \
    -d '{"email":"bruteforce@example.com","password":"wrong"}')
  if [[ "$code" == "429" ]]; then
    RATE_LIMITED=true
    break
  fi
done
if [[ "$RATE_LIMITED" == "true" ]]; then pass "Limitation de débit active (HTTP 429)"; else fail "Limitation de débit inactive (vérifier DISABLE_RATE_LIMIT=false)"; fi

echo "-----------------------------------------------"
if ((FAILS > 0)); then
  echo " $FAILS vérification(s) en échec"
  exit 1
fi
echo " Vérification CD terminée : tout est conforme"
