import { Link } from 'react-router-dom';
import { useDataContext } from '~alias~/contexts/DataContext';
import { useLanguageContext } from '~alias~/contexts/LanguageContext';
import { experienceText } from '~alias~/lib/profile';
import { EmptyState, Panel, StatusPill } from '../../ui';
import { useOverviewT } from './strings';
import './overview.styles.scss';

export default function OverviewSection() {
  const to = useOverviewT();
  const { language } = useLanguageContext();
  const { jobs, constants } = useDataContext();

  const hasJobs = jobs.length > 0;
  const hasHighlights = jobs.some((job) => job.highlights.length > 0);
  const hasCv = Boolean(constants.CV_URL);
  const hasEmail = Boolean(constants.CONTACT_EMAIL);

  const todos = [
    !hasJobs && { text: to('todoJobs'), to: '/admin/experience' },
    hasJobs && !hasHighlights && { text: to('todoEnd'), to: '/admin/experience' },
    !hasCv && { text: to('todoCv'), to: '/admin/cv' },
    !hasEmail && { text: to('todoEmail'), to: '/admin/profile' },
  ].filter(Boolean) as { text: string; to: string }[];

  return (
    <>
      <Panel title={to('statusTitle')} description={to('statusHint')}>
        <dl className="admin-status">
          <div>
            <dt>{to('expLabel')}</dt>
            <dd>
              <strong>{to('expValue', { text: experienceText(language, new Date(), jobs) })}</strong>
              <span>{hasJobs ? to('expJobs', { n: jobs.length }) : to('expNone')}</span>
            </dd>
          </div>
          <div>
            <dt>{to('cvLabel')}</dt>
            <dd>
              <StatusPill tone={hasCv ? 'ok' : 'off'}>{hasCv ? to('cvOn') : to('cvOff')}</StatusPill>
            </dd>
          </div>
          <div>
            <dt>{to('emailLabel')}</dt>
            <dd>
              <StatusPill tone={hasEmail ? 'ok' : 'warn'}>{hasEmail ? to('emailOn') : to('emailOff')}</StatusPill>
            </dd>
          </div>
        </dl>
      </Panel>

      <Panel title={to('todoTitle')}>
        {todos.length ? (
          <ul className="admin-todo">
            {todos.map((todo) => (
              <li key={todo.text}>
                <Link to={todo.to}>{todo.text}</Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title={to('todoDone')} />
        )}
      </Panel>
    </>
  );
}
