import {
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import { StatusFilaBadge, StatusGestorBadge } from '../components/Badge';
import { ConfirmModal } from '../components/ConfirmModal';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type {
  Gestor,
  GestorPayload,
  GroupedConfigListas,
  StatusFila,
  StatusGestor,
} from '../types';
import { formatCurrency, parseLocaleNumber } from '../utils/format';

interface GestorFormState {
  nome: string;
  status_gestor: StatusGestor;
  status_fila: StatusFila;
  perfis_atendidos: string[];
  tipos_imoveis_atendidos: string[];
  regioes_atendidas: string[];
  valor_medio_aluguel: string;
  agencia: string;
  centro_custos: string;
}

const DEFAULT_FORM: GestorFormState = {
  nome: '',
  status_gestor: 'Ativo',
  status_fila: 'Aberta',
  perfis_atendidos: [],
  tipos_imoveis_atendidos: [],
  regioes_atendidas: [],
  valor_medio_aluguel: '0',
  agencia: 'CAP RESIDENCIAL',
  centro_custos: '4702',
};

function toggleArrayValue(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function GestoresPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [gestores, setGestores] = useState<Gestor[]>([]);
  const [listas, setListas] = useState<GroupedConfigListas | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusGestorFilter, setStatusGestorFilter] = useState<StatusGestor | ''>('');
  const [statusFilaFilter, setStatusFilaFilter] = useState<StatusFila | ''>('');
  const [perfilFilter, setPerfilFilter] = useState('');
  const [tipoFilter, setTipoFilter] = useState('');
  const [regiaoFilter, setRegiaoFilter] = useState('');

  // Inline busy id
  const [busyGestorId, setBusyGestorId] = useState<number | null>(null);

  // Create/Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGestor, setEditingGestor] = useState<Gestor | null>(null);
  const [form, setForm] = useState<GestorFormState>(DEFAULT_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Confirmations
  const [deleteTarget, setDeleteTarget] = useState<Gestor | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    void api
      .roletaBootstrap()
      .then((res) => setListas(res.listas))
      .catch(() => {
        // Non-blocking fallback
      });
  }, []);

  const loadGestores = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listGestores({
        search: search.trim() || undefined,
        status_gestor: statusGestorFilter || undefined,
        status_fila: statusFilaFilter || undefined,
        perfil: perfilFilter || undefined,
        tipo_imovel: tipoFilter || undefined,
        regiao: regiaoFilter || undefined,
      });
      setGestores(res.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao carregar gestores.');
    } finally {
      setLoading(false);
    }
  }, [search, statusGestorFilter, statusFilaFilter, perfilFilter, tipoFilter, regiaoFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadGestores();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [loadGestores]);

  const openCreateModal = () => {
    setEditingGestor(null);
    setForm(DEFAULT_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (gestor: Gestor) => {
    setEditingGestor(gestor);
    setForm({
      nome: gestor.nome,
      status_gestor: gestor.status_gestor,
      status_fila: gestor.status_fila,
      perfis_atendidos: [...gestor.perfis_atendidos],
      tipos_imoveis_atendidos: [...gestor.tipos_imoveis_atendidos],
      regioes_atendidas: [...gestor.regioes_atendidas],
      valor_medio_aluguel: String(gestor.valor_medio_aluguel),
      agencia: gestor.agencia,
      centro_custos: gestor.centro_custos,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveGestor = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const parsedValorMedio =
      form.valor_medio_aluguel.trim() === '' ? 0 : parseLocaleNumber(form.valor_medio_aluguel);
    if (parsedValorMedio === null || parsedValorMedio < 0) {
      setFormError('Informe um valor médio mínimo válido (>= 0).');
      return;
    }

    const payload: GestorPayload = {
      nome: form.nome.trim(),
      status_gestor: form.status_gestor,
      status_fila: form.status_gestor === 'Inativo' ? 'Fechada' : form.status_fila,
      perfis_atendidos: form.perfis_atendidos,
      tipos_imoveis_atendidos: form.tipos_imoveis_atendidos,
      regioes_atendidas: form.regioes_atendidas,
      valor_medio_aluguel: parsedValorMedio,
      agencia: form.agencia.trim(),
      centro_custos: form.centro_custos.trim(),
    };

    setSaving(true);
    try {
      if (editingGestor) {
        await api.updateGestor(editingGestor.id, payload);
        showToast(`Gestor ${payload.nome} atualizado com sucesso.`, 'success');
      } else {
        await api.createGestor(payload);
        showToast(`Gestor ${payload.nome} cadastrado com sucesso.`, 'success');
      }
      setModalOpen(false);
      await loadGestores();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Erro ao salvar gestor.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatusGestor = async (gestor: Gestor) => {
    const nextStatus: StatusGestor = gestor.status_gestor === 'Ativo' ? 'Inativo' : 'Ativo';
    setBusyGestorId(gestor.id);
    try {
      const res = await api.updateGestor(gestor.id, { status_gestor: nextStatus });
      setGestores((prev) => prev.map((item) => (item.id === gestor.id ? res.gestor : item)));
      showToast(
        nextStatus === 'Inativo'
          ? `${gestor.nome} marcado como Inativo — fila fechada automaticamente.`
          : `${gestor.nome} reativado (fila permanece Fechada até abertura manual).`,
        'info',
      );
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Falha ao atualizar status.', 'error');
    } finally {
      setBusyGestorId(null);
    }
  };

  const handleToggleStatusFila = async (gestor: Gestor) => {
    if (gestor.status_gestor === 'Inativo') return;
    const nextFila: StatusFila = gestor.status_fila === 'Aberta' ? 'Fechada' : 'Aberta';
    setBusyGestorId(gestor.id);
    try {
      const res = await api.updateGestor(gestor.id, { status_fila: nextFila });
      setGestores((prev) => prev.map((item) => (item.id === gestor.id ? res.gestor : item)));
      showToast(`Fila de ${gestor.nome} alterada para ${nextFila}.`, 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Falha ao alterar fila.', 'error');
    } finally {
      setBusyGestorId(null);
    }
  };

  const handleDeleteGestor = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteGestor(deleteTarget.id);
      showToast(`Gestor ${deleteTarget.nome} excluído.`, 'success');
      setDeleteTarget(null);
      await loadGestores();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Falha ao excluir gestor.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleResetCounters = async () => {
    setResetting(true);
    try {
      const res = await api.resetarContadoresGestores();
      showToast(`Contadores zerados para ${res.updatedCount} gestores.`, 'success');
      setResetConfirmOpen(false);
      await loadGestores();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Falha ao resetar contadores.', 'error');
    } finally {
      setResetting(false);
    }
  };

  const handleClearFilters = () => {
    setSearch('');
    setStatusGestorFilter('');
    setStatusFilaFilter('');
    setPerfilFilter('');
    setTipoFilter('');
    setRegiaoFilter('');
  };

  const activeCount = gestores.filter((g) => g.status_gestor === 'Ativo').length;
  const openQueueCount = gestores.filter(
    (g) => g.status_gestor === 'Ativo' && g.status_fila === 'Aberta',
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-brand-navy">Gestores de Contas</h1>
          <p className="mt-1 text-sm text-slate-600">
            Fila ordenada por menor número de atendimentos e posição de chegada.{' '}
            <span className="tabular-nums font-medium text-slate-700">
              {gestores.length} exibidos · {activeCount} ativos · {openQueueCount} com fila aberta
            </span>
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setResetConfirmOpen(true)}
              className="btn-secondary text-rose-700 border-rose-200 hover:bg-rose-50"
            >
              <RotateCcw className="h-4 w-4" />
              Resetar contadores
            </button>
            <button type="button" onClick={openCreateModal} className="btn-primary">
              <Plus className="h-4 w-4" />
              Novo Gestor
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <section className="card p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="sm:col-span-2">
            <label htmlFor="g-search" className="mb-1 block text-xs font-semibold text-slate-600">
              Buscar
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="g-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nome, agência ou centro de custos..."
                className="input-field py-2 pl-9"
              />
            </div>
          </div>

          <div>
            <label htmlFor="g-status" className="mb-1 block text-xs font-semibold text-slate-600">
              Status gestor
            </label>
            <select
              id="g-status"
              value={statusGestorFilter}
              onChange={(e) => setStatusGestorFilter(e.target.value as StatusGestor | '')}
              className="input-field py-2"
            >
              <option value="">Todos</option>
              <option value="Ativo">Ativo</option>
              <option value="Inativo">Inativo</option>
            </select>
          </div>

          <div>
            <label htmlFor="g-fila" className="mb-1 block text-xs font-semibold text-slate-600">
              Status fila
            </label>
            <select
              id="g-fila"
              value={statusFilaFilter}
              onChange={(e) => setStatusFilaFilter(e.target.value as StatusFila | '')}
              className="input-field py-2"
            >
              <option value="">Todas</option>
              <option value="Aberta">Aberta</option>
              <option value="Fechada">Fechada</option>
            </select>
          </div>

          <div>
            <label htmlFor="g-perfil" className="mb-1 block text-xs font-semibold text-slate-600">
              Perfil
            </label>
            <select
              id="g-perfil"
              value={perfilFilter}
              onChange={(e) => setPerfilFilter(e.target.value)}
              className="input-field py-2"
            >
              <option value="">Todos</option>
              {listas?.perfis_clientes.map((p) => (
                <option key={p.id} value={p.valor}>
                  {p.valor}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="g-tipo" className="mb-1 block text-xs font-semibold text-slate-600">
              Tipo imóvel
            </label>
            <select
              id="g-tipo"
              value={tipoFilter}
              onChange={(e) => setTipoFilter(e.target.value)}
              className="input-field py-2"
            >
              <option value="">Todos</option>
              {listas?.tipos_imoveis.map((t) => (
                <option key={t.id} value={t.valor}>
                  {t.valor}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-4">
            <label htmlFor="g-regiao" className="mb-1 block text-xs font-semibold text-slate-600">
              Região atendida
            </label>
            <select
              id="g-regiao"
              value={regiaoFilter}
              onChange={(e) => setRegiaoFilter(e.target.value)}
              className="input-field py-2"
            >
              <option value="">Todas</option>
              {listas?.regioes.map((r) => (
                <option key={r.id} value={r.valor}>
                  {r.valor}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end lg:col-span-2">
            <button type="button" onClick={handleClearFilters} className="btn-secondary w-full py-2">
              <RotateCcw className="h-4 w-4" />
              Limpar filtros
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* Table */}
      <section className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="whitespace-nowrap px-3.5 py-3 text-center">Fila</th>
                <th className="whitespace-nowrap px-3.5 py-3">Nome</th>
                <th className="whitespace-nowrap px-3.5 py-3">Status Gestor</th>
                <th className="whitespace-nowrap px-3.5 py-3">Status Fila</th>
                <th className="min-w-[140px] px-3.5 py-3">Perfis</th>
                <th className="min-w-[120px] px-3.5 py-3">Tipos</th>
                <th className="min-w-[180px] px-3.5 py-3">Regiões</th>
                <th className="whitespace-nowrap px-3.5 py-3 text-right">Valor Médio Mín.</th>
                <th className="whitespace-nowrap px-3.5 py-3 text-center">Res / Com / Total</th>
                <th className="whitespace-nowrap px-3.5 py-3">Agência / CC</th>
                {isAdmin && <th className="whitespace-nowrap px-3.5 py-3 text-right">Ações</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={isAdmin ? 11 : 10} className="px-4 py-12 text-center text-sm text-slate-500">
                    <RefreshCw className="mr-2 inline h-4 w-4 animate-spin text-brand-royal" />
                    Carregando gestores...
                  </td>
                </tr>
              ) : gestores.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 11 : 10} className="px-4 py-12 text-center text-sm text-slate-500">
                    Nenhum gestor encontrado.
                  </td>
                </tr>
              ) : (
                gestores.map((gestor, index) => {
                  const busy = busyGestorId === gestor.id;
                  return (
                    <tr key={gestor.id} className="transition hover:bg-slate-50/80">
                      <td className="whitespace-nowrap px-3.5 py-3 text-center font-semibold text-slate-500 tabular-nums">
                        #{index + 1}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 font-semibold text-brand-navy">
                        {gestor.nome}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3">
                        {isAdmin ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleStatusGestor(gestor)}
                            title={
                              gestor.status_gestor === 'Ativo'
                                ? 'Clique para inativar (fecha a fila automaticamente)'
                                : 'Clique para reativar'
                            }
                            className="rounded-full transition hover:opacity-80 disabled:opacity-50"
                          >
                            <StatusGestorBadge status={gestor.status_gestor} />
                          </button>
                        ) : (
                          <StatusGestorBadge status={gestor.status_gestor} />
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3">
                        {isAdmin ? (
                          <button
                            type="button"
                            disabled={busy || gestor.status_gestor === 'Inativo'}
                            onClick={() => void handleToggleStatusFila(gestor)}
                            title={
                              gestor.status_gestor === 'Inativo'
                                ? 'Gestor inativo não pode ter fila aberta'
                                : 'Clique para alternar fila Aberta/Fechada'
                            }
                            className="rounded-full transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <StatusFilaBadge status={gestor.status_fila} />
                          </button>
                        ) : (
                          <StatusFilaBadge status={gestor.status_fila} />
                        )}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex flex-wrap gap-1">
                          {gestor.perfis_atendidos.map((p) => (
                            <span
                              key={p}
                              className="rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] font-medium text-indigo-800"
                            >
                              {p}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex flex-wrap gap-1">
                          {gestor.tipos_imoveis_atendidos.map((t) => (
                            <span
                              key={t}
                              className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3.5 py-3 text-slate-600">
                        <div className="flex flex-wrap gap-1">
                          {gestor.regioes_atendidas.map((r) => (
                            <span
                              key={r}
                              className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[11px]"
                            >
                              {r}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-right tabular-nums text-slate-700">
                        {gestor.valor_medio_aluguel > 0 ? (
                          formatCurrency(gestor.valor_medio_aluguel)
                        ) : (
                          <span className="text-slate-400">Sem restrição</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-center tabular-nums">
                        <span className="text-slate-600">{gestor.atendimentos_residenciais}</span>
                        <span className="mx-1 text-slate-300">/</span>
                        <span className="text-slate-600">{gestor.atendimentos_comerciais}</span>
                        <span className="mx-1 text-slate-300">/</span>
                        <strong className="text-brand-navy">{gestor.total_atendimentos}</strong>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-slate-600">
                        <span>{gestor.agencia}</span>
                        <span className="block text-[11px] text-slate-400 tabular-nums">
                          CC: {gestor.centro_custos}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="whitespace-nowrap px-3.5 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(gestor)}
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-brand-ice hover:text-brand-navy"
                              title="Editar gestor"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(gestor)}
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-700"
                              title="Excluir gestor"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        title={editingGestor ? `Editar Gestor: ${editingGestor.nome}` : 'Novo Gestor'}
        subtitle="Defina os critérios de atendimento e status na roleta."
        onClose={() => !saving && setModalOpen(false)}
        size="lg"
      >
        <form onSubmit={handleSaveGestor} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="gm-nome" className="mb-1 block text-sm font-medium text-slate-700">
                Nome completo <span className="text-rose-500">*</span>
              </label>
              <input
                id="gm-nome"
                type="text"
                required
                value={form.nome}
                onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="gm-status" className="mb-1 block text-sm font-medium text-slate-700">
                Status do gestor
              </label>
              <select
                id="gm-status"
                value={form.status_gestor}
                onChange={(e) => {
                  const next = e.target.value as StatusGestor;
                  setForm((f) => ({
                    ...f,
                    status_gestor: next,
                    status_fila: next === 'Inativo' ? 'Fechada' : f.status_fila,
                  }));
                }}
                className="input-field"
              >
                <option value="Ativo">Ativo</option>
                <option value="Inativo">Inativo</option>
              </select>
              {form.status_gestor === 'Inativo' && (
                <p className="mt-1 text-xs text-amber-700">
                  Ao definir como Inativo, a fila será fechada automaticamente.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="gm-fila" className="mb-1 block text-sm font-medium text-slate-700">
                Status da fila
              </label>
              <select
                id="gm-fila"
                disabled={form.status_gestor === 'Inativo'}
                value={form.status_gestor === 'Inativo' ? 'Fechada' : form.status_fila}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status_fila: e.target.value as StatusFila }))
                }
                className="input-field"
              >
                <option value="Aberta">Aberta</option>
                <option value="Fechada">Fechada</option>
              </select>
            </div>

            <div>
              <label htmlFor="gm-agencia" className="mb-1 block text-sm font-medium text-slate-700">
                Agência
              </label>
              <input
                id="gm-agencia"
                type="text"
                required
                value={form.agencia}
                onChange={(e) => setForm((f) => ({ ...f, agencia: e.target.value }))}
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="gm-cc" className="mb-1 block text-sm font-medium text-slate-700">
                Centro de custos
              </label>
              <input
                id="gm-cc"
                type="text"
                required
                value={form.centro_custos}
                onChange={(e) => setForm((f) => ({ ...f, centro_custos: e.target.value }))}
                className="input-field tabular-nums"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="gm-valor-medio" className="mb-1 block text-sm font-medium text-slate-700">
                Valor médio mínimo do aluguel por imóvel (R$)
              </label>
              <input
                id="gm-valor-medio"
                type="text"
                inputMode="decimal"
                value={form.valor_medio_aluguel}
                onChange={(e) => setForm((f) => ({ ...f, valor_medio_aluguel: e.target.value }))}
                className="input-field tabular-nums"
                placeholder="0 para sem restrição"
              />
              <p className="mt-1 text-xs text-slate-500">Informe 0 para não aplicar valor mínimo.</p>
            </div>
          </div>

          {/* Multi-select checkbox groups */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div>
              <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Perfis atendidos
              </span>
              <div className="flex flex-wrap gap-2">
                {(listas?.perfis_clientes ?? []).map((item) => {
                  const checked = form.perfis_atendidos.includes(item.valor);
                  return (
                    <label
                      key={item.id}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                        checked
                          ? 'border-brand-royal bg-brand-ice text-brand-navy'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setForm((f) => ({
                            ...f,
                            perfis_atendidos: toggleArrayValue(f.perfis_atendidos, item.valor),
                          }))
                        }
                        className="rounded border-slate-300 text-brand-navy focus:ring-brand-royal"
                      />
                      {item.valor}
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Tipos de imóveis atendidos
              </span>
              <div className="flex flex-wrap gap-2">
                {(listas?.tipos_imoveis ?? []).map((item) => {
                  const checked = form.tipos_imoveis_atendidos.includes(item.valor);
                  return (
                    <label
                      key={item.id}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                        checked
                          ? 'border-brand-royal bg-brand-ice text-brand-navy'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setForm((f) => ({
                            ...f,
                            tipos_imoveis_atendidos: toggleArrayValue(
                              f.tipos_imoveis_atendidos,
                              item.valor,
                            ),
                          }))
                        }
                        className="rounded border-slate-300 text-brand-navy focus:ring-brand-royal"
                      />
                      {item.valor}
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Regiões atendidas
              </span>
              <div className="flex flex-wrap gap-2">
                {(listas?.regioes ?? []).map((item) => {
                  const checked = form.regioes_atendidas.includes(item.valor);
                  return (
                    <label
                      key={item.id}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                        checked
                          ? 'border-brand-royal bg-brand-ice text-brand-navy'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setForm((f) => ({
                            ...f,
                            regioes_atendidas: toggleArrayValue(f.regioes_atendidas, item.valor),
                          }))
                        }
                        className="rounded border-slate-300 text-brand-navy focus:ring-brand-royal"
                      />
                      {item.valor}
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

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
              {saving ? 'Salvando...' : editingGestor ? 'Salvar alterações' : 'Cadastrar gestor'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Excluir gestor"
        description={
          deleteTarget
            ? `Tem certeza de que deseja excluir "${deleteTarget.nome}"? Os registros antigos no histórico serão preservados.`
            : ''
        }
        confirmLabel="Excluir"
        busy={deleting}
        onConfirm={() => void handleDeleteGestor()}
        onClose={() => !deleting && setDeleteTarget(null)}
      />

      <ConfirmModal
        open={resetConfirmOpen}
        title="Resetar contadores de todos os gestores"
        description="Esta ação zerará os contadores residenciais, comerciais e totais de todos os gestores cadastrados. A ordem atual da fila e o histórico serão preservados. Deseja continuar?"
        confirmLabel="Zerar contadores"
        busy={resetting}
        onConfirm={() => void handleResetCounters()}
        onClose={() => !resetting && setResetConfirmOpen(false)}
      />
    </div>
  );
}
