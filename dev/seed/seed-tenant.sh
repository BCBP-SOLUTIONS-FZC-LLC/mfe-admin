#!/bin/sh
# Creates the development tenant that dev/envoy/envoy.real.yaml injects the identity of (docker-compose.real.yml):
# tenant 00000000-0000-4000-8000-000000000001, slug `bcbp`, owner 00000000-0000-4000-8000-0000000000a1, then points
# it (realm_id, realm_type and keycloak_shard are all required) at the local Keycloak realm `tenant-bcbp` (a dedicated realm) so web-shell's tenant resolve finds it. Calls the
# service directly as the in-mesh `iam-system` caller (the Swagger's /internal routes). Idempotent: a repeat
# provisioning answers 200, the realm patch is a plain overwrite.
set -eu
BASE="${ORG_MEMBERSHIP_URL:-http://org-membership:8080}"
TENANT="${TENANT_ID:-00000000-0000-4000-8000-000000000001}"
OWNER="${OWNER_USER_ID:-00000000-0000-4000-8000-0000000000a1}"
SLUG="${TENANT_SLUG:-bcbp}"
REALM="${TENANT_REALM:-tenant-bcbp}"
H1="x-user-id: iam-system"; H2="x-tenant-roles: iam-system"; H3="x-tenant-id: $TENANT"; CT="content-type: application/json"

i=0
until curl -fsS -o /dev/null "$BASE/healthz"; do
  i=$((i + 1)); [ "$i" -le 60 ] || { echo "org-membership did not answer /healthz" >&2; exit 1; }
  sleep 2
done

code=$(curl -sS -o /tmp/create.out -w '%{http_code}' -X POST "$BASE/api/v1/internal/tenants" -H "$H1" -H "$H2" -H "$H3" -H "$CT" \
  -d "{\"tenant_id\":\"$TENANT\",\"name\":\"Acme Construction\",\"slug\":\"$SLUG\",\"plan\":\"enterprise\",\"owner_user_id\":\"$OWNER\"}")
case "$code" in 200|201) echo "tenant provisioned ($code)" ;; *) echo "provisioning failed: $code"; cat /tmp/create.out; exit 1 ;; esac

# The realm patch is an optimistic write: the service wants the tenant's current `record_version` in the body (the
# pinned Swagger does not list it; without it the call answers 409 OPTIMISTIC_LOCK_CONFLICT). The provisioning
# answer is the current tenant (also on a replay), so read it from there, and skip the patch when the realm is
# already set (a second `up`).
cp /tmp/create.out /tmp/tenant.out
if grep -q "\"realm_id\":\"$REALM\"" /tmp/tenant.out; then echo "realm already $REALM"; exit 0; fi
version=$(grep -o '"record_version":[0-9]*' /tmp/tenant.out | head -n 1 | cut -d: -f2)
[ -n "$version" ] || { echo "no record_version in the tenant"; cat /tmp/tenant.out; exit 1; }
code=$(curl -sS -o /tmp/realm.out -w '%{http_code}' -X PATCH "$BASE/api/v1/internal/tenants/$TENANT" -H "$H1" -H "$H2" -H "$H3" -H "$CT" \
  -d "{\"realm_id\":\"$REALM\",\"realm_type\":\"dedicated\",\"keycloak_shard\":\"shard-1\",\"record_version\":$version}")
case "$code" in 200|204) echo "realm set ($code)" ;; *) echo "realm patch failed: $code"; cat /tmp/realm.out; exit 1 ;; esac
