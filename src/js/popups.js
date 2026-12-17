import { createElement, ChevronUp, ChevronDown, GripVertical } from 'lucide'
import { $, $$, badge, number, toast } from './ui.js'
import { canEdit, me, log } from './store.js'
import { getPopups, popupStatus, savePopup, watchMinute, reorderPopups } from './popup-store.js'
import { setupDrag } from './menu-drag.js'
import { bindDownloads } from './exports.js'
import { renderPaging } from './paging.js'

const form = $('#popup-search')
const { status, query } = form.elements
const size = $('#size')
const list = $('#popup-list')
const state = new URLSearchParams(location.search)
const images = []
const orderHelp = $('#order-help').textContent
const template = $('#popup-row').content.firstElementChild
for (const [name, icon] of [
  ['grip', GripVertical],
  ['up', ChevronUp],
  ['down', ChevronDown],
]) {
  $('[data-' + name + ']', template).append(
    createElement(icon, { class: 'lucide', 'aria-hidden': 'true' }),
  )
}
let rows = []
let results = []
let page = 1
let moving = false
const filtered = () => state.has('q') || state.has('status')
const format = (value) => value.replaceAll('-', '.').replace('T', ' ')

async function move(from, to) {
  if (!canEdit || moving || filtered() || from === to || from < 0 || to < 0 || to >= rows.length) return
  const next = rows.slice()
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  moving = true
  try {
    await reorderPopups(
      rows.map((r) => r.id),
      next.map((r) => r.id),
    )
    rows = next
    page = Math.floor(to / size.value) + 1
    render()
    const tr = $('[data-id="' + moved.id + '"]', list)
    const same = $(from > to ? '[data-up]' : '[data-down]', tr)
    const focus = same.disabled ? $('.order-arrows button:enabled', tr) : same
    focus?.focus({ preventScroll: true })
    tr.scrollIntoView({ block: 'nearest' })
    const message = moved.title + ' · ' + (from + 1) + '번 → ' + (to + 1) + '번'
    toast(message + '으로 이동했습니다.')
    log('메인 팝업 순서 변경', message)
  } catch (error) {
    toast(error.message)
  } finally {
    moving = false
  }
}

function setupOrder() {
  setupDrag(list, {
    tree: false,
    canMove: () => (moving ? '순서를 저장하고 있습니다.' : ''),
    notify: toast,
    move(source, target, position) {
      const from = rows.findIndex((r) => r.id === Number(source))
      const index = rows.findIndex((r) => r.id === Number(target))
      if (index < 0) return
      // 원본을 먼저 빼면 뒤쪽에 있던 목표 행은 한 칸씩 앞으로 당겨진다.
      move(from, index + Number(position === 'after') - Number(from < index))
    },
  })
}

function item(row) {
  const tr = template.cloneNode(true)
  tr.dataset.id = row.id
  const index = row.rank - 1
  $('[data-order]', tr).textContent = row.rank
  for (const [key, text, step] of [
    ['grip', '끌어서 순서 변경', 0],
    ['up', '위로 이동', -1],
    ['down', '아래로 이동', 1],
  ]) {
    const button = $('[data-' + key + ']', tr)
    button.hidden = !canEdit
    button.disabled = filtered() || rows.length < 2 || index + step < 0 || index + step >= rows.length
    button.id = key + '-' + row.id
    button.setAttribute('aria-label', row.title + ' ' + text)
    if (step) button.onclick = () => move(index, index + step)
  }
  const params = new URLSearchParams(state)
  params.set('id', row.id)
  const title = $('.popup-title', tr)
  title.href = $('[data-preview]', tr).href = './popup-read.html?' + params
  $('strong', title).textContent = row.title
  $('.popup-file', title).textContent = row.name
  const image = $('img', title)
  if (row.image instanceof Blob) {
    image.src = URL.createObjectURL(row.image)
    images.push(image.src)
  } else image.src = row.image
  $$('time', tr).forEach((time, i) => {
    const value = i ? row.end : row.start
    time.dateTime = value
    time.textContent = format(value)
  })
  $('.popup-status', tr).innerHTML = badge(row.status)
  $('[data-preview]', tr).setAttribute('aria-label', row.title + ' 미리보기')
  const edit = $('[data-modify]', tr)
  edit.hidden = !canEdit
  edit.href = './popup-edit.html?' + params
  edit.setAttribute('aria-label', row.title + ' 수정')
  const control = $('input', tr)
  control.id = 'expose-' + row.id
  control.checked = row.enabled
  control.disabled = !canEdit
  $('label', tr).htmlFor = control.id
  $('.switch-label', tr).textContent = row.enabled ? '노출' : '비노출'
  control.setAttribute('aria-label', row.title + ' 노출 설정')
  control.onchange = async () => {
    const focus = document.activeElement === control
    control.disabled = true
    try {
      const { status, rank, ...record } = row
      const saved = await savePopup({ ...record, enabled: control.checked })
      Object.assign(row, saved)
      log('메인 팝업 노출 설정', row.title + (row.enabled ? ' · 노출' : ' · 비노출'))
      render()
      if (focus) ($('#' + control.id) || $('.list-head h2')).focus({ preventScroll: true })
      toast('노출 설정을 변경했습니다. 현재 상태는 ' + popupStatus(row) + '입니다.')
    } catch (error) {
      control.checked = row.enabled
      control.disabled = false
      if (focus) control.focus()
      toast(error.message)
    }
  }
  return tr
}

