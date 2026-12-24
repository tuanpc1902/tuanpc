import { useDataContext } from '~alias~/contexts/DataContext';
import { EmptyState, Panel, StatusPill } from '../../ui';
import { useCvT } from './strings';

/** Starting point: shows the state only. The CV session adds upload and replace here. */
export default function CvSection() {
  const tc = useCvT();
  const { constants } = useDataContext();
  const hasCv = Boolean(constants.CV_URL);

  if (!hasCv) return <EmptyState title={tc('emptyTitle')}>{tc('emptyText')}</EmptyState>;
  return (
    <Panel title={tc('haveTitle')} description={tc('haveText')} extra={<StatusPill tone="ok">PDF</StatusPill>} />
  );
}
