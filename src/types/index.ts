export type UserRole = 'admin' | 'operador';

export type ConfigListaGrupo = 'perfis_clientes' | 'tipos_imoveis' | 'regioes';

export type CurvaOperador = '>=' | '<';

export type StatusGestor = 'Ativo' | 'Inativo';

export type StatusFila = 'Aberta' | 'Fechada';

export type StatusOperacao = 'Utilizado' | 'Não utilizado';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface UserPublic extends AuthUser {
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface ConfigListaItem {
  id: number;
  grupo: ConfigListaGrupo;
  valor: string;
  ativo: boolean;
  ordem: number;
  created_at: string;
}

export interface GroupedConfigListas {
  perfis_clientes: ConfigListaItem[];
  tipos_imoveis: ConfigListaItem[];
  regioes: ConfigListaItem[];
}

export interface CurvaRegra {
  id: number;
  tipo_imovel_id: number;
  ordem: number;
  operador: CurvaOperador;
  valor_limite: number;
  curva: string;
  perfil_cliente: string;
}

export interface CurvaRegraDraft {
  operador: CurvaOperador;
  valor_limite: number;
  curva: string;
  perfil_cliente: string;
}

export interface TipoImovelConfig {
  id: number;
  nome: string;
  custo_operacao: number;
  ativo: boolean;
  created_at: string;
  updated_at: string;
  regras_curva: CurvaRegra[];
}

export interface Gestor {
  id: number;
  nome: string;
  status_gestor: StatusGestor;
  status_fila: StatusFila;
  perfis_atendidos: string[];
  tipos_imoveis_atendidos: string[];
  regioes_atendidas: string[];
  valor_medio_aluguel: number;
  agencia: string;
  centro_custos: string;
  atendimentos_residenciais: number;
  atendimentos_comerciais: number;
  total_atendimentos: number;
  fila_ordem: number;
  ultimo_atendimento_em: string | null;
  created_at: string;
  updated_at: string;
}

export interface DrawnGestorSummary {
  id: number;
  nome: string;
  agencia: string;
  centro_custos: string;
  total_atendimentos: number;
  valor_medio_aluguel: number;
}

export interface HistoricoItem {
  id: number;
  created_at: string;
  tipo_imovel: string;
  quantidade_imoveis: number | null;
  valor_aluguel: number | null;
  taxa_adm_percent: number | null;
  taxa_minima: number | null;
  taxa_adm_mensal: number | null;
  custo_operacao: number | null;
  mc_mensal: number | null;
  curva: string | null;
  perfil_cliente: string;
  regiao: string;
  gestor_id: number | null;
  gestor_nome: string;
  agencia: string | null;
  centro_custos: string | null;
  status_operacao: StatusOperacao;
  motivo: string | null;
  responsavel_email: string;
  user_id: number | null;
  origem_legado: boolean;
}

export interface UltimoGestorUtilizado {
  id: number;
  gestor_id: number | null;
  gestor_nome: string;
  agencia: string | null;
  centro_custos: string | null;
  tipo_imovel: string;
  perfil_cliente: string;
  regiao: string;
  created_at: string;
}

export interface RoletaBootstrapResponse {
  listas: GroupedConfigListas;
  tiposImoveisConfig: TipoImovelConfig[];
  ultimoGestorUtilizado: UltimoGestorUtilizado | null;
}

export interface ConsultationPayload {
  tipoImovel: string;
  quantidadeImoveis: number;
  valorMensalAluguel: number;
  taxaAdmPercent: number;
  taxaMinima: number | null;
  regiao: string;
}

export interface CalculationResult {
  tipoImovel: string;
  regiao: string;
  quantidadeImoveis: number;
  valorMensalAluguel: number;
  taxaAdmPercent: number;
  taxaMinima: number | null;
  taxaBruta: number;
  taxaAdmMensal: number;
  taxaMinimaAplicada: boolean;
  custoPorImovel: number;
  custoOperacao: number;
  mcMensal: number;
  aluguelMedioPorImovel: number;
  curva: string;
  perfilCliente: string;
  aptosCount?: number;
}

export interface SortearResponse extends CalculationResult {
  aptosCount: number;
  allExcludedInSession: boolean;
  gestor: DrawnGestorSummary | null;
}

export interface HistoricoFilters {
  search?: string;
  status?: StatusOperacao | '';
  tipo_imovel?: string;
  perfil_cliente?: string;
  regiao?: string;
  gestor?: string;
  responsavel?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  limit?: number;
}

export interface HistoricoResponse {
  items: HistoricoItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: {
    total: number;
    utilizados: number;
    naoUtilizados: number;
  };
}

export interface GestorFilters {
  search?: string;
  status_gestor?: StatusGestor | '';
  status_fila?: StatusFila | '';
  perfil?: string;
  tipo_imovel?: string;
  regiao?: string;
}

export interface GestorPayload {
  nome: string;
  status_gestor: StatusGestor;
  status_fila: StatusFila;
  perfis_atendidos: string[];
  tipos_imoveis_atendidos: string[];
  regioes_atendidas: string[];
  valor_medio_aluguel: number;
  agencia: string;
  centro_custos: string;
}
