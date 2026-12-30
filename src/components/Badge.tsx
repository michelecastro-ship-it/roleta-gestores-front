import type { StatusFila, StatusGestor, StatusOperacao } from '../types';

export function CurvaBadge({ curva }: { curva: string | null | undefined }) {
  if (!curva) {
    return <span className="text-xs text-slate-400">—</span>;
  }

  const normalized = curva.trim().toUpperCase();
  let classes = 'bg-slate-100 text-slate-700 border-slate-200';
  if (normalized === 'A') {
    classes = 'bg-emerald-50 text-emerald-800 border-emerald-200';
  } else if (normalized === 'B') {
    classes = 'bg-sky-50 text-sky-800 border-sky-200';
  } else if (normalized === 'C') {
    classes = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (normalized === 'D') {
    classes = 'bg-orange-50 text-orange-800 border-orange-200';
  } else if (normalized.includes('PREJU')) {
    classes = 'bg-rose-50 text-rose-800 border-rose-200';
  }

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide ${classes}`}
    >
      {curva}
    </span>
  );
}

export function PerfilBadge({ perfil }: { perfil: string | null | undefined }) {
  if (!perfil) {
    return <span className="text-xs text-slate-400">—</span>;
  }
  const normalized = perfil.trim().toLowerCase();
  let classes = 'bg-slate-100 text-slate-700 border-slate-200';
  if (normalized === 'premium') {
    classes = 'bg-indigo-50 text-indigo-800 border-indigo-200';
  } else if (normalized === 'exclusivo') {
    classes = 'bg-purple-50 text-purple-800 border-purple-200';
  } else if (normalized === 'essencial') {
    classes = 'bg-slate-100 text-slate-700 border-slate-300';
  } else if (normalized === 'volante') {
    classes = 'bg-teal-50 text-teal-800 border-teal-200';
  }

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${classes}`}>
      {perfil}
    </span>
  );
}

export function StatusOperacaoBadge({ status }: { status: StatusOperacao }) {
  const isUsed = status === 'Utilizado';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        isUsed
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
          : 'border-amber-200 bg-amber-50 text-amber-800'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${isUsed ? 'bg-emerald-500' : 'bg-amber-500'}`} />
      {status}
    </span>
  );
}

export function StatusGestorBadge({ status }: { status: StatusGestor }) {
  const active = status === 'Ativo';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        active
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
          : 'border-slate-200 bg-slate-100 text-slate-600'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-emerald-500' : 'bg-slate-400'}`} />
      {status}
    </span>
  );
}

export function StatusFilaBadge({ status }: { status: StatusFila }) {
  const open = status === 'Aberta';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        open
          ? 'border-sky-200 bg-sky-50 text-sky-800'
          : 'border-rose-200 bg-rose-50 text-rose-800'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${open ? 'bg-sky-500' : 'bg-rose-500'}`} />
      {status}
    </span>
  );
}
