import type { AuthProviderProps } from 'react-oidc-context'
import { WebStorageStateStore } from 'oidc-client-ts'

// TODO: 等第 4 课在 Keycloak 里创建好 Realm 和 Client 后，把这里的占位符替换成真实值。
const KEYCLOAK_BASE_URL = 'http://localhost:8080'
const KEYCLOAK_REALM = 'REPLACE_WITH_REALM_NAME'
const KEYCLOAK_CLIENT_ID = 'REPLACE_WITH_CLIENT_ID'

export const oidcConfig: AuthProviderProps = {
  authority: `${KEYCLOAK_BASE_URL}/realms/${KEYCLOAK_REALM}`,
  client_id: KEYCLOAK_CLIENT_ID,
  redirect_uri: `${window.location.origin}/callback`,
  post_logout_redirect_uri: window.location.origin,
  response_type: 'code',
  scope: 'openid profile email',
  userStore: new WebStorageStateStore({ store: window.localStorage }),
  onSigninCallback: () => {
    window.history.replaceState({}, document.title, window.location.pathname)
  },
}
