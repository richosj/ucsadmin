import { $, $$ } from './ui.js'

// 같은 HTML 트리를 데스크톱 좌측형, 상단형, 좁은 화면의 서랍형으로 표시한다.
export function setupNavigation(page, closePopups) {
  const narrow = matchMedia('(max-width: 900px)')
  const drawer = $('#sidebar')
  const menu = $('#menu-btn')
  const tree = $('.nav-tree')
  const switcher = $('.layout-switch')
  const mask = $('.scrim')
  const branches = $$('button[aria-controls]', tree)
  const roots = $$('.nav-tree > li > :first-child')
  const levelOne = branches.filter((el) => roots.includes(el))
  const isDashboard = ['index', 'top'].includes(page)
  const expanded = (button) => button.getAttribute('aria-expanded') === 'true'
  const branch = (button) => document.getElementById(button.getAttribute('aria-controls'))
  const visible = (root) => $$('a,button', root).filter((el) => el.getClientRects().length)
  const defaults = new Map(branches.map((b) => [b, expanded(b)]))
  let layout = isDashboard
    ? page === 'top'
      ? 'top'
      : 'side'
    : sessionStorage.getItem('ucs.layout') || 'side'
  let horizontal = false
  let dropdown = null
  let active

  // 고정 메뉴에서만 스크롤하고 작성 중인 본문 위치는 바꾸지 않는다.
  function reveal(item, container) {
    if (!item?.getClientRects().length) return
    const bounds = container.getBoundingClientRect()
    const rect = item.getBoundingClientRect()
    if (rect.top < bounds.top) container.scrollTop += rect.top - bounds.top - 12
    else if (rect.bottom > bounds.bottom) container.scrollTop += rect.bottom - bounds.bottom + 12
  }
  function expand(button, open) {
    button.setAttribute('aria-expanded', String(open))
    branch(button).hidden = !open
  }
  function closeDropdown(restore = false) {
    if (!dropdown) return
    const trigger = dropdown
    dropdown = null
    expand(trigger, false)
    mask.hidden = true
    if (restore) trigger.focus()
  }
  function toggle(button, open = !expanded(button)) {
    if (horizontal && levelOne.includes(button)) {
      closeDropdown()
      if (open) {
        dropdown = button
        mask.hidden = false
        closePopups()
        branch(button).scrollTop = 0
      }
    } else {
      sessionStorage.setItem('ucs.tree.' + branch(button).id, String(open))
    }
    expand(button, open)
    if (open && !(horizontal && levelOne.includes(button))) {
      const panel = horizontal ? button.closest('.nav-panel') : drawer
      const items = visible(branch(button))
      const last = items.at(-1)
      if (
        last &&
        last.getBoundingClientRect().bottom - button.getBoundingClientRect().top <
          panel.clientHeight - 24
      )
        reveal(last, panel)
      else reveal(items[0], panel)
    }
  }
  for (const button of branches) button.onclick = () => toggle(button)

  // 상세·수정 화면은 소속 목록을 강조한다. 필터 변경 시에도 현재 경로를 동기화한다.
  function selectCurrent() {
    const links = $$('[data-nav]', tree)
    const group = { member: 'members', notice: 'notices', inquiry: 'inquiries', admin: 'admins' }[
      page.split('-')[0]
    ]
    const route = group && !page.endsWith('-write') ? group : page
    const status = new URLSearchParams(location.search).get('status')
    const path = './' + route + '.html'
    const find = (href) => links.find((a) => a.getAttribute('href') === href)
    const next = (status && find(path + '?status=' + status)) || find(path)
    if (active === next) return
    active?.removeAttribute('aria-current')
    active = next
    active?.setAttribute('aria-current', 'page')
    for (const button of branches) {
      const current = !!active && branch(button).contains(active)
      button.classList.toggle('on-path', current)
      if (current && !(horizontal && levelOne.includes(button))) expand(button, true)
    }
  }
  document.addEventListener('ucs:filter', selectCurrent)

  function showDrawer(open) {
    const modal = narrow.matches && open
    const wasInside = drawer.contains(document.activeElement)
    for (const el of $$('.utilities, .mast, .skip, main')) el.inert = modal
    document.body.classList.toggle('drawer-open', modal)
    document.body.classList.toggle('collapsed', !open)
    mask.hidden = !modal
    drawer.inert = !open
    menu.setAttribute('aria-expanded', String(open))
    menu.setAttribute('aria-label', open ? '메뉴 접기' : '메뉴 열기')
    if (modal) {
      closePopups()
      const selected = active?.getClientRects().length ? active : $('.on-path', tree) || roots[0]
      selected.focus()
    } else if (!open && wasInside) menu.focus()
    else if (open && !horizontal) reveal(active, drawer)
  }
  function renderLayout() {
    closeDropdown()
    horizontal = layout === 'top' && !narrow.matches
    document.body.dataset.layout = layout
    document.body.classList.toggle('top-nav', horizontal)
    sessionStorage.setItem('ucs.layout', layout)
    for (const choice of $$('[data-layout-choice]'))
      choice.setAttribute('aria-pressed', String(choice.dataset.layoutChoice === layout))
    for (const home of $$('.brand, .crumbs a, [data-home]'))
      home.href = layout === 'top' ? './top.html' : './index.html'
    if (narrow.matches) $('nav', drawer).prepend(switcher)
    else $('.utilities').prepend(switcher)
    for (const button of branches) {
      const saved = sessionStorage.getItem('ucs.tree.' + branch(button).id)
      expand(
        button,
        !(horizontal && levelOne.includes(button)) &&
          (saved === null ? defaults.get(button) : saved === 'true'),
      )
    }
    active?.removeAttribute('aria-current')
    active = null
    selectCurrent()
    showDrawer(horizontal || (!narrow.matches && sessionStorage.getItem('ucs.collapsed') !== 'true'))
  }
  switcher.onclick = (event) => {
    const button = event.target.closest('[data-layout-choice]')
    if (!button || button.dataset.layoutChoice === layout) return
    layout = button.dataset.layoutChoice
    if (layout === 'side') sessionStorage.removeItem('ucs.collapsed')
    if (isDashboard) {
      location.assign(layout === 'top' ? './top.html' : './index.html')
      return
    }
    renderLayout()
    if (narrow.matches) showDrawer(true)
    else button.focus()
  }
  menu.onclick = () => {
    const open = drawer.inert
    showDrawer(open)
    if (!narrow.matches) sessionStorage.setItem('ucs.collapsed', String(!open))
  }
  mask.onclick = () => {
    if (dropdown) closeDropdown(true)
    else {
      showDrawer(false)
      menu.focus()
    }
  }
  narrow.onchange = renderLayout
  renderLayout()

  for (const name of ['click', 'focusin'])
    document.addEventListener(name, (event) => {
      if (dropdown && !dropdown.parentElement.contains(event.target) && !event.target.closest('dialog'))
        closeDropdown()
    })
  document.addEventListener('keydown', (event) => {
    if ($('dialog[open]')) return
    if (narrow.matches && !drawer.inert) {
      if (event.key === 'Tab') {
        const last = $('.logout')
        if (event.shiftKey && document.activeElement === menu) {
          event.preventDefault()
          last.focus()
        }
        if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          menu.focus()
        }
      }
      if (event.key === 'Escape') {
        showDrawer(false)
        menu.focus()
      }
    } else if (event.key === 'Escape' && dropdown) closeDropdown(true)
  })
  tree.addEventListener('keydown', (event) => {
    const item = event.target.closest('a,button')
    if (!item || event.altKey || event.ctrlKey || event.metaKey) return
    const key = event.key
    if (!['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(key)) return
    event.preventDefault()
    const mainRow = horizontal && roots.includes(item)
    const items = mainRow ? roots : visible(dropdown ? branch(dropdown) : tree)
    const i = items.indexOf(item)
    const isButton = branches.includes(item)
    if (key === 'Home' || key === 'End') return items.at(key === 'Home' ? 0 : -1).focus()
    if (mainRow) {
      if (key === 'ArrowLeft' || key === 'ArrowRight')
        return items[(i + (key === 'ArrowRight' ? 1 : -1) + items.length) % items.length].focus()
      if (isButton) {
        toggle(item, true)
        visible(branch(item))
          .at(key === 'ArrowDown' ? 0 : -1)
          ?.focus()
      }
      return
    }
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      const next = i + (key === 'ArrowDown' ? 1 : -1)
      if (next < 0 && dropdown) dropdown.focus()
      else items[next]?.focus()
    } else if (key === 'ArrowRight' && isButton) {
      if (!expanded(item)) toggle(item, true)
      else visible(branch(item))[0]?.focus()
    } else if (key === 'ArrowLeft') {
      if (isButton && expanded(item)) toggle(item, false)
      else item.parentElement.parentElement.closest('li')?.querySelector('button')?.focus()
    }
  })
}
