import { secondaryButton } from './buttonStyles';

type Props = {
  message: string;
  onRetry: () => void;
  isRetrying?: boolean;
};

export function EstadoError({ message, onRetry, isRetrying = false }: Props) {
  return (
    <div role="alert" className="border-t border-line py-8">
      <p className="max-w-prose text-ink">{message}</p>
      <button
        type="button"
        className={`${secondaryButton} mt-4`}
        onClick={onRetry}
        disabled={isRetrying}
      >
        Reintentar
      </button>
    </div>
  );
}
