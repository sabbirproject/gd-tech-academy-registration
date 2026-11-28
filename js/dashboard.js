/* Overview cards and charts (plain HTML/CSS, no chart library). */
(function () {
  const G = window.GDTA, h = G.h, A = G.admin;
  const bars = (title, data) => h('div.card', h('h3', title), data.length && data.some(d => d.value) ? data.slice(0, 12).map(d => { const max = Math.max(...data.map(x => x.value), 1); return h('div.hbar', h('span', d.label), h('div', h('i', { style: 'width:' + (d.value / max * 100) + '%' })), h('b', d.value)); }) : h('p.muted', 'No data yet.'));
  const columns = (title, data) => { const max = Math.max(...data.map(d => d.value), 1); return h('div.card.span', h('h3', title), h('div.cols', data.map(d => h('div', { title: d.label + ': ' + d.value }, h('b', d.value || ''), h('i', { style: 'height:' + (d.value / max * 100) + '%' }), h('span', d.label.slice(3)))))); };
  A.view('dashboard', 'Dashboard', 'view_dashboard', async el => {
    const s = await A.api('getDashboardStats'), c = s.cards;
    const cards = [['Total registrations', c.total], ["Today's", c.today], ['Free class', c.free], ['Paid class', c.paid], ['Pending', c.pending], ['Approved', c.approved], ['Rejected', c.rejected], ['Waitlisted', c.waitlisted], ['Active courses', c.activeCourses], ['Active batches', c.activeBatches], ['Available seats', c.availableSeats], ['Full batches', c.fullBatches]];
    el.append(A.head('Overview', A.button('Refresh', A.refresh)), h('div.stats', cards.map(x => h('div.card.stat', h('b', x[1]), h('span', x[0])))),
      h('div.charts', columns('Registrations, last 14 days', s.charts.byDate), bars('Free vs Paid', s.charts.byType), bars('Application status', s.charts.byStatus), bars('Course-wise', s.charts.byCourse), bars('Batch-wise', s.charts.byBatch)));
  });
})();
