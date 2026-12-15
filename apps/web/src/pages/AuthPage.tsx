import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface AuthPageProps {
  mode: 'login' | 'register';
}

const DEMO_EMAIL = 'demo@todoapp.dev';
const DEMO_PASSWORD = 'demo12345';

export function AuthPage({ mode }: AuthPageProps) {
  const { user, loading, signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    return <Navigate to="/" replace />;
  }

  const isLogin = mode === 'login';

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (isLogin) {
        await signIn(email.trim(), password);
      } else {
        await signUp(name.trim(), email.trim(), password);
      }
      navigate('/', { replace: true });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = () => {
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);
    setError(null);
  };

  return (
    <div className="auth-shell">
      <section className="auth-intro">
        <div className="brand brand-large">
          <span className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="brand-name">Todo App</span>
        </div>
        <h1>Plan the week, finish the day.</h1>
        <p>
          Projects, due dates and a dashboard that tells you what is late. Built with Express,
          MongoDB and React.
        </p>
        <ul className="auth-points">
          <li>Group tasks into projects</li>
          <li>Filter by status, priority and tag</li>
          <li>See what is overdue at a glance</li>
        </ul>
      </section>

      <section className="auth-card">
        <h2>{isLogin ? 'Sign in' : 'Create an account'}</h2>
        <p className="auth-sub">
          {isLogin ? 'Use your account or the demo one below.' : 'Takes a second, no email confirmation.'}
        </p>

        <form onSubmit={handleSubmit} className="auth-form">
          {!isLogin && (
            <label className="field">
              <span>Name</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ramy Mohamed"
                autoComplete="name"
                required
                minLength={2}
              />
            </label>
          )}

          <label className="field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={isLogin ? 'Your password' : 'At least 8 characters'}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              required
              minLength={isLogin ? 1 : 8}
            />
          </label>

          {error && <p className="form-error">{error}</p>}

          <button type="submit" className="button button-block" disabled={submitting}>
            {submitting ? 'Please wait' : isLogin ? 'Sign in' : 'Create account'}
          </button>
        </form>

        {isLogin && (
          <button type="button" className="demo-hint" onClick={fillDemo}>
            Demo account: {DEMO_EMAIL} / {DEMO_PASSWORD}
          </button>
        )}

        <p className="auth-switch">
          {isLogin ? (
            <>
              New here? <Link to="/register">Create an account</Link>
            </>
          ) : (
            <>
              Already have an account? <Link to="/login">Sign in</Link>
            </>
          )}
        </p>
      </section>
    </div>
  );
}
