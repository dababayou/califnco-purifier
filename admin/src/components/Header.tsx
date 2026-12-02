import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { DropIcon, LogoutIcon } from './Icons';

export function Header({ email }: { email: string }) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand">
          <span className="brand-mark">
            <DropIcon size={18} />
          </span>
          <span>Califnco Admin</span>
        </div>
        <span className="live" title="Data syncs in realtime">
          <span className="live-dot" />
          Live
        </span>
        <span className="spacer" />
        <span className="who" title={email}>
          {email}
        </span>
        <button className="btn btn-ghost" onClick={() => void signOut(auth)}>
          <LogoutIcon />
          <span>Sign out</span>
        </button>
      </div>
    </header>
  );
}
