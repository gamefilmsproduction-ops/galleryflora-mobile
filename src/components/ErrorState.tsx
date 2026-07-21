import { EmptyState } from '@/src/components/EmptyState';

type ErrorStateProps = {
  message?: string;
  onRetry: () => void;
};

export function ErrorState({ message = 'We could not load this content.', onRetry }: ErrorStateProps) {
  return (
    <EmptyState
      actionLabel="Try again"
      description={message}
      icon="cloud-offline-outline"
      onAction={onRetry}
      title="Connection problem"
    />
  );
}
