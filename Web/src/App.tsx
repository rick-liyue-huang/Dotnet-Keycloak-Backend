import { useAuth } from 'react-oidc-context'
import './App.css'

function App() {
  const auth = useAuth()

  if (auth.isLoading) {
    return <div style={{ padding: 24 }}>Loading...</div>
  }

  if (auth.error) {
    return (
      <div style={{ padding: 24, color: 'crimson' }}>
        <h2>Authentication error</h2>
        <pre>{auth.error.message}</pre>
      </div>
    )
  }

  if (auth.isAuthenticated) {
    const profile = auth.user?.profile
    return (
      <div style={{ padding: 24, fontFamily: 'system-ui, sans-serif' }}>
        <h1>Hello, {profile?.preferred_username ?? profile?.name ?? 'user'} 👋</h1>
        <p>You are signed in via Keycloak.</p>

        <h3>ID Token claims</h3>
        <pre style={{ background: '#f4f4f4', padding: 12, borderRadius: 6 }}>
          {JSON.stringify(profile, null, 2)}
        </pre>

        <h3>Access token (truncated)</h3>
        <pre style={{ background: '#f4f4f4', padding: 12, borderRadius: 6 }}>
          {auth.user?.access_token?.slice(0, 60)}...
        </pre>

        <button onClick={() => void auth.signoutRedirect()}>Sign out</button>
      </div>
    )
  }

  return (
    <div style={{ padding: 24, fontFamily: 'system-ui, sans-serif' }}>
      <h1>Dotnet-Keycloak-Project — Web</h1>
      <p>You are not signed in.</p>
      <button onClick={() => void auth.signinRedirect()}>Sign in with Keycloak</button>
    </div>
  )
}

export default App
