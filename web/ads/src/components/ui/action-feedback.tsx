import type { ReactNode } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { Alert, AlertDescription } from './alert';

const icons = {
  success: CheckCircle2,
  destructive: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

export function ActionFeedback({ variant, title, children, action }: {
  variant: keyof typeof icons;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  const Icon = icons[variant];
  return <Alert variant={variant} className="cf-action-feedback" aria-atomic="true">
    <div>
      <Icon size={16} aria-hidden="true" style={{ verticalAlign: 'middle', marginInlineEnd: 8 }} />
      <strong className="cf-alert-title">{title}</strong>
      {children && <AlertDescription>{children}</AlertDescription>}
    </div>
    {action && <div>{action}</div>}
  </Alert>;
}
