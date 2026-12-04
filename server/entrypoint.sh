#!/bin/sh
# Load Key Vault files before Nitro reads its private runtime configuration.
set -eu

secrets_dir=${PLATFORM_SECRETS_DIR:-/mnt/secrets}
if [ -f "$secrets_dir/viewer-github-oauth-client-id" ]; then
  NUXT_OAUTH_GITHUB_CLIENT_ID=$(cat "$secrets_dir/viewer-github-oauth-client-id")
  export NUXT_OAUTH_GITHUB_CLIENT_ID
fi
if [ -f "$secrets_dir/viewer-github-oauth-client-secret" ]; then
  NUXT_OAUTH_GITHUB_CLIENT_SECRET=$(cat "$secrets_dir/viewer-github-oauth-client-secret")
  export NUXT_OAUTH_GITHUB_CLIENT_SECRET
fi
if [ -f "$secrets_dir/viewer-session-password" ]; then
  NUXT_APP_SECRET=$(cat "$secrets_dir/viewer-session-password")
  export NUXT_APP_SECRET
fi

exec "$@"
