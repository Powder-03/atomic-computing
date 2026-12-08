import { useState } from 'react';
import { Kanban, LogIn, LogOut, ShieldCheck, UserCheck, Eye } from 'lucide-react';
import { useAuth } from '../context/useAuth';

const DEMO_ROLES = [
  { key: 'owner', email: 'owner@demo.com', label: 'Owner', icon: ShieldCheck },
  { key: 'member', email: 'member@demo.com', label: 'Member', icon: UserCheck },
  { key: 'viewer', email: 'viewer@demo.com', label: 'Viewer', icon: Eye },
];

export default function Navbar({ onOpenAuth, children }) {
  const { user, loginAsDemo, logout } = useAuth();
  const [switchingRole, setSwitchingRole] = useState(null);

  async function handleDemoSwitch(roleKey) {
    setSwitchingRole(roleKey);
    try {
      await loginAsDemo(roleKey);
    } finally {
      setSwitchingRole(null);
    }
  }

  return (
    <header className="bg-slate-900 text-white border-b border-slate-800 px-4 py-2.5">
      <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-indigo-500 text-white">
              <Kanban className="w-4 h-4" />
            </div>
            <span className="font-bold tracking-tight text-base">FlowBoard</span>
          </div>
          {children}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 bg-slate-800 rounded-lg p-1 border border-slate-700">
            <span className="text-[11px] uppercase tracking-wider text-slate-400 px-2 font-medium hidden sm:inline">
              Demo Switch:
            </span>
            {DEMO_ROLES.map(({ key, email, label, icon: Icon }) => {
              const isActive = user?.email === email;
              return (
                <button
                  key={key}
                  type="button"
                  disabled={switchingRole !== null}
                  onClick={() => handleDemoSwitch(key)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                    isActive
                      ? 'bg-indigo-500 text-white shadow-xs'
                      : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              );
            })}
          </div>

          {user ? (
            <div className="flex items-center gap-2.5">
              <div className="text-right hidden md:block">
                <div className="text-xs font-semibold leading-tight">{user.name}</div>
                <div className="text-[11px] text-slate-400 leading-tight">{user.email}</div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
