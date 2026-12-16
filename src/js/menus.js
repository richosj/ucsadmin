import {
  createElement,
  ArrowUp,
  ArrowDown,
  IndentIncrease,
  IndentDecrease,
  GripVertical,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FileText,
  Link2,
  Plus,
  LockKeyhole,
  EyeOff,
} from 'lucide'
import { $, $$, escape, confirmAction, toast } from './ui.js'
import { me, isSuper } from './store.js'
import {
  loadMenus,
  safeUrl,
  roles,
  flatten,
  planMove,
  destinationError,
  maxDepth,
  height,
} from './portal-model.js'
import { setupDrag } from './menu-drag.js'

const icon = (shape) =>
  createElement(shape, { class: 'lucide', 'aria-hidden': 'true', 'stroke-width': 1.8 }).outerHTML
const symbols = {
  group: icon(Folder),
  page: icon(FileText),
  link: icon(Link2),
  open: icon(FolderOpen),
  handle: icon(GripVertical),
  up: icon(ChevronDown),
  right: icon(ChevronRight),
  add: icon(Plus),
  hidden: icon(EyeOff),
  lock: icon(LockKeyhole),
}
const rights = { visible: '노출', access: '조회', create: '등록', update: '수정', remove: '삭제' }
const fields = Object.keys(rights)
const tree = $('#menu-tree')
const form = $('#menu-form')
const title = $('#menu-name')
const parent = $('#menu-parent')
const type = $('#menu-type')
const enabled = $('#menu-enabled')
const error = $('#menu-error')
const mobile = matchMedia('(max-width: 1050px)')

if (isSuper) initialize()
else if (me) location.replace('./index.html')

