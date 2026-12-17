export const $ = (selector, root = document) => root.querySelector(selector)
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)]
export const number = (n) => n.toLocaleString('ko-KR')
export const escape = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c],
  )

let toastTimer
export function toast(message) {
  const box = $('.toast')
  const dialog = $('dialog[open]')
  const parent = dialog || document.body
  if (box.parentElement !== parent) parent.append(box)
  box.textContent = message
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (box.textContent = ''), 4000)
}
export function confirmAction(message, button = '확인') {
  const dialog = $('#confirm')
  $('p', dialog).textContent = message
  $('[value="ok"]', dialog).textContent = button
  dialog.returnValue = ''
  dialog.showModal()
  return new Promise((resolve) =>
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok'), { once: true }),
  )
}
export function download(name, rows) {
  const csv = rows
    .map((row) =>
      row
        .map((value) => {
          const str = String(value ?? '').replaceAll('"', '""')
          return '"' + (/^\s*[=+\-@]/.test(str) ? "'" : '') + str + '"'
        })
        .join(','),
    )
    .join('\r\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
  link.download = name + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
export function badge(status) {
  const tone =
    {
      답변대기: 'warning',
      답변완료: 'primary',
      중요: 'danger',
      공개: 'success',
      '노출 중': 'success',
      예약: 'primary',
      정상: 'success',
      이용정지: 'danger',
    }[status] || 'gray'
  return '<span class="krds-badge small bg-light-' + tone + '">' + escape(status) + '</span>'
}
