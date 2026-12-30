import { KeyRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { Modal } from './Modal';

interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
}

export function ChangePasswordModal({ open, onClose }: ChangePasswordModalProps) {
  const { showToast } = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const resetAndClose = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError(null);
    onClose();
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (newPassword.length < 6) {
      setError('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('A confirmação da nova senha não confere.');
      return;
    }

    setSubmitting(true);
    try {
      await api.changePassword(currentPassword, newPassword);
      showToast('Senha alterada com sucesso.', 'success');
      resetAndClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível alterar a senha.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Alterar Senha"
      subtitle="Atualize sua senha de acesso ao sistema."
      onClose={resetAndClose}
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="cp-current" className="mb-1.5 block text-sm font-medium text-slate-700">
            Senha atual
          </label>
          <input
            id="cp-current"
            type="password"
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="input-field"
          />
        </div>

        <div>
          <label htmlFor="cp-new" className="mb-1.5 block text-sm font-medium text-slate-700">
            Nova senha
          </label>
          <input
            id="cp-new"
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="input-field"
            placeholder="Mínimo de 6 caracteres"
          />
        </div>

        <div>
          <label htmlFor="cp-confirm" className="mb-1.5 block text-sm font-medium text-slate-700">
            Confirmar nova senha
          </label>
          <input
            id="cp-confirm"
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="input-field"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button type="button" onClick={resetAndClose} className="btn-secondary" disabled={submitting}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary" disabled={submitting}>
            <KeyRound className="h-4 w-4" />
            {submitting ? 'Salvando...' : 'Salvar nova senha'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
