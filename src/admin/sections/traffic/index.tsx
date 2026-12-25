import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLanguageContext } from '~alias~/contexts/LanguageContext';
import { EmptyState, Panel } from '../../ui';
import BarChart, { type BarDatum } from './BarChart';
import {
  addDays,
  compare,
  countByDay,
  countByWeek,
  METRICS,
  startOfDay,
  sumCounts,
  type Bucket,
  type Metric,
  type TrafficEvent,
} from './stats';
import { useTrafficT } from './strings';
import { fetchEvents, MAX_EVENTS } from './trafficData';
import './traffic.styles.scss';

const RANGES = [7, 30, 90] as const;
type Range = (typeof RANGES)[number];
type Grain = 'day' | 'week';

export default function TrafficSection() {
  const tt = useTrafficT();
  const { language } = useLanguageContext();
  const locale = language === 'vi' ? 'vi-VN' : 'en-GB';

  const [range, setRange] = useState<Range>(30);
  const [metric, setMetric] = useState<Metric>('cv_open');
  const [grain, setGrain] = useState<Grain>('day');
  const [events, setEvents] = useState<TrafficEvent[] | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [failed, setFailed] = useState(false);
  const [today, setToday] = useState(() => new Date());

  const load = useCallback(() => {
    setFailed(false);
    setEvents(null);
    const now = new Date();
    setToday(now);
    // Two periods are needed: this one and the one before it
    fetchEvents(addDays(startOfDay(now), -(2 * 90 - 1)))
      .then((result) => {
        setEvents(result.events);
        setTruncated(result.truncated);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(load, [load]);

  const view = useMemo(() => {
    if (!events) return null;
    const both = countByDay(events, range * 2, today);
    const previous = both.slice(0, range);
    const current = both.slice(range);
    return {
      current,
      totals: sumCounts(current),
      before: sumCounts(previous),
      anyEver: events.length > 0,
    };
  }, [events, range, today]);

  const fmtDay = useCallback(
    (d: Date) => d.toLocaleDateString(locale, { day: 'numeric', month: 'numeric' }),
    [locale]
  );
  const fmtLong = useCallback(
    (d: Date) => d.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' }),
    [locale]
  );

  const metricName = (m: Metric) => tt(m);
  const changeText = (current: number, previous: number) => {
    const c = compare(current, previous);
    switch (c.kind) {
      case 'none':
        return { arrow: '', text: tt('noChange') };
      case 'new':
        return { arrow: '▲', text: tt('isNew') };
      case 'same':
        return { arrow: '＝', text: tt('same') };
      case 'up':
        return { arrow: '▲', text: tt('up', { by: c.by, percent: c.percent }) };
      default:
        return { arrow: '▼', text: tt('down', { by: c.by, percent: c.percent }) };
    }
  };

  const rangeButtons = (
    <div className="traffic-seg" role="group" aria-label={tt('range')}>
      {RANGES.map((r) => (
        <button
          key={r}
          type="button"
          aria-pressed={range === r}
          onClick={() => {
            setRange(r);
            setGrain(r === 90 ? 'week' : 'day');
          }}
        >
          {tt(r === 7 ? 'days7' : r === 30 ? 'days30' : 'days90')}
        </button>
      ))}
    </div>
  );

  if (failed) {
    return (
      <EmptyState
        title={tt('loadFailed')}
        action={<button type="button" className="admin-btn traffic-btn" onClick={load}>{tt('retry')}</button>}
      >
        {tt('loadFailedText')}
      </EmptyState>
    );
  }
  if (!view) return <p className="traffic-loading" role="status">{tt('loading')}</p>;

  if (!view.anyEver) return <EmptyState title={tt('emptyTitle')}>{tt('emptyText')}</EmptyState>;

  const buckets: Bucket[] = grain === 'week' ? countByWeek(view.current) : view.current;
  const unit = tt(grain === 'week' ? 'unitWeek' : 'unitDay');
  const data: BarDatum[] = buckets.map((b) => ({
    label: fmtDay(b.start),
    tip: grain === 'week' ? tt('tipWeek', { date: `${fmtDay(b.start)} – ${fmtDay(b.end)}` }) : fmtLong(b.start),
    value: b.counts[metric],
  }));
  const rowsDesc = [...buckets].reverse();
  const dateOf = (b: Bucket) => (grain === 'week' ? `${fmtDay(b.start)} – ${fmtDay(b.end)}` : fmtLong(b.start));

  return (
    <div className="traffic-section">
      <Panel title={tt('metricsTitle', { n: range })} description={tt('metricsHint', { n: range })} extra={rangeButtons}>
        <ul className="traffic-tiles">
          {METRICS.map((m) => {
            const change = changeText(view.totals[m], view.before[m]);
            return (
              <li key={m}>
                <button type="button" className="traffic-tile" aria-pressed={metric === m} onClick={() => setMetric(m)}>
                  <span className="traffic-tile-name">{metricName(m)}</span>
                  <span className="traffic-tile-value">{view.totals[m]}</span>
                  <span className="traffic-tile-change">
                    {change.arrow && <span aria-hidden="true">{change.arrow} </span>}
                    {change.text}
                  </span>
                  <span className="traffic-tile-prev">{tt('previousWas', { n: view.before[m] })}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Panel>

      <Panel
        title={tt('chartTitle', { metric: metricName(metric), unit })}
        extra={
          <div className="traffic-seg" role="group" aria-label={tt('granularity')}>
            {(['day', 'week'] as const).map((g) => (
              <button key={g} type="button" aria-pressed={grain === g} onClick={() => setGrain(g)}>
                {tt(g === 'day' ? 'byDay' : 'byWeek')}
              </button>
            ))}
          </div>
        }
      >
        {view.totals[metric] === 0 && <p className="traffic-note">{tt('chartEmpty', { n: range })}</p>}
        <BarChart
          data={data}
          ariaLabel={tt('chartLabel', { metric: metricName(metric), unit, total: view.totals[metric], n: range })}
        />

        <details className="traffic-table-box">
          <summary>{tt('tableToggle')}</summary>
          <div className="traffic-table-scroll" tabIndex={0} role="region" aria-label={tt('tableToggle')}>
            <table className="traffic-table">
              <thead>
                <tr>
                  <th scope="col">{tt(grain === 'week' ? 'colWeek' : 'colDate')}</th>
                  {METRICS.map((m) => (
                    <th key={m} scope="col" className="num">{metricName(m)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rowsDesc.map((b) => (
                  <tr key={b.start.getTime()}>
                    <th scope="row">{dateOf(b)}</th>
                    {METRICS.map((m) => (
                      <td key={m} className="num">{b.counts[m]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">{tt('total')}</th>
                  {METRICS.map((m) => (
                    <td key={m} className="num">{view.totals[m]}</td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        </details>
      </Panel>

      {truncated && <p className="traffic-note">{tt('truncated', { n: MAX_EVENTS })}</p>}
      <p className="traffic-note">{tt('note')}</p>
    </div>
  );
}
