import {
  Check,
  Info,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api/client';
import { CurvaBadge } from '../components/Badge';
import { ConfirmModal } from '../components/ConfirmModal';
import { useToast } from '../context/ToastContext';
import type {
  ConfigListaGrupo,
  ConfigListaItem,
  CurvaOperador,
  GroupedConfigListas,
  TipoImovelConfig,
} from '../types';
import { parseLocaleNumber } from '../utils/format';

interface ListaGroupMeta {
  grupo: ConfigListaGrupo;
  title: string;
  placeholder: string;
}

const LISTA_GROUPS: readonly ListaGroupMeta[] = [
  {
    grupo: 'perfis_clientes',
    title: 'Perfis de clientes',
    placeholder: 'Ex.: Corporativo',
  },
  {
    grupo: 'tipos_imoveis',
    title: 'Tipos de imóveis',
    placeholder: 'Ex.: Galpão',
  },
  {
    grupo: 'regioes',
    title: 'Regiões',
    placeholder: 'Ex.: Serra Gaúcha/ RS',
  },
];

interface RuleDraft {
  key: string;
  operador: CurvaOperador;
  valor_limite: string;
  curva: string;
  perfil_cliente: string;
}

interface TipoDraft {
  custo_operacao: string;
  regras: RuleDraft[];
}

function buildTipoDraft(config: TipoImovelConfig): TipoDraft {
  return {
    custo_operacao: String(config.custo_operacao),
    regras: config.regras_curva.map((rule) => ({
      key: `rule-${rule.id}`,
      operador: rule.operador,
      valor_limite: String(rule.valor_limite),
      curva: rule.curva,
      perfil_cliente: rule.perfil_cliente,
    })),
  };
}

export function ConfiguracoesPage() {
  const { showToast } = useToast();
  const [listas, setListas] = useState<GroupedConfigListas | null>(null);
  const [tipos, setTipos] = useState<TipoImovelConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add new item input per group
  const [newValues, setNewValues] = useState<Record<ConfigListaGrupo, string>>({
    perfis_clientes: '',
    tipos_imoveis: '',
    regioes: '',
  });
  const [addingGroup, setAddingGroup] = useState<ConfigListaGrupo | null>(null);

  // Inline rename
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [editingItemValue, setEditingItemValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ConfigListaItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Curve drafts per tipoImovelId
  const [drafts, setDrafts] = useState<Record<number, TipoDraft>>({});
  const [savingTipoId, setSavingTipoId] = useState<number | null>(null);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getConfig();
      setListas(data.listas);
      setTipos(data.tiposImoveisConfig);
      const nextDrafts: Record<number, TipoDraft> = {};
      for (const tipo of data.tiposImoveisConfig) {
        nextDrafts[tipo.id] = buildTipoDraft(tipo);
      }
      setDrafts(nextDrafts);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao carregar configurações.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const handleAddLista = async (grupo: ConfigListaGrupo) => {
    const valor = newValues[grupo].trim();
    if (!valor) return;
    setAddingGroup(grupo);
    try {
      await api.createConfigLista({ grupo, valor, ativo: true });
      setNewValues((prev) => ({ ...prev, [grupo]: '' }));
      showToast(`"${valor}" adicionado com sucesso.`, 'success');
      await loadConfig();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Falha ao adicionar item.', 'error');
    } finally {
      setAddingGroup(null);
    }
  };

  const handleToggleAtivo = async (item: ConfigListaItem) => {
    try {
      await api.updateConfigLista(item.id, { ativo: !item.ativo });
      showToast(
        `"${item.valor}" ${item.ativo ? 'desativado' : 'reativado'}.`,
        'info',
      );
      await loadConfig();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Falha ao atualizar item.', 'error');
    }
  };

  const handleRenameSubmit = async (item: ConfigListaItem) => {
    const valor = editingItemValue.trim();
    if (!valor || valor === item.valor) {
      setEditingItemId(null);
      return;
    }
    try {
      await api.updateConfigLista(item.id, { valor });
      setEditingItemId(null);
      showToast(`Item renomeado para "${valor}".`, 'success');
      await loadConfig();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Falha ao renomear item.', 'error');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteConfigLista(deleteTarget.id);
      showToast(`"${deleteTarget.valor}" removido.`, 'success');
      setDeleteTarget(null);
      await loadConfig();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Falha ao remover item.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const updateDraftCost = (tipoId: number, value: string) => {
    setDrafts((prev) => {
      const current = prev[tipoId];
      if (!current) return prev;
      return { ...prev, [tipoId]: { ...current, custo_operacao: value } };
    });
  };

  const updateDraftRule = (
    tipoId: number,
    index: number,
    patch: Partial<Omit<RuleDraft, 'key'>>,
  ) => {
    setDrafts((prev) => {
      const current = prev[tipoId];
      if (!current) return prev;
      const nextRules = current.regras.map((rule, idx) =>
        idx === index ? { ...rule, ...patch } : rule,
      );
      return { ...prev, [tipoId]: { ...current, regras: nextRules } };
    });
  };

  const addDraftRule = (tipoId: number) => {
    setDrafts((prev) => {
      const current = prev[tipoId];
      if (!current) return prev;
      return {
        ...prev,
        [tipoId]: {
          ...current,
          regras: [
            ...current.regras,
            {
              key: `new-${Date.now()}-${Math.random()}`,
              operador: '<',
              valor_limite: '0',
              curva: 'C',
              perfil_cliente: listas?.perfis_clientes[0]?.valor ?? 'Essencial',
            },
          ],
        },
      };
    });
  };

  const removeDraftRule = (tipoId: number, index: number) => {
    setDrafts((prev) => {
      const current = prev[tipoId];
      if (!current) return prev;
      return {
        ...prev,
        [tipoId]: {
          ...current,
          regras: current.regras.filter((_, idx) => idx !== index),
        },
      };
    });
  };

  const handleSaveCurva = async (tipo: TipoImovelConfig) => {
    const draft = drafts[tipo.id];
    if (!draft) return;

    const custo = parseLocaleNumber(draft.custo_operacao);
    if (custo === null || custo < 0) {
      showToast('Informe um custo de operação válido (>= 0).', 'error');
      return;
    }

    const parsedRules = [];
    for (const rule of draft.regras) {
      const limite = parseLocaleNumber(rule.valor_limite);
      if (limite === null) {
        showToast('Todos os valores limite das regras precisam ser numéricos.', 'error');
        return;
      }
      if (!rule.curva.trim() || !rule.perfil_cliente.trim()) {
        showToast('Preencha curva e perfil de cliente em todas as regras.', 'error');
        return;
      }
      parsedRules.push({
        operador: rule.operador,
        valor_limite: limite,
        curva: rule.curva.trim(),
        perfil_cliente: rule.perfil_cliente.trim(),
      });
    }

    setSavingTipoId(tipo.id);
    try {
      const res = await api.updateCurvaConfig(tipo.id, {
        custo_operacao: custo,
        ativo: tipo.ativo,
        regras: parsedRules,
      });
      setTipos((prev) =>
        prev.map((item) => (item.id === tipo.id ? res.tipoImovelConfig : item)),
      );
      setDrafts((prev) => ({ ...prev, [tipo.id]: buildTipoDraft(res.tipoImovelConfig) }));
      showToast(`Curva e custo de "${tipo.nome}" atualizados com sucesso.`, 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Falha ao salvar curva.', 'error');
    } finally {
      setSavingTipoId(null);
    }
  };

  if (loading) {
    return (
      <div className="card flex items-center justify-center py-20 text-sm text-slate-500">
        <RefreshCw className="mr-2 h-4 w-4 animate-spin text-brand-royal" />
        Carregando configurações...
      </div>
    );
  }

  if (error || !listas) {
    return (
      <div className="card border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        <p className="font-semibold">Erro ao carregar configurações</p>
        <p className="mt-1">{error}</p>
        <button type="button" onClick={() => void loadConfig()} className="btn-secondary mt-4">
          Tentar novamente
        </button>
      </div>
    );
  }

  const perfisOptions = listas.perfis_clientes.map((p) => p.valor);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-brand-navy">Configurações</h1>
        <p className="mt-1 text-sm text-slate-600">
          Gerencie listas gerais, custos operacionais e regras de classificação da Curva ABCD.
        </p>
      </div>

      {/* Section 1: Configurações Gerais */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-brand-navy">Configurações Gerais</h2>
            <p className="text-xs text-slate-500">
              Novos tipos de imóveis adicionados aqui recebem automaticamente regras de curva padrão.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {LISTA_GROUPS.map(({ grupo, title, placeholder }) => {
            const items = listas[grupo];
            return (
              <div key={grupo} className="card flex flex-col p-5">
                <h3 className="text-sm font-bold text-brand-navy">{title}</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {items.filter((i) => i.ativo).length} ativos de {items.length}
                </p>

                <div className="mt-4 flex gap-2">
                  <input
                    type="text"
                    value={newValues[grupo]}
                    onChange={(e) => setNewValues((prev) => ({ ...prev, [grupo]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleAddLista(grupo);
                      }
                    }}
                    placeholder={placeholder}
                    className="input-field py-2 text-xs"
                  />
                  <button
                    type="button"
                    disabled={addingGroup === grupo || !newValues[grupo].trim()}
                    onClick={() => void handleAddLista(grupo)}
                    className="btn-primary shrink-0 px-3 py-2 text-xs"
                    aria-label={`Adicionar em ${title}`}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <ul className="mt-4 flex-1 divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {items.length === 0 ? (
                    <li className="px-3 py-4 text-center text-xs text-slate-400">
                      Nenhum item cadastrado.
                    </li>
                  ) : (
                    items.map((item) => {
                      const isEditing = editingItemId === item.id;
                      return (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          {isEditing ? (
                            <div className="flex flex-1 items-center gap-1.5">
                              <input
                                type="text"
                                autoFocus
                                value={editingItemValue}
                                onChange={(e) => setEditingItemValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') void handleRenameSubmit(item);
                                  if (e.key === 'Escape') setEditingItemId(null);
                                }}
                                className="input-field py-1 px-2 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => void handleRenameSubmit(item)}
                                className="rounded p-1 text-emerald-700 hover:bg-emerald-50"
                                title="Salvar"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingItemId(null)}
                                className="rounded p-1 text-slate-500 hover:bg-slate-100"
                                title="Cancelar"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleToggleAtivo(item)}
                                className={`flex-1 truncate text-left font-medium transition ${
                                  item.ativo
                                    ? 'text-slate-800 hover:text-brand-navy'
                                    : 'text-slate-400 line-through'
                                }`}
                                title={
                                  item.ativo
                                    ? 'Clique para desativar'
                                    : 'Clique para reativar'
                                }
                              >
                                {item.valor}
                              </button>
                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleToggleAtivo(item)}
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    item.ativo
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-slate-100 text-slate-500'
                                  }`}
                                >
                                  {item.ativo ? 'Ativo' : 'Inativo'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingItemId(item.id);
                                    setEditingItemValue(item.valor);
                                  }}
                                  className="rounded p-1 text-slate-400 hover:bg-brand-ice hover:text-brand-navy"
                                  title="Editar nome"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(item)}
                                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                  title="Excluir"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </li>
                      );
                    })
                  )}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Reference Box for fixed statuses */}
        <div className="card border-sky-200 bg-sky-50/50 p-4">
          <div className="flex items-start gap-2.5 text-xs text-sky-950">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
            <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <p className="font-bold">Status da Fila (fixos do sistema)</p>
                <p className="mt-0.5 text-sky-900/80">
                  <strong>Aberta</strong> (gestor apto a receber sorteios) ·{' '}
                  <strong>Fechada</strong> (temporariamente pausado da roleta).
                </p>
              </div>
              <div>
                <p className="font-bold">Status gestor (fixos do sistema)</p>
                <p className="mt-0.5 text-sky-900/80">
                  <strong>Ativo</strong> (pode ter fila aberta ou fechada) ·{' '}
                  <strong>Inativo</strong> (força automaticamente o fechamento da fila).
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Curvas & Custo de Operação */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-brand-navy">
            Configurações de Curva &amp; Custo de Operação
          </h2>
          <p className="text-xs text-slate-500">
            Regras avaliadas sobre a Margem de Contribuição mensal (MC): primeiro as faixas{' '}
            <code>&lt;</code> em ordem crescente de limite e, se nenhuma for satisfeita, a faixa{' '}
            <code>&gt;=</code>.
          </p>
        </div>

        <div className="space-y-5">
          {tipos.map((tipo) => {
            const draft = drafts[tipo.id];
            if (!draft) return null;
            const saving = savingTipoId === tipo.id;
            return (
              <div key={tipo.id} className="card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-slate-50 px-6 py-4">
                  <div className="flex items-center gap-3">
                    <h3 className="text-base font-bold text-brand-navy">{tipo.nome}</h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        tipo.ativo
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {tipo.ativo ? 'Ativo' : 'Inativo'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor={`custo-${tipo.id}`}
                        className="text-xs font-semibold text-slate-600"
                      >
                        Custo da operação (R$):
                      </label>
                      <input
                        id={`custo-${tipo.id}`}
                        type="text"
                        inputMode="decimal"
                        value={draft.custo_operacao}
                        onChange={(e) => updateDraftCost(tipo.id, e.target.value)}
                        className="input-field w-32 py-1.5 text-sm tabular-nums"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveCurva(tipo)}
                      className="btn-primary py-2 text-xs"
                    >
                      <Save className="h-4 w-4" />
                      {saving ? 'Salvando...' : 'Salvar regras'}
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto p-5">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                    <thead className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="pb-2.5 pr-3">Operador</th>
                        <th className="pb-2.5 pr-3">Valor limite MC (R$)</th>
                        <th className="pb-2.5 pr-3">Curva</th>
                        <th className="pb-2.5 pr-3">Prévia</th>
                        <th className="pb-2.5 pr-3">Perfil do cliente</th>
                        <th className="pb-2.5 text-right">Remover</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {draft.regras.map((rule, index) => (
                        <tr key={rule.key}>
                          <td className="py-2.5 pr-3">
                            <select
                              value={rule.operador}
                              onChange={(e) =>
                                updateDraftRule(tipo.id, index, {
                                  operador: e.target.value as CurvaOperador,
                                })
                              }
                              className="input-field w-24 py-1.5 text-xs font-mono"
                            >
                              <option value=">=">&gt;=</option>
                              <option value="<">&lt;</option>
                            </select>
                          </td>
                          <td className="py-2.5 pr-3">
                            <input
                              type="text"
                              inputMode="decimal"
                              value={rule.valor_limite}
                              onChange={(e) =>
                                updateDraftRule(tipo.id, index, { valor_limite: e.target.value })
                              }
                              className="input-field w-36 py-1.5 text-xs tabular-nums"
                            />
                          </td>
                          <td className="py-2.5 pr-3">
                            <input
                              type="text"
                              value={rule.curva}
                              onChange={(e) =>
                                updateDraftRule(tipo.id, index, { curva: e.target.value })
                              }
                              className="input-field w-32 py-1.5 text-xs font-semibold"
                            />
                          </td>
                          <td className="py-2.5 pr-3">
                            <CurvaBadge curva={rule.curva} />
                          </td>
                          <td className="py-2.5 pr-3">
                            <select
                              value={rule.perfil_cliente}
                              onChange={(e) =>
                                updateDraftRule(tipo.id, index, {
                                  perfil_cliente: e.target.value,
                                })
                              }
                              className="input-field w-44 py-1.5 text-xs"
                            >
                              {!perfisOptions.includes(rule.perfil_cliente) && (
                                <option value={rule.perfil_cliente}>{rule.perfil_cliente}</option>
                              )}
                              {perfisOptions.map((perfil) => (
                                <option key={perfil} value={perfil}>
                                  {perfil}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              disabled={draft.regras.length <= 1}
                              onClick={() => removeDraftRule(tipo.id, index)}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-30"
                              title="Remover regra"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <button
                    type="button"
                    onClick={() => addDraftRule(tipo.id)}
                    className="btn-secondary mt-4 py-1.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Adicionar faixa de curva
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remover item de configuração"
        description={
          deleteTarget
            ? `Tem certeza de que deseja remover "${deleteTarget.valor}"?${
                deleteTarget.grupo === 'tipos_imoveis'
                  ? ' A configuração de curva associada será desativada.'
                  : ''
              }`
            : ''
        }
        confirmLabel="Remover"
        busy={deleting}
        onConfirm={() => void handleDeleteConfirm()}
        onClose={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}
