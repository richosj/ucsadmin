import { bindDownloads } from './exports.js'
import { $, $$, number, escape, badge } from './ui.js'
import { read, me, isSuper } from './store.js'

const type = document.body.dataset.page
const columns = $$('th[data-key]').map((th) => th.dataset.key)
const labels = Object.fromEntries($$('th[data-key]').map((th) => [th.dataset.key, th.textContent]))
const search = $('#search')
const route = { notices: 'notice', inquiries: 'inquiry', admins: 'admin', members: 'member' }[type]
const filterKey = type === 'logs' ? 'action' : 'status'
const params = new URLSearchParams(location.search)
let currentPage = 1,
  results = []
const filters = {
  notices: ['중요', '일반'],
  inquiries: ['답변대기', '답변완료'],
  members: ['정상', '휴면', '이용정지'],
  admins: ['정상', '이용정지'],
}
if (me && (type !== 'admins' || isSuper)) init()
function init() {
  if (route && params.has('id')) {
    location.replace('./' + route + '-read.html' + location.search)
    return
  }
  const selector = search.elements.status
  if (type === 'notices') search.elements.query.placeholder = '제목, 내용 또는 작성자를 입력하세요'
  search.elements.query.value = params.get('q') || ''
  if (['10', '20', '50'].includes(params.get('size'))) $('#size').value = params.get('size')
  const options = filters[type] || [
    ...new Set(['로그인', '로그아웃', ...read(type).map((row) => row.action)]),
  ]
  options.forEach((value) => selector.add(new Option(value, value)))
  if (options.includes(params.get('status'))) selector.value = params.get('status')
  search.onsubmit = (e) => {
    e.preventDefault()
    query()
  }
  search.onreset = () => setTimeout(query)
  selector.onchange = query
  $('#size').onchange = query
  bindDownloads($('h1').textContent, () => {
    const keys = type === 'notices' ? [...columns, 'body'] : columns
    return [
      keys.map((key) => labels[key] || '내용'),
      ...results.map((row) =>
        keys.map((key) =>
          key === 'files' ? (row.files || []).map((f) => f.name).join(', ') : row[key],
        ),
      ),
    ]
  })
  $('.paging').onclick = (e) => {
    const button = e.target.closest('button')
    if (!button) return
    currentPage = button.dataset.page
      ? Number(button.dataset.page)
      : currentPage + Number(button.dataset.step)
    render()
    $('.list-head h2').focus({ preventScroll: true })
    $('.list-panel').scrollIntoView({ block: 'start' })
  }
  query()
  if (Number(params.get('page')) > 1) {
    currentPage = Math.max(
      1,
      Math.min(
        Math.floor(Number(params.get('page'))),
        Math.ceil(results.length / Number($('#size').value)),
      ),
    )
    render()
  }
}
function query() {
  const { status, query } = search.elements
  const keyword = query.value.toLowerCase().trim()
  results = read(type).filter(
    (row) =>
      (!status.value || row[filterKey] === status.value) &&
      [...columns, 'body', 'reply'].some((key) =>
        String(row[key] ?? '')
          .toLowerCase()
          .includes(keyword),
      ),
  )
  currentPage = 1
  render()
}
function render() {
  const size = Number($('#size').value)
  const count = Math.ceil(results.length / size)
  const offset = (currentPage - 1) * size
  $('#total').textContent = number(results.length)
  $('#page-summary').textContent = count
    ? ' 중 ' +
      (offset + 1) +
      '~' +
      Math.min(results.length, offset + size) +
      '번째, ' +
      currentPage +
      '페이지'
    : ' 검색 결과가 없습니다.'
  $('#export').disabled = $('#excel').disabled = !results.length
  const state = new URLSearchParams()
  if (search.elements.status.value) state.set('status', search.elements.status.value)
  if (search.elements.query.value.trim()) state.set('q', search.elements.query.value.trim())
  if (currentPage > 1) state.set('page', currentPage)
  if (size !== 10) state.set('size', size)
  const suffix = state.size ? '?' + state : ''
  history.replaceState(null, '', location.pathname + suffix)
  document.dispatchEvent(new Event('ucs:filter'))
  if ($('#new')) $('#new').href = './' + route + '-write.html' + suffix
  $('#records').innerHTML =
    results
      .slice(offset, offset + size)
      .map(
        (row) =>
          '<tr>' +
          columns
            .map((key) => {
              let content = escape(row[key])
              if (key === 'files')
                content = row.files?.length
                  ? '<span class="file-count">' + row.files.length + '개</span>'
                  : '–'
              if (key === 'name' || key === 'title') {
                const to = new URLSearchParams(state)
                to.set('id', row.id)
                content =
                  '<a class="link-cell" href="./' +
                  route +
                  '-read.html?' +
                  escape(to) +
                  '">' +
                  content +
                  '</a>'
              }
              if (key === 'status') content = badge(row.status)
              return (
                '<td data-field="' +
                key +
                '" data-label="' +
                escape(labels[key]) +
                '">' +
                content +
                '</td>'
              )
            })
            .join('') +
          '</tr>',
      )
      .join('') ||
    '<tr><td colspan="' + columns.length + '" class="empty">검색 결과가 없습니다.</td></tr>'
  $('.paging').hidden = count <= 1
  $('[data-step="-1"]').disabled = currentPage === 1
  $('[data-step="1"]').disabled = currentPage >= count
  const start = Math.max(1, Math.min(count - 4, currentPage - 2))
  const pages = new Set([1])
  for (let i = start; i <= Math.min(start + 4, count); i++) pages.add(i)
  pages.add(count)
  let prev = 0
  $('#pages').innerHTML = [...pages]
    .map((i) => {
      const gap = i - prev > 1 ? '<span aria-hidden="true">…</span>' : ''
      prev = i
      const edge = i === 1 || i === count
      const kind =
        i === currentPage ? 'current' : edge ? 'edge' : Math.abs(i - currentPage) === 1 ? 'near' : 'far'
      const active = i === currentPage ? 'aria-current="page"' : ''
      return (
        gap +
        '<button type="button" class="' +
        kind +
        '" data-page="' +
        i +
        '" ' +
        active +
        '>' +
        i +
        '<span class="sr-only"> 페이지</span></button>'
      )
    })
    .join('')
}
