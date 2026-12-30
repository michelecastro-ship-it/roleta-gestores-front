import {
  AlertTriangle,
  Building2,
  Calculator,
  CheckCircle2,
  Clock,
  Info,
  RefreshCw,
  RotateCcw,
  Shuffle,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError } from '../api/client';
import { CurvaBadge, PerfilBadge } from '../components/Badge';
import { Modal } from '../components/Modal';
import { useToast } from '../context/ToastContext';
import type {
  CalculationResult,
  ConsultationPayload,
  RoletaBootstrapResponse,
  SortearResponse,
  TipoImovelConfig,
} from '../types';
import { formatCurrency, formatDateTime, parseLocaleNumber, round2 } from '../utils/format';

const QUICK_DISCARD_REASONS = [
  'Gestor em férias ou ausente',
  'Conflito de agenda para atendimento',
  'Cliente já possui atendimento em andamento com outro gestor',
  'Perfil específico solicitado pelo cliente',
  'Região fora da disponibilidade atual do gestor',
] as const;

function computeLocalPreview(
  payload: Omit<ConsultationPayload, 'regiao'> & { regiao: string },
  config: TipoImovelConfig,
): CalculationResult | null {
  if (config.regras_curva.length === 0) return null;
  const taxaBruta = round2(payload.valorMensalAluguel * (payload.taxaAdmPercent / 100));
  const taxaMinimaAplicada = payload.taxaMinima !== null && payload.taxaMinima > taxaBruta;
  const taxaAdmMensal = taxaMinimaAplicada && payload.taxaMinima !== null ? round2(payload.taxaMinima) : taxaBruta;
  const custoPorImovel = round2(config.custo_operacao);
  const custoOperacao = round2(payload.quantidadeImoveis * custoPorImovel);
  const mcMensal = round2(taxaAdmMensal - custoOperacao);
  const aluguelMedioPorImovel = round2(payload.valorMensalAluguel / payload.quantidadeImoveis);

  const ltRules = config.regras_curva
    .filter((r) => r.operador === '<')
    .sort((a, b) => a.valor_limite - b.valor_limite);
  let matched = ltRules.find((rule) => mcMensal < rule.valor_limite);
  if (!matched) {
    const gteRules = config.regras_curva
      .filter((r) => r.operador === '>=')
      .sort((a, b) => b.valor_limite - a.valor_limite);
    matched = gteRules.find((rule) => mcMensal >= rule.valor_limite);
  }
  if (!matched) return null;

  return {
    tipoImovel: config.nome,
    regiao: payload.regiao,
    quantidadeImoveis: payload.quantidadeImoveis,
    valorMensalAluguel: round2(payload.valorMensalAluguel),
    taxaAdmPercent: round2(payload.taxaAdmPercent),
    taxaMinima: payload.taxaMinima === null ? null : round2(payload.taxaMinima),
    taxaBruta,
    taxaAdmMensal,
    taxaMinimaAplicada,
    custoPorImovel,
    custoOperacao,
    mcMensal,
    aluguelMedioPorImovel,
    curva: matched.curva,
    perfilCliente: matched.perfil_cliente,
  };
}

