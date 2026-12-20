import { $, $$, api, esc, initPage, setMeta, reveal, projectCard, projectDialog, skeletons, stateBox } from './common.js';

const s = await initPage();
setMeta({ title: 'Portfolio', description: 'Selected projects and case studies.' }, s);
const grid = $('#grid'), filters = $('#filters');
grid.innerHTML = skeletons(3);
let projects = [], active = 'All';

const render = () => {
  const list = active === 'All' ? projects : projects.filter((p) => p.category === active);
  grid.innerHTML = list.length ? list.map(projectCard).join('') : stateBox('No projects here yet', active === 'All' ? 'Projects will appear here once they are published.' : 'Try another category.');
  reveal(grid);
};

try {
  const data = await api('/api/projects');
  projects = data.projects;
  if (data.categories.length) {
    filters.innerHTML = ['All', ...data.categories].map((c) => `<button type="button" class="chip${c === active ? ' active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
    filters.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cat]'); if (!b) return;
      active = b.dataset.cat; $$('[data-cat]', filters).forEach((x) => x.classList.toggle('active', x === b)); render();
    });
  }
  render();
  projectDialog(grid, () => projects).openFromHash();
} catch (e) {
  grid.innerHTML = stateBox('Could not load projects', e.message);
}
