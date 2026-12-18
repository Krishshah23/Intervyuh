import { RotateCw } from 'lucide-react';
import Alert from './Alert';
import Button from './Button';

/** An error box with a retry button, for a failed query. */
export default function QueryError({ error, onRetry, retrying = false }) {
  return (
    <Alert
      action={
        onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry} loading={retrying}>
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry
          </Button>
        )
      }
    >
      {error?.message || 'Something went wrong.'}
    </Alert>
  );
}
