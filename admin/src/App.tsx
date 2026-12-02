import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, configMissing, db } from './lib/firebase';
import { Login } from './components/Login';
import { Dashboard } from './components/Dashboard';
import { Loading } from './components/States';

type Phase = { name: 'loading' } | { name: 'out' } | { name: 'in'; user: User };

function AuthGate() {
  const [phase, setPhase] = useState<Phase>({ name: 'loading' });
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let current = 0;
    return onAuthStateChanged(auth, (user) => {
      const run = ++current;
      if (!user) {
        setPhase({ name: 'out' });
        return;
      }
      setPhase({ name: 'loading' });
      void (async () => {
        try {
          const snap = await getDoc(doc(db, 'users', user.uid));
          if (run !== current) return;
          if (snap.exists() && snap.get('role') === 'admin') {
            setNotice(null);
            setPhase({ name: 'in', user });
          } else {
            setNotice('This account is not an admin. The admin panel is only for administrators. Customers and dealers use the Android app.');
            await signOut(auth);
          }
        } catch {
          if (run !== current) return;
          setNotice('Could not verify your account role. Check your connection and try again.');
          await signOut(auth);
        }
      })();
    });
  }, []);

  if (phase.name === 'loading') {
    return (
      <div className="fullscreen">
        <Loading label="Checking your session..." />
      </div>
    );
  }
  if (phase.name === 'out') return <Login notice={notice} onAttempt={() => setNotice(null)} />;
  return <Dashboard user={phase.user} />;
}

function ConfigError({ missing }: { missing: string[] }) {
  return (
    <main className="login">
      <div className="login-card">
        <h1>Setup needed</h1>
        <p className="muted">These environment variables are missing. Copy .env.example to .env and fill them in, then restart.</p>
        <ul className="missing">
          {missing.map((m) => (
            <li key={m} className="mono">
              {m}
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

export default function App() {
  return configMissing.length > 0 ? <ConfigError missing={configMissing} /> : <AuthGate />;
}
