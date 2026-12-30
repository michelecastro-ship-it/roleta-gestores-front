import { Pencil, Plus, RefreshCw, ShieldCheck, User } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { UserPublic, UserRole } from '../types';
import { formatDateTime } from '../utils/format';

interface UserFormState {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  ativo: boolean;
}

const DEFAULT_FORM: UserFormState = {
  name: '',
  email: '',
  password: '',
  role: 'operador',
  ativo: true,
};

export function UsuariosPage() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();
  const [users, setUsers] = useState<UserPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserPublic | null>(null);
  const [form, setForm] = useState<UserFormState>(DEFAULT_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listUsers();
      setUsers(res.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao carregar usuários.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const openCreateModal = () => {
    setEditingUser(null);
    setForm(DEFAULT_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (target: UserPublic) => {
    setEditingUser(target);
    setForm({
      name: target.name,
      email: target.email,
      password: '',
      role: target.role,
      ativo: target.ativo,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (!editingUser && form.password.length < 6) {
      setFormError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (editingUser && form.password && form.password.length < 6) {
      setFormError('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }

    setSaving(true);
    try {
      if (editingUser) {
        const payload: {
          name: string;
          email: string;
          role: UserRole;
          ativo: boolean;
          password?: string;
        } = {
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          role: form.role,
          ativo: form.ativo,
        };
        if (form.password) {
          payload.password = form.password;
        }
        await api.updateUser(editingUser.id, payload);
        showToast(`Usuário ${payload.name} atualizado com sucesso.`, 'success');
      } else {
        await api.createUser({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          password: form.password,
          role: form.role,
          ativo: form.ativo,
        });
        showToast(`Usuário ${form.name.trim()} criado com sucesso.`, 'success');
      }
      setModalOpen(false);
      await loadUsers();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Erro ao salvar usuário.');
    } finally {
      setSaving(false);
    }
  };

  const isEditingSelf = Boolean(editingUser && currentUser && editingUser.id === currentUser.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-brand-navy">Usuários do Sistema</h1>
          <p className="mt-1 text-sm text-slate-600">
            Controle quem pode operar a roleta e quem possui permissão administrativa.
          </p>
        </div>

        <button type="button" onClick={openCreateModal} className="btn-primary self-start sm:self-auto">
          <Plus className="h-4 w-4" />
          Novo Usuário
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <section className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-3">Nome</th>
                <th className="px-4 py-3">E-mail</th>
                <th className="px-4 py-3">Perfil</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Atualizado em</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">
                    <RefreshCw className="mr-2 inline h-4 w-4 animate-spin text-brand-royal" />
                    Carregando usuários...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">
                    Nenhum usuário encontrado.
                  </td>
                </tr>
              ) : (
                users.map((item) => {
                  const isSelf = currentUser?.id === item.id;
                  return (
                    <tr key={item.id} className="transition hover:bg-slate-50/80">
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-brand-navy">
                        {item.name}{' '}
                        {isSelf && (
                          <span className="ml-1 rounded bg-brand-ice px-1.5 py-0.5 text-[10px] font-semibold text-brand-royal">
                            Você
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">{item.email}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            item.role === 'admin'
                              ? 'border-amber-200 bg-amber-50 text-amber-800'
                              : 'border-sky-200 bg-sky-50 text-sky-800'
                          }`}
                        >
                          {item.role === 'admin' ? (
                            <ShieldCheck className="h-3.5 w-3.5" />
                          ) : (
                            <User className="h-3.5 w-3.5" />
                          )}
                          {item.role === 'admin' ? 'Admin' : 'Operador'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            item.ativo
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-slate-100 text-slate-500'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              item.ativo ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                          {item.ativo ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-500 tabular-nums">
                        {formatDateTime(item.updated_at)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-brand-ice hover:text-brand-navy"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Editar
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={modalOpen}
        title={editingUser ? `Editar Usuário: ${editingUser.name}` : 'Novo Usuário'}
        subtitle={
          editingUser
            ? 'Deixe a senha em branco para manter a senha atual.'
            : 'Cadastre um novo operador ou administrador.'
        }
        onClose={() => !saving && setModalOpen(false)}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="u-name" className="mb-1 block text-sm font-medium text-slate-700">
              Nome <span className="text-rose-500">*</span>
            </label>
            <input
              id="u-name"
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="u-email" className="mb-1 block text-sm font-medium text-slate-700">
              E-mail <span className="text-rose-500">*</span>
            </label>
            <input
              id="u-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="u-password" className="mb-1 block text-sm font-medium text-slate-700">
              {editingUser ? 'Nova senha (opcional)' : 'Senha inicial'}{' '}
              {!editingUser && <span className="text-rose-500">*</span>}
            </label>
            <input
              id="u-password"
              type="password"
              required={!editingUser}
              minLength={editingUser ? undefined : 6}
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              placeholder={editingUser ? 'Manter senha atual' : 'Mínimo de 6 caracteres'}
              className="input-field"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="u-role" className="mb-1 block text-sm font-medium text-slate-700">
                Perfil
              </label>
              <select
                id="u-role"
                disabled={isEditingSelf}
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as UserRole }))}
                className="input-field"
              >
                <option value="operador">Operador</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            <div>
              <label htmlFor="u-ativo" className="mb-1 block text-sm font-medium text-slate-700">
                Status
              </label>
              <select
                id="u-ativo"
                disabled={isEditingSelf}
                value={form.ativo ? 'true' : 'false'}
                onChange={(e) => setForm((f) => ({ ...f, ativo: e.target.value === 'true' }))}
                className="input-field"
              >
                <option value="true">Ativo</option>
                <option value="false">Inativo</option>
              </select>
            </div>
          </div>

          {isEditingSelf && (
            <p className="text-xs text-slate-500">
              Por segurança, você não pode desativar ou remover o perfil Admin da sua própria conta.
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={saving}
              className="btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Salvando...' : editingUser ? 'Salvar alterações' : 'Criar usuário'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
