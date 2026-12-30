import type {
  AuthUser,
  CalculationResult,
  ConfigListaGrupo,
  ConfigListaItem,
  ConsultationPayload,
  CurvaRegraDraft,
  Gestor,
  GestorFilters,
  GestorPayload,
  GroupedConfigListas,
  HistoricoFilters,
  HistoricoItem,
  HistoricoResponse,
  RoletaBootstrapResponse,
  SortearResponse,
  TipoImovelConfig,
  UserPublic,
  UserRole,
} from '../types';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, message: string, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

interface ErrorResponseBody {
  error?: string;
  code?: string;
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    let message = `Erro na requisição (${response.status}).`;
    let code = 'API_ERROR';
    try {
      const body = (await response.json()) as ErrorResponseBody;
      if (body.error) message = body.error;
      if (body.code) code = body.code;
    } catch {
      // Keep fallback message
    }
    throw new ApiError(response.status, message, code);
  }

  return (await response.json()) as T;
}

function toQueryString(params: Record<string, string | number | undefined>): string {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      searchParams.set(key, String(value));
    }
  }
  const encoded = searchParams.toString();
  return encoded ? `?${encoded}` : '';
}

export const api = {
  // Auth
  login(email: string, password: string) {
    return apiFetch<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
  logout() {
    return apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  },
  me() {
    return apiFetch<{ user: AuthUser }>('/api/auth/me');
  },
  changePassword(currentPassword: string, newPassword: string) {
    return apiFetch<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  // Roleta
  roletaBootstrap() {
    return apiFetch<RoletaBootstrapResponse>('/api/roleta/bootstrap');
  },
  calcular(payload: ConsultationPayload) {
    return apiFetch<CalculationResult & { aptosCount: number }>('/api/roleta/calcular', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  sortear(payload: ConsultationPayload & { excludeGestorIds: number[] }) {
    return apiFetch<SortearResponse>('/api/roleta/sortear', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  utilizar(payload: ConsultationPayload & { gestorId: number }) {
    return apiFetch<{ gestor: Gestor; historico: HistoricoItem; calculado: CalculationResult }>(
      '/api/roleta/utilizar',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },
  descartar(payload: ConsultationPayload & { gestorId: number; motivo: string }) {
    return apiFetch<{ historico: HistoricoItem; calculado: CalculationResult }>(
      '/api/roleta/descartar',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  // Histórico
  listHistorico(filters: HistoricoFilters) {
    const qs = toQueryString({
      search: filters.search,
      status: filters.status,
      tipo_imovel: filters.tipo_imovel,
      perfil_cliente: filters.perfil_cliente,
      regiao: filters.regiao,
      gestor: filters.gestor,
      responsavel: filters.responsavel,
      date_from: filters.date_from,
      date_to: filters.date_to,
      page: filters.page,
      limit: filters.limit,
    });
    return apiFetch<HistoricoResponse>(`/api/historico${qs}`);
  },
  async downloadHistoricoCsv(filters: HistoricoFilters): Promise<void> {
    const qs = toQueryString({
      search: filters.search,
      status: filters.status,
      tipo_imovel: filters.tipo_imovel,
      perfil_cliente: filters.perfil_cliente,
      regiao: filters.regiao,
      gestor: filters.gestor,
      responsavel: filters.responsavel,
      date_from: filters.date_from,
      date_to: filters.date_to,
    });
    const response = await fetch(`/api/historico/export.csv${qs}`, {
      credentials: 'include',
    });
    if (!response.ok) {
      let message = 'Falha ao exportar CSV.';
      try {
        const body = (await response.json()) as ErrorResponseBody;
        if (body.error) message = body.error;
      } catch {
        // Fallback message
      }
      throw new ApiError(response.status, message);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `historico-roleta-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  // Gestores
  listGestores(filters: GestorFilters = {}) {
    const qs = toQueryString({
      search: filters.search,
      status_gestor: filters.status_gestor,
      status_fila: filters.status_fila,
      perfil: filters.perfil,
      tipo_imovel: filters.tipo_imovel,
      regiao: filters.regiao,
    });
    return apiFetch<{ items: Gestor[] }>(`/api/gestores${qs}`);
  },
  createGestor(payload: GestorPayload) {
    return apiFetch<{ gestor: Gestor }>('/api/gestores', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateGestor(id: number, payload: Partial<GestorPayload>) {
    return apiFetch<{ gestor: Gestor }>(`/api/gestores/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  deleteGestor(id: number) {
    return apiFetch<{ ok: boolean; id: number }>(`/api/gestores/${id}`, {
      method: 'DELETE',
    });
  },
  resetarContadoresGestores() {
    return apiFetch<{ ok: boolean; updatedCount: number }>('/api/gestores/resetar-contadores', {
      method: 'POST',
    });
  },

  // Configurações (Admin)
  getConfig() {
    return apiFetch<{ listas: GroupedConfigListas; tiposImoveisConfig: TipoImovelConfig[] }>(
      '/api/config',
    );
  },
  createConfigLista(payload: { grupo: ConfigListaGrupo; valor: string; ativo?: boolean; ordem?: number }) {
    return apiFetch<{ item: ConfigListaItem }>('/api/config/listas', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateConfigLista(id: number, payload: { valor?: string; ativo?: boolean; ordem?: number }) {
    return apiFetch<{ item: ConfigListaItem }>(`/api/config/listas/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  deleteConfigLista(id: number) {
    return apiFetch<{ ok: boolean; id: number }>(`/api/config/listas/${id}`, {
      method: 'DELETE',
    });
  },
  updateCurvaConfig(
    tipoImovelId: number,
    payload: { custo_operacao: number; ativo?: boolean; regras: CurvaRegraDraft[] },
  ) {
    return apiFetch<{ tipoImovelConfig: TipoImovelConfig }>(`/api/config/curvas/${tipoImovelId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  // Usuários (Admin)
  listUsers() {
    return apiFetch<{ items: UserPublic[] }>('/api/users');
  },
  createUser(payload: { name: string; email: string; password: string; role: UserRole; ativo?: boolean }) {
    return apiFetch<{ user: UserPublic }>('/api/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateUser(
    id: number,
    payload: { name?: string; email?: string; password?: string; role?: UserRole; ativo?: boolean },
  ) {
    return apiFetch<{ user: UserPublic }>(`/api/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};
