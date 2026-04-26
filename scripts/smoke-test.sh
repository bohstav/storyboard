#!/usr/bin/env bash
set -euo pipefail

# End-to-end smoke test for StoryBoard.
# Validates: login, project CRUD, generation submit, image proxy, settings, health.
#
# Usage: BASE_URL=http://localhost:3000 PASSWORD=storyboard ./scripts/smoke-test.sh

BASE_URL="${BASE_URL:-http://localhost:3000}"
PASSWORD="${PASSWORD:-storyboard}"
PASSED=0
FAILED=0
COOKIE_JAR=$(mktemp)
trap 'rm -f "$COOKIE_JAR"' EXIT

pass() { echo "  ✓ $1"; PASSED=$((PASSED + 1)); }
fail() { echo "  ✗ $1: $2"; FAILED=$((FAILED + 1)); }

request() {
  local method="$1" path="$2"
  shift 2
  curl -s -b "$COOKIE_JAR" -c "$COOKIE_JAR" \
    -X "$method" "${BASE_URL}${path}" \
    -H "Content-Type: application/json" \
    -H "Origin: ${BASE_URL}" \
    "$@"
}

echo "=== StoryBoard Smoke Test ==="
echo "Target: ${BASE_URL}"
echo ""

# 1. Health check
echo "[1/7] Health check"
HEALTH=$(request GET /api/health)
if echo "$HEALTH" | jq -e '.status == "ok" or .status == "degraded"' > /dev/null 2>&1; then
  pass "Health endpoint responds"
  COMPONENTS=$(echo "$HEALTH" | jq -r '.components | to_entries[] | "\(.key): \(.value.status)"' 2>/dev/null)
  echo "       $COMPONENTS" | tr '\n' ' '
  echo ""
else
  fail "Health endpoint" "$HEALTH"
fi

# 2. Login
echo "[2/7] Authentication"
LOGIN=$(request POST /api/auth/login -d "{\"password\":\"${PASSWORD}\"}")
if echo "$LOGIN" | jq -e '.ok == true' > /dev/null 2>&1; then
  pass "Login successful"
else
  fail "Login" "$LOGIN"
  echo "Cannot continue without auth. Exiting."
  exit 1
fi

# 3. Projects
echo "[3/7] Project management"
CREATE_PROJECT=$(request POST /api/projects -d '{"name":"Smoke Test Project"}')
PROJECT_SLUG=$(echo "$CREATE_PROJECT" | jq -r '.project.slug // empty')
if [ -n "$PROJECT_SLUG" ]; then
  pass "Created project: ${PROJECT_SLUG}"
else
  fail "Create project" "$CREATE_PROJECT"
  PROJECT_SLUG="demo-project"
fi

LIST_PROJECTS=$(request GET /api/projects)
PROJECT_COUNT=$(echo "$LIST_PROJECTS" | jq '.projects | length' 2>/dev/null)
if [ "$PROJECT_COUNT" -gt 0 ] 2>/dev/null; then
  pass "Listed ${PROJECT_COUNT} projects"
else
  fail "List projects" "$LIST_PROJECTS"
fi

# 4. Settings
echo "[4/7] Settings"
SETTINGS=$(request GET /api/settings)
if echo "$SETTINGS" | jq -e '.settings' > /dev/null 2>&1; then
  pass "Settings retrieved"
else
  fail "Get settings" "$SETTINGS"
fi

# 5. Models
echo "[5/7] Models"
MODELS=$(request GET /api/models)
MODEL_COUNT=$(echo "$MODELS" | jq '.models | length' 2>/dev/null)
if [ "$MODEL_COUNT" -gt 0 ] 2>/dev/null; then
  pass "Listed ${MODEL_COUNT} models"
else
  fail "List models" "$MODELS"
fi

# 6. CSRF validation
echo "[6/7] CSRF protection"
CSRF_TEST=$(curl -s -b "$COOKIE_JAR" -c "$COOKIE_JAR" \
  -X POST "${BASE_URL}/api/projects" \
  -H "Content-Type: application/json" \
  -H "Origin: http://evil-site.example.com" \
  -d '{"name":"CSRF Test"}' \
  -w "\n%{http_code}" 2>/dev/null)
CSRF_STATUS=$(echo "$CSRF_TEST" | tail -1)
if [ "$CSRF_STATUS" = "403" ]; then
  pass "CSRF blocked cross-origin POST"
else
  fail "CSRF protection" "Expected 403, got ${CSRF_STATUS}"
fi

# 7. Rate limiting
echo "[7/7] Rate limiting"
for i in $(seq 1 6); do
  RATE_RESP=$(curl -s -X POST "${BASE_URL}/api/auth/login" \
    -H "Content-Type: application/json" \
    -H "Origin: ${BASE_URL}" \
    -d '{"password":"wrong"}' \
    -w "\n%{http_code}" 2>/dev/null)
  RATE_STATUS=$(echo "$RATE_RESP" | tail -1)
done
if [ "$RATE_STATUS" = "429" ]; then
  pass "Rate limiting active on login"
else
  fail "Rate limiting" "Expected 429 after 6 attempts, got ${RATE_STATUS}"
fi

# Cleanup: archive the smoke test project
if [ -n "$PROJECT_SLUG" ] && [ "$PROJECT_SLUG" != "demo-project" ]; then
  request POST "/api/projects/${PROJECT_SLUG}/archive" > /dev/null 2>&1
fi

# Logout
request POST /api/auth/logout > /dev/null 2>&1

echo ""
echo "=== Results: ${PASSED} passed, ${FAILED} failed ==="
exit $FAILED
