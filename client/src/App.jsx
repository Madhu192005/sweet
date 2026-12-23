import { useCallback, useEffect, useRef, useState } from 'react'
import Dashboard from './Dashboard'
import Icon from './Icon'
import { api } from './api'
import './App.css'

function AuthForm({ register, navigate, signedIn, notice }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  async function submit(event) {
    event.preventDefault()
    if (lock.current) return
    const fields = new FormData(event.currentTarget)
    const body = { email: fields.get('email').trim(), password: fields.get('password') }
    if (register) body.name = fields.get('name').trim()
    setError('')
    if (new TextEncoder().encode(body.password).length > 72) {
      setError('Password must be 72 bytes or fewer.')
      return
    }
    if (register && body.password !== fields.get('confirm')) {
      setError('The passwords do not match.')
      return
    }
    lock.current = true
    setBusy(true)
    try {
      if (register) {
        await api('auth/register', { method: 'POST', body })
        navigate('/login', 'Account created. Sign in to open your journal.')
      } else {
        const result = await api('auth/login', { method: 'POST', body })
        signedIn(result.token)
      }
    } catch (err) { setError(err.message) }
    finally { lock.current = false; setBusy(false) }
  }
  return <main className="auth-layout">
    <aside className="journal-cover">
      <div className="cover-icon"><Icon name="journal" size={26} /></div>
      <h2>Your glucose<br /><em>journal.</em></h2>
      <p>Record your daily readings and see how they change over time.</p>
      <div className="cover-chart" aria-hidden="true"><svg viewBox="0 0 400 95" preserveAspectRatio="none">
        <path d="M-5 76 C30 76 40 32 72 39 S115 85 148 53 S185 13 211 33 S248 67 273 38 S309 9 335 27 S366 48 406 12" />
      </svg></div>
    </aside>
    <section className="auth-panel">
      <h1>{register ? 'Create an account' : 'Welcome back'}</h1>
      <p>{register ? 'Start your personal blood glucose journal.' : 'Sign in to your Sweety account.'}</p>
      {notice && <p className="notice" role="status">{notice}</p>}
      <form onSubmit={submit}>
        {register && <label>Name<input name="name" autoComplete="name" maxLength="120" required /></label>}
        <label>Email address<input name="email" type="email" placeholder="you@example.com" autoComplete="email" maxLength="254" required /></label>
        <label>Password<input type="password" name="password" autoComplete={register ? 'new-password' : 'current-password'} required /></label>
        {register && <label>Confirm password<input type="password" name="confirm" autoComplete="new-password" required /></label>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}<Icon name="arrow" size={17} /></button>
      </form>
      <p className="auth-switch">{register ? 'Already have an account?' : 'New to Sweety?'}{' '}
        <a href={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</a></p>
    </section>
  </main>
}

export default function App() {
  const [path, setPath] = useState(() => location.pathname === '/register' ? '/register' : '/login')
  const [token, setToken] = useState(() => sessionStorage.getItem('sweety.token'))
  const [user, setUser] = useState(null)
  const [notice, setNotice] = useState('')
  const [profileError, setProfileError] = useState('')
  const [retry, setRetry] = useState(0)
  const navigate = useCallback((url, message = '') => {
    history.replaceState(null, '', url)
    setPath(url)
    setNotice(message)
  }, [])
  const signOut = useCallback((message = '') => {
    sessionStorage.removeItem('sweety.token')
    setToken(null)
    setUser(null)
    setProfileError('')
    navigate('/login', message)
  }, [navigate])
  const expired = useCallback(() => signOut('Your session expired. Please sign in again.'), [signOut])
  useEffect(() => {
    if (!token) {
      if (!['/register', '/login'].includes(location.pathname)) history.replaceState(null, '', '/login')
      return
    }
    const controller = new AbortController()
    api('auth/me', { token, signal: controller.signal }).then(({ user: profile }) => {
      if (controller.signal.aborted) return
      setUser(profile)
      if (location.pathname !== '/dashboard') navigate('/dashboard')
    }).catch(err => {
      if (controller.signal.aborted) return
      if (err.status === 401) expired()
      else setProfileError(err.message)
    })
    return () => controller.abort()
  }, [token, navigate, expired, retry])
  useEffect(() => {
    if (!user || !token) return
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const expiresAt = JSON.parse(atob(payload)).exp * 1000
    const timer = setTimeout(expired, Math.max(0, expiresAt - Date.now()))
    return () => clearTimeout(timer)
  }, [user, token, expired])
  return <>
    <header className="topbar"><div className="bar-inner">
      <div className="brand"><span className="brand-mark"><Icon name="pulse" size={26} /></span>Sweety</div>
      <span className="product-name">Glucose journal</span>
      {user && <div className="account"><span>{user.email}</span><button className="quiet" onClick={() => signOut()}><Icon name="logout" size={16} />Log out</button></div>}
    </div></header>
    {!token ? <AuthForm key={path} register={path === '/register'} notice={notice} navigate={navigate}
      signedIn={value => { sessionStorage.setItem('sweety.token', value); setToken(value) }} />
      : user ? <Dashboard token={token} expired={expired} />
      : <main className="shell" role="status">{profileError ? <>{profileError} <button onClick={() => { setProfileError(''); setRetry(retry + 1) }}>Retry</button></> : 'Opening your journal…'}</main>}
  </>
}
