import { initAdmin, api, h, fmtDate, statusBadge, toast } from './core.js';

const root = await initAdmin('dashboard', 'Dashboard');
root.append(h('div', { class: 'skeleton', style: 'min-height:200px' }));
try {
  const { counts: c, recent_posts, recent_messages } = await api('/api/admin/stats');
  const card = (label, value, sub, href) => h('a', { class: 'stat-card', href }, h('span', null, label), h('strong', null, value), h('small', null, sub));
  root.replaceChildren(
    h('div', { class: 'stat-cards' },
      card('Published posts', c.published_posts, `${c.scheduled_posts} scheduled`, '/admin/blogs'),
      card('Draft posts', c.draft_posts, 'Not visible to the public', '/admin/blogs'),
      card('Portfolio projects', c.projects, `${c.published_projects} published`, '/admin/projects'),
      card('Contact messages', c.messages, `${c.unread_messages} unread`, '/admin/messages')),
    h('div', { class: 'panels' },
      h('div', null,
        h('section', { class: 'panel' }, h('header', null, h('h2', null, 'Recent blog posts'), h('a', { class: 'btn btn-primary btn-sm', href: '/admin/blog-editor' }, '+ New post')),
          recent_posts.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('tbody', null, recent_posts.map((p) => h('tr', null,
            h('td', null, h('a', { class: 'title', href: `/admin/blog-editor?id=${p.id}` }, p.title), h('div', { class: 'sub' }, 'Updated ' + fmtDate(p.updated_at))), h('td', null, statusBadge(p.status)))))))
            : h('div', { class: 'empty' }, 'No posts yet. Write your first article!')),
        h('section', { class: 'panel' }, h('header', null, h('h2', null, 'Recent messages'), h('a', { href: '/admin/messages' }, 'Open inbox')),
          recent_messages.length ? h('ul', { class: 'list-plain panel-body' }, recent_messages.map((m) => h('li', null, h('div', null, h('strong', null, m.name), ' ', m.is_read ? '' : h('span', { class: 'badge-s scheduled' }, 'new'), h('div', { class: 'sub muted' }, m.subject)), h('span', { class: 'muted' }, fmtDate(m.created_at)))))
            : h('div', { class: 'empty' }, 'No messages yet.'))),
      h('section', { class: 'panel' }, h('header', null, h('h2', null, 'Website content')),
        h('ul', { class: 'list-plain panel-body' }, [['Blog categories', c.categories], ['Blog tags', c.tags], ['Custom pages', c.custom_pages], ['Published projects', c.published_projects], ['Unread messages', c.unread_messages], ['Scheduled posts', c.scheduled_posts]].map(([k, v]) => h('li', null, h('span', null, k), h('strong', null, v)))))));
} catch (e) { root.replaceChildren(h('div', { class: 'empty' }, e.message)); toast(e.message, 'error'); }