function initialize() {
  let menus = loadMenus()
  let rows = flatten(menus)
  let selected = rows[0]?.node.id
  let adding = false
  let dirty = false
  let undo
  let conflict = false
  const icons = {
    'arrow-up': ArrowUp,
    'arrow-down': ArrowDown,
    'indent-increase': IndentIncrease,
    'indent-decrease': IndentDecrease,
  }
  for (const el of document.querySelectorAll('[data-symbol]'))
    el.outerHTML = icon(icons[el.dataset.symbol])
  const closed = new Set(rows.filter((r) => r.depth > 1).map((r) => r.node.id))
  const find = (id) => rows.find((r) => r.node.id === id)
  const selectedRow = () => find(selected)
  const roleInputs = (key) => $$('input[name="' + key + '"]', form)
  const permissions = (key) =>
    roleInputs(key)
      .filter((el) => el.checked)
      .map((el) => el.value)
  const draftWarning = '작성 중인 내용을 먼저 저장하거나 취소하세요.'
  function allowed() {
    if (conflict || JSON.stringify(loadMenus()) !== JSON.stringify(menus)) {
      conflict = true
      $('#menu-conflict').hidden = false
      toast('다른 탭에서 변경된 메뉴를 불러온 후 다시 시도하세요.')
      return false
    }
    return true
  }
  function persist(next, id, action, label, remember = true) {
    if (!allowed()) return
    try {
      localStorage.setItem('ucs.demo.portalMenus', JSON.stringify(next))
    } catch {
      toast('브라우저 저장 공간이 부족합니다. 메뉴를 저장하지 못했습니다.')
      return
    }
    undo = remember ? { menus, selected, label } : null
    menus = next
    rows = flatten(menus)
    selected = id
    edit(selected)
    toast(label + ' 메뉴 ' + action + ' 완료')
    return true
  }

  function revealSelected() {
    const item = $('.menu-node.selected', tree)
    if (!item) return
    const box = tree.getBoundingClientRect(),
      rect = item.getBoundingClientRect()
    if (rect.top < box.top || rect.bottom > box.bottom)
      tree.scrollTop += rect.top - box.top - tree.clientHeight / 2 + rect.height / 2
  }
  function draw() {
    const hidden = closed
    const list = rows.filter((r) => !r.ancestors.some((a) => hidden.has(a.id)))
    $('#menu-count').textContent = rows.length
    tree.innerHTML =
      list
        .map(({ node, depth, ancestors }) => {
          const { name, id, children } = node
          const branch = children.length > 0
          const active = !adding && selected === id
          const open = branch && !hidden.has(id)
          const off = !node.enabled || ancestors.some((n) => !n.enabled)
          const shown = node.visible.filter((role) =>
            ancestors.every((ancestor) => ancestor.visible.includes(role)),
          )
          const flag = off
            ? '<span class="node-off">중지</span>'
            : !shown.length
              ? '<span class="node-access" title="전체 숨김">' +
                symbols.hidden +
                '<span class="sr-only">전체 숨김</span></span>'
              : shown.length < roles.length
                ? '<span class="node-access" title="일부 권한만 노출">' +
                  symbols.lock +
                  '<span class="sr-only">일부 권한만 노출</span></span>'
                : ''
          const label = escape(name)
          return (
            '<div class="menu-node' +
            (active ? ' selected' : '') +
            '" data-id="' +
            escape(id) +
            '" data-depth="' +
            depth +
            '" style="--depth:' +
            depth +
            '">' +
            '<button type="button" class="drag-handle" tabindex="-1" title="끌어서 이동" aria-label="' +
            label +
            ' 이동 손잡이">' +
            symbols.handle +
            '</button>' +
            (branch
              ? '<button type="button" class="node-fold" aria-expanded="' +
                open +
                '" aria-label="' +
                label +
                ' 하위 메뉴">' +
                (open ? symbols.up : symbols.right) +
                '</button>'
              : '<span class="fold-space"></span>') +
            '<button type="button" class="node-pick" aria-pressed="' +
            active +
            '" title="' +
            label +
            '">' +
            (open && node.type === 'group' ? symbols.open : symbols[node.type]) +
            '<span class="node-name">' +
            label +
            '</span><span class="sr-only"> ' +
            depth +
            '단계</span></button>' +
            flag +
            (depth < maxDepth
              ? '<button type="button" class="node-add" aria-label="' +
                label +
                ' 하위 추가" title="하위 메뉴 추가">' +
                symbols.add +
                '</button>'
              : '') +
            '</div>'
          )
        })
        .join('') || '<p class="empty">등록된 메뉴가 없습니다.</p>'
    $('#undo-menu').disabled = !undo
    for (const button of $$('[data-move]')) {
      const problem = adding
        ? '등록 후 이동할 수 있습니다.'
        : planMove(menus, selected, selected, button.dataset.move).error
      button.disabled = !!problem
      button.title = problem || button.textContent
    }
  }

  function edit(id, create = false, parentId = '') {
    selected = id
    adding = create
    dirty = false
    error.hidden = true
    const row = selectedRow()
    const original = create ? null : row?.node
    const empty = !original && !create
    $('#menu-empty').hidden = !empty
    form.hidden = empty
    $('#menu-heading').textContent = adding ? '메뉴 추가' : '메뉴 설정'
    $('#add-child').hidden = empty || adding || row.depth >= maxDepth
    $('#delete-menu').hidden = adding
    $('#save-menu').textContent = adding ? '등록' : '저장'
    for (const ancestor of row?.ancestors || []) closed.delete(ancestor.id)
    draw()
    revealSelected()
    if (empty) return
    form.reset()
    title.value = original?.name || ''
    enabled.checked = original?.enabled ?? true
    type.value = original?.type || 'group'
    $('#menu-url').value = original?.url || ''
    $('#menu-tab').checked = original?.newTab || false
    const size = original ? height(original) : 1
    parent.replaceChildren(new Option('최상위', ''))
    for (const r of rows) {
      if (
        r.depth + size > maxDepth ||
        (original && (r.node === original || r.ancestors.includes(original)))
      )
        continue
      parent.add(new Option([...r.ancestors, r.node].map((n) => n.name).join(' 〉 '), r.node.id))
    }
    parent.value = adding ? parentId : row.parent?.id || ''
    $('#cascade-field').hidden = !original?.children.length
    const defaults = original || find(parent.value)?.node
    for (const key of fields)
      for (const input of roleInputs(key))
        input.checked = defaults
          ? defaults[key].includes(input.value)
          : ['visible', 'access'].includes(key)
    updatePolicy()
  }

  function updatePolicy() {
    const p = find(parent.value)
    const path = p ? [...p.ancestors, p.node] : []
    $('#menu-level').textContent = path.length + 1 + '단계'
    $('#url-field').hidden = type.value === 'group'
    $('#menu-url').required = type.value !== 'group'
    $('#enabled-text').textContent = enabled.checked ? '사용' : '사용 중지'
    for (const key of fields) {
      const count = permissions(key).length
      $('#all-' + key).checked = count === roles.length
      $('#all-' + key).indeterminate = count > 0 && count < roles.length
    }
    const shown = permissions('visible').filter((role) =>
      path.every((node) => node.visible.includes(role)),
    )
    $('#policy-hint').textContent =
      !enabled.checked || path.some((node) => !node.enabled)
        ? '사용 중지된 메뉴와 하위 메뉴는 노출되지 않습니다.'
        : '노출 대상 · ' +
          (shown.length ? shown.join(', ') : '없음') +
          (shown.length < permissions('visible').length ? ' (상위 메뉴 제한 적용)' : '')
  }

  function start(parentId) {
    if (dirty) return toast(draftWarning)
    edit(selected, true, parentId)
    title.focus()
    if (mobile.matches) $('#menu-detail').scrollIntoView({ block: 'start' })
  }
  function move(id, target, position) {
    if (dirty || adding) return toast(draftWarning)
    const next = structuredClone(menus)
    const plan = planMove(next, id, target, position)
    if (plan.error) return toast(plan.error)
    plan.apply()
    const label = find(id).node.name
    if (persist(next, id, '이동', label)) $('.selected .node-pick', tree)?.focus({ preventScroll: true })
  }

  $('#policy-heading').innerHTML =
    '<tr><th scope="col">회원 유형</th>' +
    fields.map((key) => '<th scope="col" id="col-' + key + '">' + rights[key] + '</th>').join('') +
    '</tr>'
  $('#role-rows').innerHTML = ['전체', ...roles]
    .map(
      (role, index) =>
        '<tr><th scope="row">' +
        role +
        '</th>' +
        fields
          .map(
            (key) =>
              '<td><div class="krds-form-check"><input type="checkbox" ' +
              (index
                ? 'name="' + key + '" id="' + key + '-' + (index - 1) + '" value="' + role + '"'
                : 'id="all-' + key + '"') +
              '><label for="' +
              (index ? key + '-' + (index - 1) : 'all-' + key) +
              '"><span class="sr-only">' +
              role +
              ' ' +
              rights[key] +
              '</span></label></div></td>',
          )
          .join('') +
        '</tr>',
    )
    .join('')
  tree.onclick = (e) => {
    const button = e.target.closest('button')
    if (!button) return
    const { id } = button.closest('.menu-node').dataset
    if (button.matches('.node-fold')) {
      const hidden = closed
      if (hidden.has(id)) hidden.delete(id)
      else hidden.add(id)
      draw()
      $('[data-id="' + id + '"] .node-fold', tree)?.focus({ preventScroll: true })
    } else if (button.matches('.node-add')) start(id)
    else if (dirty) toast(draftWarning)
    else {
      edit(id)
      if (mobile.matches) {
        $('#menu-detail').scrollIntoView({ block: 'start' })
        $('#menu-heading').focus({ preventScroll: true })
      } else $('.selected .node-pick', tree)?.focus({ preventScroll: true })
    }
  }
  $('#expand-all').onclick = () => {
    closed.clear()
    draw()
  }
  $('#collapse-all').onclick = () => {
    for (const { node } of rows) if (node.children.length) closed.add(node.id)
    draw()
  }
  $('#add-root').onclick = $('#first-menu').onclick = () => start('')
  $('#add-child').onclick = () => start(selected)
  $('#cancel-menu').onclick = () => {
    edit(selected)
    if (mobile.matches) tree.scrollIntoView({ block: 'center' })
  }
  $('#undo-menu').onclick = () => {
    if (dirty || adding) return toast(draftWarning)
    if (undo) persist(undo.menus, undo.selected, '되돌리기', undo.label, false)
  }
  for (const b of $$('[data-move]')) b.onclick = () => move(selected, selected, b.dataset.move)
  setupDrag(tree, {
    canMove: (...args) => (dirty || adding ? draftWarning : planMove(menus, ...args).error || ''),
    move,
    notify: toast,
  })

  form.oninput = () => {
    dirty = true
    error.hidden = true
  }
  form.onchange = (event) => {
    const target = event.target
    dirty = true
    for (const key of fields)
      if (target.id === 'all-' + key) for (const input of roleInputs(key)) input.checked = target.checked
    if (target.name === 'access' || target.id === 'all-access') {
      for (const [i, input] of roleInputs('access').entries())
        if (!input.checked) for (const key of fields) $('#' + key + '-' + i).checked = false
    } else if (target.type === 'checkbox') {
      for (const key of fields)
        for (const [i, input] of roleInputs(key).entries())
          if (input.checked) $('#access-' + i).checked = true
    }
    updatePolicy()
  }
  function invalid(element, message) {
    error.textContent = message
    error.hidden = false
    element.focus()
  }
  form.onsubmit = async (event) => {
    event.preventDefault()
    const next = structuredClone(menus)
    const all = flatten(next)
    const old = adding ? null : all.find((r) => r.node.id === selected)
    const p = all.find((r) => r.node.id === parent.value)
    const siblings = p ? p.node.children : next
    const node = old?.node || { id: crypto.randomUUID(), children: [] }
    if (!title.value.trim()) return invalid(title, '메뉴 이름을 입력하세요.')
    const url = $('#menu-url').value.trim()
    if (type.value !== 'group' && !safeUrl(url))
      return invalid($('#menu-url'), '올바른 웹 주소 또는 사이트 내부 경로를 입력하세요.')
    Object.assign(node, {
      name: title.value.trim(),
      enabled: enabled.checked,
      type: type.value,
      url: type.value === 'group' ? '' : url,
      newTab: type.value !== 'group' && $('#menu-tab').checked,
      ...Object.fromEntries(fields.map((key) => [key, permissions(key)])),
    })
    const problem = destinationError(node, p, siblings)
    if (problem) return invalid(title, problem)
    if (old?.siblings !== siblings) {
      if (old) old.siblings.splice(old.index, 1)
      siblings.push(node)
    }
    if ($('#cascade').checked && node.children.length) {
      const children = flatten(node.children)
      if (
        !(await confirmAction(
          '하위 메뉴 ' + children.length + '개의 기존 권한을 같은 설정으로 변경하시겠습니까?',
          '적용',
        ))
      )
        return
      for (const child of children) for (const key of fields) child.node[key] = [...node[key]]
    }
    if (persist(next, node.id, adding ? '등록' : '수정', node.name))
      $('#menu-heading').focus({ preventScroll: true })
  }
  $('#delete-menu').onclick = async () => {
    const row = selectedRow()
    const count = flatten(row.node.children).length
    if (
      !(await confirmAction(
        '‘' +
          row.node.name +
          '’' +
          (count ? ' 및 하위 메뉴 ' + count + '개를' : ' 메뉴를') +
          ' 삭제하시겠습니까?',
        '삭제',
      ))
    )
      return
    const next = structuredClone(menus)
    const copy = flatten(next).find((r) => r.node.id === selected)
    copy.siblings.splice(copy.index, 1)
    const follow = copy.siblings[copy.index] || copy.siblings.at(-1) || copy.parent
    if (persist(next, follow?.id, '삭제', row.node.name))
      ($('#menu-empty').hidden ? $('#menu-heading') : $('#first-menu')).focus()
  }
  window.addEventListener('storage', (e) => {
    if (e.key === 'ucs.demo.portalMenus') {
      conflict = true
      $('#menu-conflict').hidden = false
    }
  })
  $('#reload-menus').onclick = async () => {
    if (
      !dirty ||
      (await confirmAction('저장하지 않은 변경을 버리고 최신 메뉴를 불러오시겠습니까?', '불러오기'))
    ) {
      dirty = false
      location.reload()
    }
  }
  window.addEventListener('beforeunload', (event) => {
    if (dirty) {
      event.preventDefault()
      event.returnValue = true
    }
  })
  edit(selected)
}
