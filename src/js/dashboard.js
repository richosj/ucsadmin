import { bindDownloads } from './exports.js'
import { $, $$, escape, number, badge, toast } from './ui.js'
import { read, canEdit } from './store.js'
import { now } from './seed.js'

// 날짜별 예시 통계 (방문자 수, 페이지뷰)
const series = [
  [2200, 3600],
  [3045, 4100],
  [2720, 3820],
  [2840, 4510],
  [3340, 4900],
  [3240, 4600],
  [3150, 5380],
  [2800, 4500],
  [2210, 3720],
  [2680, 4010],
  [3120, 4760],
  [3240, 5500],
  [2900, 4140],
  [3420, 4760],
  [2800, 4300],
  [3410, 5280],
  [2280, 3530],
  [2760, 4100],
  [3124, 4650],
  [2950, 4410],
  [3740, 5200],
  [3240, 4800],
  [2480, 3900],
  [1840, 3160],
  [2860, 4480],
  [2370, 3840],
  [3510, 5210],
  [2780, 4270],
  [3415, 4720],
  [3842, 5680],
].map(([users, views], i) => {
  const date = new Date(now().slice(0, 10))
  date.setUTCDate(date.getUTCDate() - 29 + i)
  return [date.toISOString().slice(0, 10), users, views, (views / users).toFixed(2)]
})
function dashboard() {
  const diff = (selector, n, previous) => {
    const el = $(selector)
    el.textContent = Math.abs((100 * (n - previous)) / previous).toFixed(1) + '%'
    const direction = document.createElement('span')
    direction.className = 'sr-only'
    direction.textContent = n < previous ? ' 감소' : n > previous ? ' 증가' : ' 변동 없음'
    el.append(direction)
    el.className = n < previous ? 'down' : n > previous ? 'up' : ''
  }
  const members = read('members').length
  const notices = read('notices')
  const inquiries = read('inquiries')
  const pending = inquiries.filter((item) => !item.reply)
  $('#member-count').textContent = number(members)
  $('#notice-count').textContent = number(notices.length)
  diff('#member-diff', members, 12338)
  $('#notice-important').textContent = notices.filter((n) => n.status === '중요').length + '건'
  diff('#inquiry-diff', pending.length, 15)
  const date = now()
  $('#as-of').textContent =
    date.slice(0, 10).replaceAll('-', '. ') +
    '. (' +
    '일월화수목금토'[new Date(date.slice(0, 10)).getUTCDay()] +
    ') ' +
    date.slice(11) +
    ' 기준'
  for (const [type, items] of Object.entries({ inquiries, notices })) {
    $('#recent-' + type).innerHTML =
      items
        .slice(0, 5)
        .map(
          (row) =>
            '<li><a href="./' +
            (type === 'notices' ? 'notice-read' : 'inquiry-read') +
            '.html?id=' +
            row.id +
            '">' +
            (row.status === '일반' ? '' : badge(row.status)) +
            '<span class="subject">' +
            escape(row.title) +
            '</span>' +
            (type === 'inquiries' ? '<span class="by">' + escape(row.author) + '</span>' : '') +
            '<time>' +
            row.date.replaceAll('-', '.') +
            '</time></a></li>',
        )
        .join('') || '<li class="empty">등록된 내용이 없습니다.</li>'
  }
  workOverview(inquiries.length, pending)
}

function workOverview(total, pending) {
  const done = total - pending.length
  const rate = total ? Math.round((done / total) * 1000) / 10 : 0
  $('#question-total').textContent = number(total)
  $('#replied-count').textContent = number(done)
  $('#pending-count').textContent = number(pending.length)
  $('#reply-rate').textContent = total ? rate + '%' : '집계 전'
  $('#reply-bar').style.width = rate + '%'

  const oldest = pending.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)[0]
  $('#next-inquiry').hidden = !oldest
  $('#no-pending').hidden = !!oldest
  if (oldest) {
    const params = new URLSearchParams({ id: oldest.id, status: '답변대기' })
    $('#oldest-date').dateTime = oldest.date
    $('#oldest-date').textContent = oldest.date.replaceAll('-', '.')
    $('#oldest-question').textContent = oldest.title
    $('#oldest-question').href = './inquiry-read.html?' + params
    $('#reply-now').href = './inquiry-reply.html?' + params
  }
  for (const link of $$('.shortcuts [data-view-only]')) link.hidden = !!canEdit

  const logs = read('logs').slice(0, 3)
  $('#no-work').hidden = logs.length > 0
  $('#recent-work').innerHTML = logs
    .map(({ date, action, author, target }) => {
      const datetime = escape(date.replace(' ', 'T'))
      const query = new URLSearchParams({ status: action })
      return `<li>
        <time datetime="${datetime}">${escape(date.replaceAll('-', '.'))}</time>
        <a href="./logs.html?${query}">${escape(action)}<span class="sr-only"> 이력 보기</span></a>
        <span>${escape(target)}</span>
        <span>${escape(author)}</span>
      </li>`
    })
    .join('')
}

