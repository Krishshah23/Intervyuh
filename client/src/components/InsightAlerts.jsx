import { Link } from 'react-router-dom';
import Alert from './Alert';

/** Alerts from the insights endpoint: rating drops and interviews waiting for a reflection. */
export default function InsightAlerts({ alerts = [] }) {
  if (!alerts.length) return null;
  return (
    <div className="flex flex-col gap-3">
      {alerts.map((alert) => (
        <Alert
          key={alert.type}
          variant={alert.type === 'decline' ? 'warning' : 'info'}
          action={
            alert.type === 'reflection-due' && alert.interviewIds?.length ? (
              <Link
                to={
                  alert.interviewIds.length === 1
                    ? `/interviews/${alert.interviewIds[0]}/edit?complete=1`
                    : '/interviews?status=Scheduled&sort=soonest'
                }
                className="text-sm font-medium underline"
              >
                {alert.interviewIds.length === 1 ? 'Log it' : 'View them'}
              </Link>
            ) : alert.type === 'decline' ? (
              <Link to="/insights" className="text-sm font-medium underline">
                Insights
              </Link>
            ) : null
          }
        >
          {alert.message}
        </Alert>
      ))}
    </div>
  );
}