function render() {
  const keyword = (state.get('q') || '').toLowerCase()
  const filter = state.get('status')
  $('#order-help').textContent = filtered()
    ? '검색 조건을 초기화하면 전체 목록에서 노출 순서를 변경할 수 있습니다.'
    : orderHelp
  results = rows.filter((row, index) => {
    row.rank = index + 1
    row.status = popupStatus(row)
    return (
      (!filter || row.status === filter) && (row.title + ' ' + row.name).toLowerCase().includes(keyword)
    )
  })
  const count = Math.ceil(results.length / size.value)
  page = Math.max(1, Math.min(page, count))
  const offset = (page - 1) * size.value
  if (page > 1) state.set('page', page)
  else state.delete('page')
  const suffix = state.size ? '?' + state : ''
  history.replaceState(null, '', location.pathname + suffix)
  $('#new').href = './popup-write.html' + suffix
  $('#total').textContent = number(results.length)
  $('#page-summary').textContent = count ? ', ' + page + '페이지' : ' 검색 결과가 없습니다.'
  $('#export').disabled = $('#excel').disabled = !results.length
  $('#popup-empty').hidden = !!results.length
  for (const url of images.splice(0)) URL.revokeObjectURL(url)
  list.replaceChildren(...results.slice(offset, offset + Number(size.value)).map(item))
  renderPaging(page, count, (next) => {
    page = next
    render()
  })
}

function search() {
  state.delete('status')
  state.delete('q')
  state.delete('size')
  if (status.value) state.set('status', status.value)
  if (query.value.trim()) state.set('q', query.value.trim())
  if (size.value !== '10') state.set('size', size.value)
  page = 1
  render()
}

async function init() {
  rows = await getPopups()
  if (canEdit) setupOrder()
  query.value = state.get('q') || ''
  status.value = state.get('status') || ''
  if (status.selectedIndex < 0) {
    status.selectedIndex = 0
    state.delete('status')
  }
  if (['10', '20', '50'].includes(state.get('size'))) size.value = state.get('size')
  page = parseInt(state.get('page'), 10) || 1
  form.onsubmit = (event) => {
    event.preventDefault()
    search()
  }
  form.onreset = () => setTimeout(search)
  size.onchange = status.onchange = search
  bindDownloads('메인 팝업', () => [
    [
      '노출 순서',
      '번호',
      '제목',
      '파일명',
      '노출 시작',
      '노출 종료',
      '현재 상태',
      '노출 설정',
      '연결 주소',
      '대체 텍스트',
    ],
    ...results.map((r) => [
      r.rank,
      r.id,
      r.title,
      r.name,
      format(r.start),
      format(r.end),
      popupStatus(r),
      r.enabled ? '노출' : '비노출',
      r.url,
      r.alt,
    ]),
  ])
  watchMinute(() => {
    if (list.children.length && !rows.some((row) => popupStatus(row) !== row.status)) return
    const active = list.contains(document.activeElement) ? document.activeElement : null
    render()
    if (active) {
      const next = active.id
        ? document.getElementById(active.id)
        : $$('a', list).find((a) => a.href === active.href && a.className === active.className)
      ;(next || $('.list-head h2')).focus({ preventScroll: true })
    }
  })
}
if (me)
  init().catch((error) => {
    $('#popup-empty').hidden = false
    $('#popup-empty').textContent = error.message
    $('#export').disabled = $('#excel').disabled = true
  })