export function RoletaPage() {
  const { showToast } = useToast();
  const [bootstrap, setBootstrap] = useState<RoletaBootstrapResponse | null>(null);
  const [loadingBootstrap, setLoadingBootstrap] = useState(true);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);

  // Inputs 1 to 6
  const [tipoImovel, setTipoImovel] = useState('');
  const [quantidadeImoveis, setQuantidadeImoveis] = useState('1');
  const [valorMensalAluguel, setValorMensalAluguel] = useState('');
  const [taxaAdmPercent, setTaxaAdmPercent] = useState('');
  const [taxaMinima, setTaxaMinima] = useState('');
  const [regiao, setRegiao] = useState('');

  // Reactive calculation state
  const [calcResult, setCalcResult] = useState<CalculationResult | null>(null);
  const [calcLoading, setCalcLoading] = useState(false);
  const [calcError, setCalcError] = useState<string | null>(null);
  const calcSeqRef = useRef(0);

  // Roulette draw & session discard state
  const [excludeGestorIds, setExcludeGestorIds] = useState<number[]>([]);
  const [drawnResult, setDrawnResult] = useState<SortearResponse | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [utilizing, setUtilizing] = useState(false);

  // Discard modal state
  const [discardModalOpen, setDiscardModalOpen] = useState(false);
  const [discardReason, setDiscardReason] = useState('');
  const [discardError, setDiscardError] = useState<string | null>(null);
  const [discarding, setDiscarding] = useState(false);

  const loadBootstrap = useCallback(async (preserveSelections = true) => {
    try {
      const data = await api.roletaBootstrap();
      setBootstrap(data);
      setBootstrapError(null);
      if (!preserveSelections) {
        setTipoImovel((prev) => prev || data.listas.tipos_imoveis[0]?.valor || '');
        setRegiao((prev) => prev || '');
      } else {
        setTipoImovel((prev) =>
          prev && data.listas.tipos_imoveis.some((t) => t.valor === prev)
            ? prev
            : data.listas.tipos_imoveis[0]?.valor || '',
        );
      }
    } catch (err) {
      setBootstrapError(
        err instanceof ApiError ? err.message : 'Erro ao carregar dados iniciais da roleta.',
      );
    } finally {
      setLoadingBootstrap(false);
    }
  }, []);

  useEffect(() => {
    void loadBootstrap(false);
  }, [loadBootstrap]);

  const parsedFields = useMemo(() => {
    const qtyNum = Number.parseInt(quantidadeImoveis, 10);
    const qtyValid =
      /^\d+$/.test(quantidadeImoveis.trim()) && Number.isInteger(qtyNum) && qtyNum >= 1;
    const valorNum = parseLocaleNumber(valorMensalAluguel);
    const valorValid = valorNum !== null && valorNum > 0;
    const taxaNum = parseLocaleNumber(taxaAdmPercent);
    const taxaValid = taxaNum !== null && taxaNum > 0 && taxaNum <= 100;

    const taxaMinTrimmed = taxaMinima.trim();
    const taxaMinNum = taxaMinTrimmed === '' ? null : parseLocaleNumber(taxaMinTrimmed);
    const taxaMinValid = taxaMinTrimmed === '' || (taxaMinNum !== null && taxaMinNum >= 0);

    const financialsValid =
      Boolean(tipoImovel) && qtyValid && valorValid && taxaValid && taxaMinValid;
    const allValid = financialsValid && Boolean(regiao);

    return {
      qtyNum,
      qtyValid,
      valorNum,
      valorValid,
      taxaNum,
      taxaValid,
      taxaMinNum,
      taxaMinValid,
      financialsValid,
      allValid,
      payload: allValid
        ? ({
            tipoImovel,
            quantidadeImoveis: qtyNum,
            valorMensalAluguel: valorNum as number,
            taxaAdmPercent: taxaNum as number,
            taxaMinima: taxaMinNum,
            regiao,
          } satisfies ConsultationPayload)
        : null,
    };
  }, [tipoImovel, quantidadeImoveis, valorMensalAluguel, taxaAdmPercent, taxaMinima, regiao]);

  // Clear drawn manager & session discards whenever any input changes
  const resetDrawnState = useCallback(() => {
    setDrawnResult(null);
    setExcludeGestorIds([]);
  }, []);

  const refreshCalculation = useCallback(
    async (payload: ConsultationPayload) => {
      const seq = ++calcSeqRef.current;
      setCalcLoading(true);
      setCalcError(null);
      try {
        const result = await api.calcular(payload);
        if (seq === calcSeqRef.current) {
          setCalcResult(result);
        }
      } catch (err) {
        if (seq === calcSeqRef.current) {
          setCalcResult(null);
          setCalcError(err instanceof ApiError ? err.message : 'Erro ao calcular.');
        }
      } finally {
        if (seq === calcSeqRef.current) {
          setCalcLoading(false);
        }
      }
    },
    [],
  );

  // Reactive calculation for inputs 1-5 (preview) and 1-6 (authoritative API with aptosCount)
  useEffect(() => {
    if (!bootstrap || !parsedFields.financialsValid) {
      calcSeqRef.current += 1;
      setCalcResult(null);
      setCalcError(null);
      setCalcLoading(false);
      return;
    }

    if (parsedFields.payload) {
      const timer = window.setTimeout(() => {
        void refreshCalculation(parsedFields.payload as ConsultationPayload);
      }, 180);
      return () => window.clearTimeout(timer);
    }

    // Inputs 1-5 are valid, waiting for Região -> show instant financial preview without aptosCount
    calcSeqRef.current += 1;
    setCalcLoading(false);
    setCalcError(null);
    const tipoConfig = bootstrap.tiposImoveisConfig.find(
      (cfg) => cfg.nome.trim().toLowerCase() === tipoImovel.trim().toLowerCase(),
    );
    if (tipoConfig) {
      const preview = computeLocalPreview(
        {
          tipoImovel,
          quantidadeImoveis: parsedFields.qtyNum,
          valorMensalAluguel: parsedFields.valorNum as number,
          taxaAdmPercent: parsedFields.taxaNum as number,
          taxaMinima: parsedFields.taxaMinNum,
          regiao: '',
        },
        tipoConfig,
      );
      setCalcResult(preview);
    } else {
      setCalcResult(null);
    }
  }, [bootstrap, parsedFields, tipoImovel, refreshCalculation]);

  const handleSortear = async () => {
    if (!parsedFields.payload) return;
    setDrawing(true);
    setCalcError(null);
    try {
      const result = await api.sortear({
        ...parsedFields.payload,
        excludeGestorIds,
      });
      setCalcResult(result);
      setDrawnResult(result);
      if (!result.gestor) {
        showToast('Nenhum gestor apto encontrado para os critérios desta consulta.', 'info');
      }
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Erro ao sortear gestor.';
      setCalcError(message);
      showToast(message, 'error');
    } finally {
      setDrawing(false);
    }
  };

  const handleUtilizar = async () => {
    if (!parsedFields.payload || !drawnResult?.gestor) return;
    setUtilizing(true);
    try {
      const res = await api.utilizar({
        ...parsedFields.payload,
        gestorId: drawnResult.gestor.id,
      });
      showToast(
        `Gestor ${res.gestor.nome} confirmado e registrado no histórico (${res.gestor.total_atendimentos} atendimentos).`,
        'success',
      );
      setDrawnResult(null);
      setExcludeGestorIds([]);
      await Promise.all([loadBootstrap(true), refreshCalculation(parsedFields.payload)]);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Falha ao confirmar gestor.', 'error');
    } finally {
      setUtilizing(false);
    }
  };

  const openDiscardModal = () => {
    setDiscardReason('');
    setDiscardError(null);
    setDiscardModalOpen(true);
  };

  const handleConfirmDiscard = async () => {
    if (!parsedFields.payload || !drawnResult?.gestor) return;
    const trimmed = discardReason.trim();
    if (!trimmed) {
      setDiscardError('Informe obrigatoriamente o motivo do descarte.');
      return;
    }

    setDiscarding(true);
    setDiscardError(null);
    try {
      const discardedId = drawnResult.gestor.id;
      const discardedName = drawnResult.gestor.nome;
      await api.descartar({
        ...parsedFields.payload,
        gestorId: discardedId,
        motivo: trimmed,
      });
      setExcludeGestorIds((prev) => (prev.includes(discardedId) ? prev : [...prev, discardedId]));
      setDrawnResult(null);
      setDiscardModalOpen(false);
      showToast(
        `Descarte de ${discardedName} registrado no histórico sem alterar a fila. Você já pode sortear novamente.`,
        'info',
      );
    } catch (err) {
      setDiscardError(err instanceof ApiError ? err.message : 'Falha ao registrar descarte.');
    } finally {
      setDiscarding(false);
    }
  };

  const handleClearForm = () => {
    setQuantidadeImoveis('1');
    setValorMensalAluguel('');
    setTaxaAdmPercent('');
    setTaxaMinima('');
    setRegiao('');
    setCalcResult(null);
    setCalcError(null);
    resetDrawnState();
  };

  if (loadingBootstrap) {
    return (
      <div className="card flex items-center justify-center py-20 text-sm text-slate-500">
        <RefreshCw className="mr-2 h-4 w-4 animate-spin text-brand-royal" />
        Carregando parâmetros da roleta...
      </div>
    );
  }

  if (bootstrapError || !bootstrap) {
    return (
      <div className="card border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        <p className="font-semibold">Erro ao carregar a roleta</p>
        <p className="mt-1">{bootstrapError ?? 'Dados indisponíveis.'}</p>
        <button type="button" onClick={() => void loadBootstrap(false)} className="btn-secondary mt-4">
          Tentar novamente
        </button>
      </div>
    );
  }

  const ultimo = bootstrap.ultimoGestorUtilizado;
  const activeTipoConfig = bootstrap.tiposImoveisConfig.find(
    (c) => c.nome.trim().toLowerCase() === tipoImovel.trim().toLowerCase(),
  );

  return (
    <div className="space-y-6">
      {/* Page Title & Last Used Manager Banner */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-brand-navy">
            Calculadora &amp; Roleta de Gestores
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Preencha os dados da proposta para enquadramento na Curva ABCD e sorteio uniforme.
          </p>
        </div>

        <div className="card flex items-center gap-3.5 border-brand-royal/20 bg-brand-ice/70 px-4 py-3 lg:max-w-md">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-navy text-white">
            <Clock className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-royal">
              Último Gestor Utilizado
            </p>
            {ultimo ? (
              <>
                <p className="truncate text-sm font-bold text-brand-navy">{ultimo.gestor_nome}</p>
                <p className="truncate text-xs text-slate-600">
                  {formatDateTime(ultimo.created_at)} · {ultimo.tipo_imovel} · {ultimo.perfil_cliente}
                </p>
              </>
            ) : (
              <p className="text-sm text-slate-600">Nenhum atendimento utilizado ainda.</p>
            )}
          </div>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Panel: Inputs 1 to 6 */}
        <section className="card p-6 lg:col-span-5">
          <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2">
              <Calculator className="h-5 w-5 text-brand-royal" />
              <h2 className="text-base font-bold text-brand-navy">Dados da Consulta</h2>
            </div>
            <button
              type="button"
              onClick={handleClearForm}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Limpar
            </button>
          </div>

          <div className="space-y-4">
            {/* 1. Tipo do imóvel */}
            <div>
              <label htmlFor="tipo-imovel" className="mb-1.5 block text-sm font-semibold text-slate-700">
                1. Tipo do imóvel <span className="text-rose-500">*</span>
              </label>
              <select
                id="tipo-imovel"
                value={tipoImovel}
                onChange={(e) => {
                  setTipoImovel(e.target.value);
                  resetDrawnState();
                }}
                className="input-field"
              >
                <option value="">Selecione...</option>
                {bootstrap.listas.tipos_imoveis.map((item) => (
                  <option key={item.id} value={item.valor}>
                    {item.valor}
                  </option>
                ))}
              </select>
              {activeTipoConfig && (
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  Custo operacional base: {formatCurrency(activeTipoConfig.custo_operacao)} por imóvel
                </p>
              )}
            </div>

            {/* 2. Quantidade de imóveis */}
            <div>
              <label htmlFor="qtd-imoveis" className="mb-1.5 block text-sm font-semibold text-slate-700">
                2. Quantidade de imóveis <span className="text-rose-500">*</span>
              </label>
              <input
                id="qtd-imoveis"
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={quantidadeImoveis}
                onChange={(e) => {
                  setQuantidadeImoveis(e.target.value);
                  resetDrawnState();
                }}
                className="input-field tabular-nums"
                placeholder="Ex.: 1"
              />
              {quantidadeImoveis !== '' && !parsedFields.qtyValid && (
                <p className="mt-1 text-xs text-rose-600">Informe um número inteiro maior ou igual a 1.</p>
              )}
            </div>

            {/* 3. Valor mensal do aluguel */}
            <div>
              <label htmlFor="valor-aluguel" className="mb-1.5 block text-sm font-semibold text-slate-700">
                3. Valor mensal do aluguel (R$) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-400">
                  R$
                </span>
                <input
                  id="valor-aluguel"
                  type="text"
                  inputMode="decimal"
                  value={valorMensalAluguel}
                  onChange={(e) => {
                    setValorMensalAluguel(e.target.value);
                    resetDrawnState();
                  }}
                  className="input-field pl-10 tabular-nums"
                  placeholder="Ex.: 4.500,00"
                />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Se o cliente tiver mais de um imóvel, deverá somar o valor de todos os aluguéis.
              </p>
              {valorMensalAluguel !== '' && !parsedFields.valorValid && (
                <p className="mt-1 text-xs text-rose-600">Informe um valor de aluguel maior que zero.</p>
              )}
            </div>

            {/* 4 & 5 side by side */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="taxa-adm" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  4. Taxa de Adm (%) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    id="taxa-adm"
                    type="text"
                    inputMode="decimal"
                    value={taxaAdmPercent}
                    onChange={(e) => {
                      setTaxaAdmPercent(e.target.value);
                      resetDrawnState();
                    }}
                    className="input-field pr-9 tabular-nums"
                    placeholder="Ex.: 10"
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-400">
                    %
                  </span>
                </div>
                {taxaAdmPercent !== '' && !parsedFields.taxaValid && (
                  <p className="mt-1 text-xs text-rose-600">Entre 0,01% e 100%.</p>
                )}
              </div>

              <div>
                <label htmlFor="taxa-minima" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  5. Taxa mínima (R$)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-400">
                    R$
                  </span>
                  <input
                    id="taxa-minima"
                    type="text"
                    inputMode="decimal"
                    value={taxaMinima}
                    onChange={(e) => {
                      setTaxaMinima(e.target.value);
                      resetDrawnState();
                    }}
                    className="input-field pl-10 tabular-nums"
                    placeholder="Opcional"
                  />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Se houver informe a taxa mínima do contrato.
                </p>
                {taxaMinima !== '' && !parsedFields.taxaMinValid && (
                  <p className="mt-1 text-xs text-rose-600">Valor não pode ser negativo.</p>
                )}
              </div>
            </div>

            {/* 6. Região */}
            <div>
              <label htmlFor="regiao" className="mb-1.5 block text-sm font-semibold text-slate-700">
                6. Região <span className="text-rose-500">*</span>
              </label>
              <select
                id="regiao"
                value={regiao}
                onChange={(e) => {
                  setRegiao(e.target.value);
                  resetDrawnState();
                }}
                className="input-field"
              >
                <option value="">Selecione a região...</option>
                {bootstrap.listas.regioes.map((item) => (
                  <option key={item.id} value={item.valor}>
                    {item.valor}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => void handleSortear()}
                disabled={!parsedFields.allValid || drawing}
                className="btn-primary w-full py-3 text-sm"
              >
                {drawing ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Sorteando gestor...
                  </>
                ) : (
                  <>
                    <Shuffle className="h-4 w-4" />
                    Escolher gestor de contas
                  </>
                )}
              </button>
              {excludeGestorIds.length > 0 && (
                <p className="mt-2 text-center text-xs text-amber-700">
                  {excludeGestorIds.length}{' '}
                  {excludeGestorIds.length === 1
                    ? 'gestor descartado nesta consulta'
                    : 'gestores descartados nesta consulta'}{' '}
                  (prioridade para os demais aptos).
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Right Panel: Live Calculation + Drawn Manager */}
        <div className="flex flex-col gap-6 lg:col-span-7">
          {/* Calculation Card */}
          <section className="card p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
              <div>
                <h2 className="text-base font-bold text-brand-navy">
                  Resultado Financeiro &amp; Enquadramento
                </h2>
                <p className="text-xs text-slate-500">
                  Cálculo atualizado automaticamente conforme o preenchimento dos campos.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {calcLoading && (
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    Calculando...
                  </span>
                )}
                {calcResult && typeof calcResult.aptosCount === 'number' && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tabular-nums ${
                      calcResult.aptosCount > 0
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-rose-200 bg-rose-50 text-rose-800'
                    }`}
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    {calcResult.aptosCount}{' '}
                    {calcResult.aptosCount === 1 ? 'gestor apto' : 'gestores aptos'}
                  </span>
                )}
              </div>
            </div>

            {calcError && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
                {calcError}
              </div>
            )}

            {!calcResult ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center">
                <Calculator className="h-8 w-8 text-slate-400" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  Preencha os campos 1 a 4 para visualizar o cálculo financeiro.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Selecione também a região (campo 6) para verificar quantos gestores estão aptos.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Taxa de Adm mensal
                      </span>
                      {calcResult.taxaMinimaAplicada && (
                        <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800">
                          Taxa mínima aplicada
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
                      {formatCurrency(calcResult.taxaAdmMensal)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 tabular-nums">
                      Cálculo percentual ({calcResult.taxaAdmPercent.toLocaleString('pt-BR')}%):{' '}
                      {formatCurrency(calcResult.taxaBruta)}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Custo da operação
                    </span>
                    <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
                      {formatCurrency(calcResult.custoOperacao)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 tabular-nums">
                      {calcResult.quantidadeImoveis} × {formatCurrency(calcResult.custoPorImovel)} (
                      {calcResult.tipoImovel})
                    </p>
                  </div>

                  <div
                    className={`rounded-xl border p-4 sm:col-span-2 ${
                      calcResult.mcMensal < 0
                        ? 'border-rose-200 bg-rose-50/80'
                        : 'border-brand-royal/25 bg-brand-ice/70'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <span
                          className={`text-xs font-semibold uppercase tracking-wide ${
                            calcResult.mcMensal < 0 ? 'text-rose-700' : 'text-brand-royal'
                          }`}
                        >
                          MC (Mensal)
                        </span>
                        <p
                          className={`mt-1 text-3xl font-bold tabular-nums ${
                            calcResult.mcMensal < 0 ? 'text-rose-700' : 'text-brand-navy'
                          }`}
                        >
                          {formatCurrency(calcResult.mcMensal)}
                        </p>
                        <p className="mt-1 text-xs text-slate-600">
                          Margem de contribuição mensal do cliente
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="rounded-lg border border-white/70 bg-white px-3 py-2 text-center shadow-sm">
                          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            Curva
                          </span>
                          <CurvaBadge curva={calcResult.curva} />
                        </div>
                        <div className="rounded-lg border border-white/70 bg-white px-3 py-2 text-center shadow-sm">
                          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            Perfil cliente
                          </span>
                          <PerfilBadge perfil={calcResult.perfilCliente} />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm">
                  <span className="text-slate-600">Aluguel médio por imóvel</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {formatCurrency(calcResult.aluguelMedioPorImovel)}
                  </span>
                </div>

                {!regiao && (
                  <div className="flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs font-medium text-sky-900">
                    <Info className="h-4 w-4 shrink-0 text-sky-600" />
                    Selecione a <strong>Região (campo 6)</strong> para calcular o total de gestores
                    aptos e liberar o sorteio.
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Drawn Manager Card */}
          <section className="card p-6">
            <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3.5">
              <UserCheck className="h-5 w-5 text-brand-royal" />
              <h2 className="text-base font-bold text-brand-navy">
                Gestor de contas a ser utilizado
              </h2>
            </div>

            {!drawnResult ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-8 text-center text-sm text-slate-500">
                Clique em <strong className="text-brand-navy">Escolher gestor de contas</strong> para
                executar a roleta uniforme entre os gestores aptos.
              </div>
            ) : !drawnResult.gestor ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-semibold">Nenhum gestor apto encontrado</p>
                    <p className="mt-1 text-xs leading-relaxed text-amber-800">
                      Verifique se existem gestores <strong>Ativos</strong>, com{' '}
                      <strong>fila Aberta</strong>, que atendam ao perfil{' '}
                      <strong>{drawnResult.perfilCliente}</strong>, tipo{' '}
                      <strong>{drawnResult.tipoImovel}</strong>, região{' '}
                      <strong>{drawnResult.regiao}</strong> e valor médio mínimo compatível com{' '}
                      <strong>{formatCurrency(drawnResult.aluguelMedioPorImovel)}</strong>.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {drawnResult.allExcludedInSession && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <span>
                      Todos os gestores aptos já haviam sido descartados nesta consulta. Conforme a
                      regra da roleta, os gestores elegíveis voltaram a ficar aptos para sorteio.
                    </span>
                  </div>
                )}

                <div className="rounded-xl border-2 border-brand-royal/30 bg-gradient-to-br from-brand-ice to-white p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-brand-royal">
                    Gestor sorteado
                  </p>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-brand-navy">
                    {drawnResult.gestor.nome}
                  </p>

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
                      <span className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
                        <Building2 className="h-3.5 w-3.5" />
                        Agência / CC
                      </span>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900">
                        {drawnResult.gestor.agencia}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        CC: {drawnResult.gestor.centro_custos}
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
                      <span className="text-[11px] font-medium text-slate-500">
                        Atendimentos na fila
                      </span>
                      <p className="mt-0.5 text-xl font-bold text-brand-navy tabular-nums">
                        {drawnResult.gestor.total_atendimentos}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {drawnResult.aptosCount}{' '}
                        {drawnResult.aptosCount === 1 ? 'apto no total' : 'aptos no total'}
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
                      <span className="text-[11px] font-medium text-slate-500">
                        Valor médio mínimo
                      </span>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                        {drawnResult.gestor.valor_medio_aluguel > 0
                          ? formatCurrency(drawnResult.gestor.valor_medio_aluguel)
                          : 'Sem restrição'}
                      </p>
                      <p className="text-xs text-slate-500">Por imóvel</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => void handleUtilizar()}
                    disabled={utilizing || discarding}
                    className="btn-success py-3"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {utilizing ? 'Confirmando...' : 'Utilizar'}
                  </button>
                  <button
                    type="button"
                    onClick={openDiscardModal}
                    disabled={utilizing || discarding}
                    className="btn-danger py-3"
                  >
                    <XCircle className="h-4 w-4" />
                    Descartar
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Discard Reason Modal */}
      <Modal
        open={discardModalOpen}
        title="Descartar gestor sorteado"
        subtitle={
          drawnResult?.gestor
            ? `Gestor: ${drawnResult.gestor.nome} — o contador e a posição na fila NÃO serão alterados.`
            : undefined
        }
        onClose={() => !discarding && setDiscardModalOpen(false)}
        size="md"
      >
        <div className="space-y-4">
          {discardError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
              {discardError}
            </div>
          )}

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Motivos rápidos
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_DISCARD_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setDiscardReason(reason)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    discardReason === reason
                      ? 'border-brand-royal bg-brand-ice text-brand-navy'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {reason}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="discard-reason" className="mb-1.5 block text-sm font-semibold text-slate-700">
              Motivo do descarte <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="discard-reason"
              rows={3}
              required
              maxLength={500}
              value={discardReason}
              onChange={(e) => setDiscardReason(e.target.value)}
              className="input-field resize-none"
              placeholder="Descreva o motivo pelo qual este gestor não será utilizado..."
            />
            <p className="mt-1 text-right text-xs text-slate-400">{discardReason.length}/500</p>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setDiscardModalOpen(false)}
              disabled={discarding}
              className="btn-secondary"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmDiscard()}
              disabled={discarding || !discardReason.trim()}
              className="btn-danger"
            >
              <XCircle className="h-4 w-4" />
              {discarding ? 'Registrando...' : 'Confirmar descarte'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
