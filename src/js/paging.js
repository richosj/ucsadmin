import { $ } from './ui.js'

export function renderPaging(currentPage, count, onChange) {
  $('.paging').onclick = (e) => {
    const button = e.target.closest('button')
    if (!button) return
    const next = button.dataset.page
      ? Number(button.dataset.page)
      : currentPage + Number(button.dataset.step)
    onChange(next)
    $('.list-head h2').focus({ preventScroll: true })
    $('.list-panel').scrollIntoView({ block: 'start' })
  }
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
