import {
  ChevronLeft,
  ChevronRight,
  Download,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api/client';
import { CurvaBadge, PerfilBadge, StatusOperacaoBadge } from '../components/Badge';
import { useToast } from '../context/ToastContext';
import type {
  GroupedConfigListas,
  HistoricoFilters,
  HistoricoResponse,
  StatusOperacao,
} from '../types';
import { formatCurrency, formatDateTime, formatPercent } from '../utils/format';

const LEGACY_REGIOES = [
  'POA e demais regiões',
  'CANOAS/RS',
  'NOVO HAMBURGO/RS',
  'GRAMADO/RS',
  'CANELA/RS',
  'SC',
  'SP',
  'Não informado',
] as const;

const PAGE_LIMIT = 25;

export function HistoricoPage() {
  const { showToast } = useToast();
  const [listas, setListas] = useState<GroupedConfigListas | null>(null);
  const [data, setData] = useState<HistoricoResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusOperacao | ''>('');
  const [tipoImovel, setTipoImovel] = useState('');
  const [perfilCliente, setPerfilCliente] = useState('');
  const [regiao, setRegiao] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const buildFilters = useCallback(
    (targetPage: number): HistoricoFilters => ({
      search: search.trim() || undefined,
      status: status || undefined,
      tipo_imovel: tipoImovel || undefined,
      perfil_cliente: perfilCliente || undefined,
      regiao: regiao || undefined,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      page: targetPage,
      limit: PAGE_LIMIT,
    }),
    [search, status, tipoImovel, perfilCliente, regiao, dateFrom, dateTo],
  );

  useEffect(() => {
    void api
      .roletaBootstrap()
      .then((res) => setListas(res.listas))
      .catch(() => {
        // Non-blocking fallback for filter dropdowns
      });
  }, []);

  const loadHistorico = useCallback(
    async (targetPage: number) => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.listHistorico(buildFilters(targetPage));
        setData(res);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Erro ao carregar histórico.');
      } finally {
        setLoading(false);
      }
    },
    [buildFilters],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadHistorico(page);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [loadHistorico, page]);

  const resetPageAndSet = <T,>(setter: (value: T) => void) => (value: T) => {
    setPage(1);
    setter(value);
  };

  const handleClearFilters = () => {
    setSearch('');
    setStatus('');
    setTipoImovel('');
    setPerfilCliente('');
    setRegiao('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      await api.downloadHistoricoCsv(buildFilters(1));
      showToast('Exportação CSV iniciada com sucesso.', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Erro ao exportar CSV.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const summary = data?.summary ?? { total: 0, utilizados: 0, naoUtilizados: 0 };
  const taxaAproveitamento = summary.total > 0 ? (summary.utilizados / summary.total) * 100 : 0;
  const pagination = data?.pagination ?? { page: 1, limit: PAGE_LIMIT, total: 0, totalPages: 1 };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-brand-navy">Histórico da Roleta</h1>
          <p className="mt-1 text-sm text-slate-600">
            Auditoria completa dos sorteios utilizados, descartados e registros legados importados.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleExportCsv()}
          disabled={exporting}
          className="btn-primary self-start sm:self-auto"
        >
          <Download className="h-4 w-4" />
          {exporting ? 'Exportando...' : 'Exportar CSV'}
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total</p>
          <p className="mt-1 text-2xl font-bold text-brand-navy tabular-nums">
            {summary.total.toLocaleString('pt-BR')}
          </p>
        </div>
        <div className="card border-emerald-200/70 bg-emerald-50/40 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Utilizados</p>
          <p className="mt-1 text-2xl font-bold text-emerald-800 tabular-nums">
            {summary.utilizados.toLocaleString('pt-BR')}
          </p>
        </div>
        <div className="card border-amber-200/70 bg-amber-50/40 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
            Não Utilizados
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-800 tabular-nums">
            {summary.naoUtilizados.toLocaleString('pt-BR')}
          </p>
        </div>
        <div className="card border-brand-royal/20 bg-brand-ice/50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-royal">
            Taxa de Aproveitamento
          </p>
          <p className="mt-1 text-2xl font-bold text-brand-navy tabular-nums">
            {formatPercent(taxaAproveitamento, 1)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <section className="card p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <label htmlFor="hist-search" className="mb-1 block text-xs font-semibold text-slate-600">
              Buscar
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="hist-search"
                type="text"
                value={search}
                onChange={(e) => resetPageAndSet(setSearch)(e.target.value)}
                placeholder="Gestor, responsável, motivo, curva..."
                className="input-field py-2 pl-9"
              />
            </div>
          </div>

          <div>
            <label htmlFor="hist-status" className="mb-1 block text-xs font-semibold text-slate-600">
              Status
            </label>
            <select
              id="hist-status"
              value={status}
              onChange={(e) => resetPageAndSet(setStatus)(e.target.value as StatusOperacao | '')}
              className="input-field py-2"
            >
              <option value="">Todos</option>
              <option value="Utilizado">Utilizado</option>
              <option value="Não utilizado">Não utilizado</option>
            </select>
          </div>

          <div>
            <label htmlFor="hist-tipo" className="mb-1 block text-xs font-semibold text-slate-600">
              Tipo de imóvel
            </label>
            <select
              id="hist-tipo"
              value={tipoImovel}
              onChange={(e) => resetPageAndSet(setTipoImovel)(e.target.value)}
              className="input-field py-2"
            >
              <option value="">Todos</option>
              {listas?.tipos_imoveis.map((item) => (
                <option key={item.id} value={item.valor}>
                  {item.valor}
                </option>
              ))}
              <option value="Não informado">Não informado</option>
            </select>
          </div>

          <div>
            <label htmlFor="hist-perfil" className="mb-1 block text-xs font-semibold text-slate-600">
              Perfil do cliente
            </label>
            <select
              id="hist-perfil"
              value={perfilCliente}
              onChange={(e) => resetPageAndSet(setPerfilCliente)(e.target.value)}
              className="input-field py-2"
            >
              <option value="">Todos</option>
              {listas?.perfis_clientes.map((item) => (
                <option key={item.id} value={item.valor}>
                  {item.valor}
                </option>
              ))}
              <option value="Não informado">Não informado</option>
            </select>
          </div>

          <div>
            <label htmlFor="hist-regiao" className="mb-1 block text-xs font-semibold text-slate-600">
              Região
            </label>
            <select
              id="hist-regiao"
              value={regiao}
              onChange={(e) => resetPageAndSet(setRegiao)(e.target.value)}
              className="input-field py-2"
            >
              <option value="">Todas</option>
              {listas && listas.regioes.length > 0 && (
                <optgroup label="Atuais">
                  {listas.regioes.map((item) => (
                    <option key={item.id} value={item.valor}>
                      {item.valor}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Registros legados">
                {LEGACY_REGIOES.map((val) => (
                  <option key={val} value={val}>
                    {val}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div>
            <label htmlFor="hist-from" className="mb-1 block text-xs font-semibold text-slate-600">
              Data inicial
            </label>
            <input
              id="hist-from"
              type="date"
              value={dateFrom}
              onChange={(e) => resetPageAndSet(setDateFrom)(e.target.value)}
              className="input-field py-2"
            />
          </div>

          <div>
            <label htmlFor="hist-to" className="mb-1 block text-xs font-semibold text-slate-600">
              Data final
            </label>
            <div className="flex gap-2">
              <input
                id="hist-to"
                type="date"
                value={dateTo}
                onChange={(e) => resetPageAndSet(setDateTo)(e.target.value)}
                className="input-field py-2"
              />
              <button
                type="button"
                onClick={handleClearFilters}
                className="btn-secondary shrink-0 px-3 py-2"
                title="Limpar filtros"
              >
                <RotateCcw className="h-4 w-4" />
                <span className="hidden xl:inline">Limpar</span>
              </button>
            </div>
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
                <th className="whitespace-nowrap px-3.5 py-3">Data/Hora</th>
                <th className="whitespace-nowrap px-3.5 py-3">Tipo de Imóvel</th>
                <th className="whitespace-nowrap px-3.5 py-3">Curva</th>
                <th className="whitespace-nowrap px-3.5 py-3">Perfil do Cliente</th>
                <th className="whitespace-nowrap px-3.5 py-3">Região</th>
                <th className="whitespace-nowrap px-3.5 py-3 text-right">MC (Mensal)</th>
                <th className="whitespace-nowrap px-3.5 py-3">Gestor Sorteado</th>
                <th className="whitespace-nowrap px-3.5 py-3">Agência / CC</th>
                <th className="whitespace-nowrap px-3.5 py-3">Status</th>
                <th className="min-w-[160px] px-3.5 py-3">Motivo</th>
                <th className="whitespace-nowrap px-3.5 py-3">Responsável</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={11} className="px-4 py-12 text-center text-sm text-slate-500">
                    <RefreshCw className="mr-2 inline h-4 w-4 animate-spin text-brand-royal" />
                    Carregando registros...
                  </td>
                </tr>
              ) : !data || data.items.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-12 text-center text-sm text-slate-500">
                    Nenhum registro encontrado para os filtros aplicados.
                  </td>
                </tr>
              ) : (
                data.items.map((item) => (
                  <tr key={item.id} className="transition hover:bg-slate-50/80">
                    <td className="whitespace-nowrap px-3.5 py-3 text-slate-700 tabular-nums">
                      {formatDateTime(item.created_at)}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 font-medium text-slate-800">
                      {item.tipo_imovel}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3">
                      <CurvaBadge curva={item.curva} />
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3">
                      <PerfilBadge perfil={item.perfil_cliente} />
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 text-slate-600">{item.regiao}</td>
                    <td
                      className={`whitespace-nowrap px-3.5 py-3 text-right font-semibold tabular-nums ${
                        item.mc_mensal !== null && item.mc_mensal < 0
                          ? 'text-rose-600'
                          : 'text-slate-800'
                      }`}
                    >
                      {formatCurrency(item.mc_mensal)}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 font-semibold text-brand-navy">
                      {item.gestor_nome}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 text-slate-600">
                      <span>{item.agencia ?? '—'}</span>
                      {item.centro_custos && (
                        <span className="block text-[11px] text-slate-400 tabular-nums">
                          CC: {item.centro_custos}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3">
                      <StatusOperacaoBadge status={item.status_operacao} />
                    </td>
                    <td className="max-w-[240px] px-3.5 py-3 text-slate-600">
                      {item.motivo ? (
                        <span className="line-clamp-2" title={item.motivo}>
                          {item.motivo}
                        </span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 text-slate-600">
                      {item.responsavel_email}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 sm:flex-row">
          <p className="tabular-nums">
            Exibindo{' '}
            <strong>
              {pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1}
            </strong>{' '}
            a{' '}
            <strong>{Math.min(pagination.page * pagination.limit, pagination.total)}</strong> de{' '}
            <strong>{pagination.total.toLocaleString('pt-BR')}</strong> registros
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={pagination.page <= 1 || loading}
              className="btn-secondary px-2.5 py-1.5 text-xs"
            >
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </button>
            <span className="px-2 font-medium text-slate-700 tabular-nums">
              Página {pagination.page} de {pagination.totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              disabled={pagination.page >= pagination.totalPages || loading}
              className="btn-secondary px-2.5 py-1.5 text-xs"
            >
              Próxima
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
