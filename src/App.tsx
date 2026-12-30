import { RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AppShell, type AppTab } from './components/AppShell';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ConfiguracoesPage } from './pages/ConfiguracoesPage';
import { GestoresPage } from './pages/GestoresPage';
import { HistoricoPage } from './pages/HistoricoPage';
import { LoginPage } from './pages/LoginPage';
import { RoletaPage } from './pages/RoletaPage';
import { UsuariosPage } from './pages/UsuariosPage';

function AuthenticatedWorkspace() {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<AppTab>('roleta');

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    if (!isAdmin && (activeTab === 'configuracoes' || activeTab === 'usuarios')) {
      setActiveTab('roleta');
    }
  }, [isAdmin, activeTab]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        <RefreshCw className="mr-2 h-5 w-5 animate-spin text-brand-royal" />
        Verificando sessão...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <AppShell activeTab={activeTab} onTabChange={setActiveTab}>
      {activeTab === 'roleta' && <RoletaPage />}
      {activeTab === 'historico' && <HistoricoPage />}
      {activeTab === 'gestores' && <GestoresPage />}
      {activeTab === 'configuracoes' && isAdmin && <ConfiguracoesPage />}
      {activeTab === 'usuarios' && isAdmin && <UsuariosPage />}
    </AppShell>
  );
}

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AuthenticatedWorkspace />
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
