import {
  Calculator,
  History,
  KeyRound,
  LogOut,
  Menu,
  Settings2,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useState, type ComponentType, type ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';
import { ChangePasswordModal } from './ChangePasswordModal';

export type AppTab = 'roleta' | 'historico' | 'gestores' | 'configuracoes' | 'usuarios';

interface NavItem {
  id: AppTab;
  label: string;
  icon: ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  { id: 'roleta', label: 'Roleta', icon: Calculator },
  { id: 'historico', label: 'Histórico', icon: History },
  { id: 'gestores', label: 'Gestores', icon: Users },
  { id: 'configuracoes', label: 'Configurações', icon: Settings2, adminOnly: true },
  { id: 'usuarios', label: 'Usuários', icon: UserCog, adminOnly: true },
];

interface AppShellProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  children: ReactNode;
}

export function AppShell({ activeTab, onTabChange, children }: AppShellProps) {
  const { user, logout } = useAuth();
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAdmin = user?.role === 'admin';
  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  const handleNavClick = (tab: AppTab) => {
    onTabChange(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-brand-deep bg-brand-navy text-white shadow-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => handleNavClick('roleta')}
              className="flex items-center gap-2.5 text-left focus:outline-none"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/20">
                <Calculator className="h-5 w-5 text-white" />
              </div>
              <div className="leading-tight">
                <span className="block text-sm font-bold tracking-tight text-white">
                  Roleta de Gestores
                </span>
                <span className="block text-[11px] font-medium text-sky-200/90">
                  Calculadora Curva ABCD
                </span>
              </div>
            </button>

            <nav className="hidden items-center gap-1 md:flex" aria-label="Navegação principal">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active
                        ? 'bg-white text-brand-navy shadow-sm'
                        : 'text-sky-100 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="hidden items-center gap-3 md:flex">
            {user && (
              <div className="flex items-center gap-2.5 rounded-lg bg-white/10 px-3 py-1.5 ring-1 ring-white/15">
                <div className="text-right leading-tight">
                  <span className="block text-xs font-semibold text-white">{user.name}</span>
                  <span className="block max-w-[200px] truncate text-[11px] text-sky-200">
                    {user.email}
                  </span>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    isAdmin
                      ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/40'
                      : 'bg-sky-400/20 text-sky-100 ring-1 ring-sky-300/40'
                  }`}
                >
                  {isAdmin && <ShieldCheck className="h-3 w-3" />}
                  {isAdmin ? 'Admin' : 'Operador'}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setPasswordModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-2.5 py-2 text-xs font-medium text-sky-100 transition hover:bg-white/10 hover:text-white"
              title="Alterar senha"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Alterar Senha
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-2.5 py-2 text-xs font-medium text-sky-100 transition hover:bg-rose-500/80 hover:border-rose-400 hover:text-white"
              title="Sair do sistema"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-lg p-2 text-sky-100 hover:bg-white/10 md:hidden"
            aria-label="Abrir menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-white/15 bg-brand-deep px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-1" aria-label="Navegação mobile">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                      active ? 'bg-white text-brand-navy' : 'text-sky-100 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>

            {user && (
              <div className="mt-3 border-t border-white/15 pt-3">
                <div className="mb-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-white">{user.name}</div>
                    <div className="text-sky-200">{user.email}</div>
                  </div>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                    {isAdmin ? 'Admin' : 'Operador'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setPasswordModalOpen(true);
                    }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/20 py-2 text-xs font-medium text-white hover:bg-white/10"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Alterar Senha
                  </button>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-rose-600 py-2 text-xs font-medium text-white hover:bg-rose-700"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sair
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-3 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <span>Calculadora Curva ABCD &amp; Roleta de Gestores</span>
          <span>Distribuição uniforme e auditoria integrada</span>
        </div>
      </footer>

      <ChangePasswordModal open={passwordModalOpen} onClose={() => setPasswordModalOpen(false)} />
    </div>
  );
}
