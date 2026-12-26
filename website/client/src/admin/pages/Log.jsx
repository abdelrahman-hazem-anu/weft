// Who did what, and when. Lines are written by the server and nobody can edit them.
import { dateTime } from '../../core/format.js';
import { qs } from '../../core/api.js';
import { Page, Pager, Table, useFilters, useList } from '../ui.jsx';

const columns = [
  { key: 'summary', label: 'What', show: l => l.summary },
  { key: 'by', label: 'Who', show: l => l.by },
  { key: 'at', label: 'When', num: true, show: l => dateTime(l.at) },
];

export default function Log() {
  const [f, set] = useFilters({ page: '1' }), list = useList('/admin/log' + qs({ page: f.page === '1' ? '' : f.page }));
  return (
    <Page title="Log" lead="Every change the team makes, newest first.">
      <Table caption="Changes made by the team" columns={columns} list={list} empty="The first change someone makes will show up here." />
      <Pager data={list.data} onPage={page => set({ page })} />
    </Page>
  );
}