if ($('#refresh')) {
  dashboard()
  $('#refresh').onclick = () => {
    dashboard()
    draw()
    document.dispatchEvent(new Event('ucs:updated'))
    toast('최신 현황을 불러왔습니다.')
  }
}

const chart = $('#line-chart')
const tip = $('.chart-tip')
const range = () => series.slice(-Number($('#period').value))
const rows = () =>
  range()
    .reverse()
    .map(([date, users, views, avg]) => [date, users, views, avg])
function draw() {
  const data = range()
  const w = chart.clientWidth,
    h = chart.clientHeight
  if (!w || !h) return
  const x = (i) => 46 + (i * (w - 66)) / (data.length - 1)
  const y = (n) => 12 + (1 - n / 6000) * (h - 46)
  let markup = ''
  for (let i = 0; i <= 6000; i += 1500) {
    markup +=
      '<text x="35" y="' +
      (y(i) + 4) +
      '" text-anchor="end">' +
      number(i) +
      '</text>' +
      '<path stroke="#e2e8f0" stroke-dasharray="4 4" d="M46 ' +
      y(i) +
      ' H' +
      (w - 18) +
      '"/>'
  }
  const step = Math.ceil((data.length - 1) / Math.max(2, Math.floor((w - 66) / 49)))
  data.forEach(([date], i) => {
    if ((i % step === 0 && i <= data.length - 1 - step / 2) || i === data.length - 1)
      markup +=
        '<text x="' +
        x(i) +
        '" y="' +
        (h - 5) +
        '" text-anchor="middle">' +
        date.slice(5).replace('-', '.') +
        '</text>'
  })
  for (const [key, color] of [
    [2, 'var(--teal)'],
    [1, 'var(--blue)'],
  ]) {
    const points = data.map((d, i) => [x(i), y(d[key])])
    const line = points.reduce((path, [cx, cy], i) => {
      if (!i) return 'M' + cx + ',' + cy
      const [px, py] = points[i - 1]
      const dx = (cx - px) * 0.42
      return path + ' C' + (px + dx) + ',' + py + ' ' + (cx - dx) + ',' + cy + ' ' + cx + ',' + cy
    }, '')
    markup +=
      '<defs><linearGradient id="fade' +
      key +
      '" x2="0" y2="1"><stop stop-color="' +
      color +
      '" stop-opacity=".13"/><stop offset="1" stop-color="' +
      color +
      '" stop-opacity=".01"/></linearGradient></defs>' +
      '<path d="' +
      line +
      ' V' +
      y(0) +
      ' H46Z" fill="url(#fade' +
      key +
      ')"/>' +
      '<path d="' +
      line +
      '" fill="none" stroke="' +
      color +
      '" stroke-width="2.7" ' +
      (key === 2 ? 'stroke-dasharray="8 4"' : '') +
      ' />'
    if (data.length < 20)
      markup += points
        .map(([cx, cy]) => {
          const shape =
            key === 1
              ? '<circle cx="' + cx + '" cy="' + cy + '" r="4"'
              : '<rect x="' + (cx - 4) + '" y="' + (cy - 4) + '" width="8" height="8"'
          return shape + ' stroke="' + color + '" stroke-width="2.4" fill="white"/>'
        })
        .join('')
  }
  chart.innerHTML = markup
  const [today, users, views] = data.at(-1)
  chart.setAttribute(
    'aria-label',
    data[0][0] +
      '부터 ' +
      today +
      '까지 방문자 수는 실선, 페이지뷰는 점선입니다. 마지막 날 방문자 ' +
      number(users) +
      '명, 페이지뷰 ' +
      number(views) +
      '회. 일별 수치는 표로 보기에서 확인할 수 있습니다.',
  )
  $('#chart-table').href = $('#stat-rows')
    ? '#table'
    : './statistics.html?period=' + data.length + '#table'
  tip.hidden = true
  chart.onpointermove = (e) => {
    const i = Math.max(
      0,
      Math.min(
        data.length - 1,
        Math.round(
          ((e.clientX - chart.getBoundingClientRect().left - 46) / (w - 66)) * (data.length - 1),
        ),
      ),
    )
    const [date, u, v] = data[i]
    tip.innerHTML =
      '<b>' + date + '</b><br>방문자 수 ' + number(u) + '명<br>페이지뷰 ' + number(v) + '회'
    tip.style.left = Math.min(x(i) + 10, w - 150) + 'px'
    tip.hidden = false
  }
  chart.onpointerleave = () => (tip.hidden = true)
  if ($('#stat-rows'))
    $('#stat-rows').innerHTML = rows()
      .map((row) => '<tr>' + row.map((v) => '<td>' + number(v) + '</td>').join('') + '</tr>')
      .join('')
}
const period = new URLSearchParams(location.search).get('period')
if (['7', '14', '30'].includes(period)) $('#period').value = period
$('#period').onchange = draw
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') tip.hidden = true
})
if ($('#stat-rows') && location.hash === '#table') $('#table').focus()
new ResizeObserver(draw).observe(chart)
if ($('#export'))
  bindDownloads('일별 통계', () => [['날짜', '방문자 수', '페이지뷰', '방문자당 조회수'], ...rows()])
