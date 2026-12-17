const hints = {
  before: '앞으로 이동',
  after: '뒤로 이동',
  inside: '하위에 추가',
  indent: '한 단계 들여쓰기',
  outdent: '한 단계 내어쓰기',
}

const nameOf = (row) => row.querySelector('.node-name').textContent.trim()

// 트리는 깊이 변경을 허용하고, 일반 목록은 항목의 앞뒤로만 이동한다.
export function setupDrag(container, { canMove, move, notify, tree = true }) {
  const scroller = tree ? container : document.scrollingElement
  let drag
  let frame
  let suppressClick = false

  function markTarget(row, position) {
    const { source, ghost } = drag
    const previous = drag.target
    if (previous) {
      delete previous.dataset.drop
      previous.classList.remove('drop-invalid')
    }
    drag.target = position ? row : null
    drag.position = position
    drag.error = ''
    let hint = '옮길 위치를 선택하세요'
    if (position) {
      drag.error = canMove(source.dataset.id, row.dataset.id, position)
      row.dataset.drop = position
      row.classList.toggle('drop-invalid', !!drag.error)
      hint = drag.error || (row === source ? hints[position] : nameOf(row) + ' ' + hints[position])
    }
    ghost.lastChild.textContent = hint
    ghost.classList.toggle('drop-invalid', !!drag.error)
  }

  function locate() {
    const { source, x, y, startX, ghost } = drag
    const dx = x - startX
    const bounds = source.getBoundingClientRect()
    let row = document.elementFromPoint(x, y)?.closest('[data-id]')
    let position
    // 왼쪽 가장자리의 손잡이는 내어쓰기를 할 때 목록 경계를 조금 넘어갈 수 있다.
    if (tree && y >= bounds.top && y < bounds.bottom && x >= bounds.left - 60 && x <= bounds.right) {
      row = source
      if (Math.abs(dx) >= 24) position = dx > 0 ? 'indent' : 'outdent'
    } else if (row && container.contains(row) && row !== source) {
      const rect = row.getBoundingClientRect()
      const ratio = (y - rect.top) / rect.height
      if (tree) position = ratio < 0.25 ? 'before' : ratio > 0.75 ? 'after' : 'inside'
      else position = ratio < 0.5 ? 'before' : 'after'
    }
    if (row !== drag.target || position !== drag.position) markTarget(row, position)
    const left = Math.max(8, Math.min(x + 14, innerWidth - ghost.offsetWidth - 8))
    const top = y > ghost.offsetHeight + 20 ? y - ghost.offsetHeight - 14 : y + 16
    ghost.style.transform = 'translate(' + left + 'px, ' + top + 'px)'
  }

  function autoScroll() {
    frame = null
    const { x, y, source } = drag
    const bounds = container.getBoundingClientRect()
    const header = tree
      ? 0
      : document.querySelector('.top-nav .sidebar, body:not(.top-nav) .topbar').getBoundingClientRect()
          .bottom
    const top = Math.max(header, bounds.top)
    const bottom = Math.min(innerHeight, bounds.bottom)
    if (x < bounds.left || x > bounds.right || y < top - 20 || y > bottom + 20) return
    if (drag.target === source) return
    const edge = Math.min(32, (bottom - top) / 4)
    const delta = Math.max(0, y - bottom + edge) - Math.max(0, top + edge - y)
    if (!delta) return
    const old = scroller.scrollTop
    scroller.scrollTop += Math.sign(delta) * Math.ceil(Math.abs(delta) / 4)
    if (old === scroller.scrollTop) return
    locate()
    frame = requestAnimationFrame(autoScroll)
  }

  function finish(commit = false) {
    if (!drag) return
    if (frame != null) cancelAnimationFrame(frame)
    frame = null
    if (commit && drag.ghost) locate()
    const { handle, pointerId, source, target, position, error, ghost } = drag
    drag = null
    if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId)
    if (!ghost) return
    document.body.classList.remove('menu-dragging')
    source.classList.remove('drag-source')
    ghost.remove()
    if (!target) return
    delete target.dataset.drop
    target.classList.remove('drop-invalid')
    if (!commit) return
    if (error) notify(error)
    else move(source.dataset.id, target.dataset.id, position)
  }

  container.addEventListener('pointerdown', (event) => {
    if (drag || !event.isPrimary || event.button !== 0) return
    suppressClick = false
    const handle = event.target.closest('.drag-handle')
    if (!handle || handle.disabled) return
    const source = handle.closest('[data-id]')
    if (!source) return
    const { pointerId, clientX: startX, clientY: startY } = event
    handle.setPointerCapture(pointerId)
    drag = { pointerId, handle, source, startX, startY }
  })
  container.addEventListener('pointermove', (event) => {
    if (drag?.pointerId !== event.pointerId) return
    const { clientX: x, clientY: y } = event
    if (!drag.ghost) {
      if (Math.hypot(x - drag.startX, y - drag.startY) < 6) return
      suppressClick = true
      document.body.classList.add('menu-dragging')
      drag.source.classList.add('drag-source')
      const ghost = document.createElement('div')
      ghost.className = 'menu-drag-ghost'
      ghost.setAttribute('aria-hidden', 'true')
      const name = document.createElement('strong')
      name.textContent = nameOf(drag.source)
      ghost.append(name, document.createElement('span'))
      document.body.append(ghost)
      drag.ghost = ghost
    }
    drag.x = x
    drag.y = y
    locate()
    if (frame == null) frame = requestAnimationFrame(autoScroll)
  })
  container.addEventListener('pointerup', (event) => {
    if (drag?.pointerId !== event.pointerId) return
    drag.x = event.clientX
    drag.y = event.clientY
    finish(true)
  })
  for (const type of ['pointercancel', 'lostpointercapture']) {
    container.addEventListener(type, (event) => {
      if (drag?.pointerId === event.pointerId) finish()
    })
  }
  container.addEventListener(
    'click',
    (event) => {
      if (!suppressClick || event.detail === 0) return
      suppressClick = false
      event.preventDefault()
      event.stopImmediatePropagation()
    },
    true,
  )
  document.addEventListener(
    'keydown',
    (event) => {
      if (!drag || event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      finish()
    },
    true,
  )
  window.addEventListener('blur', () => finish())
}
