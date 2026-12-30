#!/usr/bin/env bash
set -euo pipefail

API_URL="${API_URL:-http://127.0.0.1:3000}"
FRONT_URL="${FRONT_URL:-http://127.0.0.1:8080}"

pass() { echo "✅ PASS: $1"; }
fail() { echo "❌ FAIL: $1"; exit 1; }

check_status() {
  local method="$1" url="$2" expected="$3" label="$4"
  shift 4 || true
  local status
  status=$(curl -s -o /dev/null -w "%{http_code}" -X "$method" "$@" "$url")
  [[ "$status" == "$expected" ]] && pass "$label ($status)" || fail "$label — attendu $expected, reçu $status"
}

check_protected_if_exists() {
  local url="$1" label="$2"
  local status
  status=$(curl -s -o /dev/null -w "%{http_code}" "$url")
  if [[ "$status" == "401" || "$status" == "403" ]]; then
    pass "$label protégé ($status)"
  elif [[ "$status" == "404" ]]; then
    echo "ℹ️ SKIP: $label non encore mergé (404)"
  else
    fail "$label — attendu 401/403 (ou 404 si absent), reçu $status"
  fi
}

echo "=== 1. Infrastructure & Frontend ==="
curl -fsS "$API_URL/api/health" | grep -qiE "ok|status|healthy|up" \
  && pass "GET /api/health OK" \
  || fail "GET /api/health invalide"
check_status GET "$FRONT_URL/" "200" "Frontend Nginx répond en 200"
check_status GET "$API_URL/api/route-inexistante" "404" "Route inconnue retourne 404"

echo "=== 2. Sécurité & Durcissement Production (SRS §7.3) ==="
check_status GET "$API_URL/api/auth/2fa/dev-code?email=test@example.com" "404" "Endpoint 2FA dev-code désactivé en prod"
curl -sI "$API_URL/api/health" | grep -qi "x-content-type-options" \
  && pass "En-têtes Helmet présents" \
  || fail "En-tête X-Content-Type-Options manquant"

echo "=== 3. Protection JWT / RBAC — Tous les rôles (sans token) ==="
# Socle commun & Super-Admin / Admin 
check_status GET "$API_URL/api/me" "401" "[Commun] /api/me"
check_status GET "$API_URL/api/audit-logs" "401" "[Super-Admin] /api/audit-logs"
check_status GET "$API_URL/api/admin-requests" "401" "[Super-Admin] /api/admin-requests"
check_status GET "$API_URL/api/etablissements" "401" "[Super-Admin] /api/etablissements"
check_status GET "$API_URL/api/settings" "401" "[Super-Admin] /api/settings"

# Token invalide / expiré 
check_status GET "$API_URL/api/me" "401" "[TS-11] Rejet JWT invalide" \
  -H "Authorization: Bearer faux.token.jwt"

# Modules métiers 
check_protected_if_exists "$API_URL/api/eleves/me/notes" "[Élève] /api/eleves/me/notes"
check_protected_if_exists "$API_URL/api/parents/enfants" "[Parent] /api/parents/enfants"
check_protected_if_exists "$API_URL/api/enseignants/classes" "[Enseignant] /api/enseignants/classes"
check_protected_if_exists "$API_URL/api/absences" "[Absences] /api/absences"
check_protected_if_exists "$API_URL/api/messages" "[Messagerie] /api/messages"
check_protected_if_exists "$API_URL/api/autorisations" "[Autorisations] /api/autorisations"
check_protected_if_exists "$API_URL/api/devoirs" "[Devoirs] /api/devoirs"

echo "=== 4. Anti-Force-Brute sur /api/auth/login ==="
RATE_LIMITED=false
for i in $(seq 1 20); do
  CODE=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$API_URL/api/auth/login" \
    -H "Content-Type: application/json" \
    -d '{"email":"bruteforce@example.com","password":"wrong"}')
  if [[ "$CODE" == "429" ]]; then
    RATE_LIMITED=true
    break
  fi
done
[[ "$RATE_LIMITED" == "true" ]] \
  && pass "Rate limiting actif (HTTP 429 déclenché)" \
  || fail "Rate limiting inactif (vérifier DISABLE_RATE_LIMIT=false)"

echo "🎉 Vérification CD globale terminée avec succès !"