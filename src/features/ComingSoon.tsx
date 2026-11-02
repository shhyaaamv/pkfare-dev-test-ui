import { Link } from 'react-router-dom';
import { Badge, Card } from '../components/ui';
import { getService } from '../services/registry';

export function ComingSoon({ serviceId, plan }: { serviceId: string; plan: string[] }) {
  const svc = getService(serviceId);
  return (
    <Card>
      <h2>{svc?.label} <Badge tone="warning">Coming soon</Badge></h2>
      <p>{svc?.description}. This service is not implemented in the adapter yet.</p>
      <ul>{plan.map((p) => <li key={p}>{p}</li>)}</ul>
      <Link to="/">Back to services</Link>
    </Card>
  );
}
