import { Calculator, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível conectar ao servidor. Tente novamente.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between bg-brand-navy px-12 py-12 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(43,92,166,0.45),_transparent_60%)]" />
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20">
            <Calculator className="h-6 w-6 text-white" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight">Roleta de Gestores</p>
            <p className="text-xs text-sky-200">Calculadora Curva ABCD</p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-5">
          <h1 className="text-3xl font-bold leading-tight tracking-tight">
            Enquadramento financeiro e distribuição uniforme de atendimentos.
          </h1>
          <p className="text-sm leading-relaxed text-sky-100/90">
            Substitui a planilha operacional com cálculo automático de Margem de Contribuição,
            classificação por Curva ABCD, elegibilidade de gestores em tempo real e auditoria
            completa no histórico.
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
            <div className="rounded-xl border border-white/15 bg-white/5 p-3.5">
              <p className="font-semibold text-white">Roleta Uniforme</p>
              <p className="mt-1 text-sky-200/90">Prioriza menor número de atendimentos e ordem na fila.</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/5 p-3.5">
              <p className="font-semibold text-white">Auditoria Segura</p>
              <p className="mt-1 text-sky-200/90">Registro transacional com motivo de descarte e exportação CSV.</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-sky-200/80">
          <ShieldCheck className="h-4 w-4" />
          Acesso autenticado via sessão segura
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-navy text-white">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-brand-navy">Roleta de Gestores</h1>
              <p className="text-xs text-slate-500">Calculadora Curva ABCD</p>
            </div>
          </div>

          <div className="card p-8 shadow-elevated">
            <h2 className="text-2xl font-bold tracking-tight text-brand-navy">Entrar no sistema</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Informe seu e-mail corporativo e senha para acessar a roleta.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800"
                >
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-slate-700">
                  E-mail
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu.nome@auxiliadorapredial.com.br"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Senha
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Digite sua senha"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-3 mt-2">
                {submitting ? 'Autenticando...' : 'Entrar'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
