import Quill from 'quill'
import 'quill/dist/quill.core.css'
import { $, $$, number, toast } from './ui.js'

const formats = [
  'header',
  'bold',
  'italic',
  'underline',
  'strike',
  'align',
  'list',
  'blockquote',
  'link',
]

function load(editor, row) {
  if (row?.delta) editor.setContents(row.delta)
  else editor.setText(row?.body || '')
  editor.history.clear()
}

export function renderArticle(row, element = $('#notice-body')) {
  const view = Quill.find(element) || new Quill(element, { readOnly: true, formats })
  load(view, row)
  view.root.setAttribute('role', 'group')
  view.root.setAttribute('aria-label', '본문')
}

export function createEditor(row, placeholder = '공지 내용을 입력하세요.') {
  const editor = new Quill('#rich-body', {
    formats,
    placeholder,
    modules: { history: { userOnly: true, delay: 600 } },
  })
  const root = editor.root
  root.setAttribute('role', 'textbox')
  root.setAttribute('aria-labelledby', 'body-label')
  root.setAttribute('aria-required', String(document.body.dataset.page !== 'guide'))
  root.setAttribute('aria-describedby', 'length input-error')
  // 본문에서도 Tab과 Shift+Tab은 다음/이전 컨트롤로 이동한다.
  root.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Tab') e.stopImmediatePropagation()
    },
    true,
  )
  root.setAttribute('aria-multiline', 'true')
  load(editor, row)

  function update() {
    const format = editor.getFormat(editor.getSelection() || { index: 0, length: 0 })
    const active = { ...format, [format.align || 'left']: true, [format.list]: true }
    $('#heading').value = format.header || ''
    for (const button of $$('[data-cmd]')) {
      const cmd = button.dataset.cmd
      if (!['undo', 'redo', 'clean'].includes(cmd))
        button.setAttribute('aria-pressed', String(!!active[cmd]))
    }
    $('#length').textContent = number(editor.getLength() - 1) + ' / 10,000자'
    $('#length').classList.toggle('required', editor.getLength() > 10001)
  }
  editor.on('editor-change', update)
  editor.on('text-change', () => {
    $('#input-error').hidden = true
    root.removeAttribute('aria-invalid')
  })
  update()

  // 도구 모음에서 본문으로 돌아갈 때 선택 영역을 유지한다.
  $('#heading').onchange = (e) => {
    const value = Number(e.target.value) || false
    editor.focus()
    editor.format('header', value, 'user')
    update()
  }
  let range
  const fields = $('#link-fields')
  const url = $('#url')
  const linkToggle = $('[data-cmd="link"]')
  linkToggle.setAttribute('aria-controls', 'link-fields')
  linkToggle.setAttribute('aria-expanded', 'false')
  fields.onkeydown = (e) => {
    if (e.key === 'Escape') closeLink()
  }
  const closeLink = () => {
    fields.hidden = true
    linkToggle.setAttribute('aria-expanded', 'false')
    if (range) editor.setSelection(range)
  }
  $('#close-link').onclick = closeLink
  $('#remove-link').onclick = () => {
    closeLink()
    editor.format('link', false, 'user')
    update()
  }
  $('#set-link').onclick = () => {
    const href = url.value.trim()
    if (!URL.canParse(href) || !['https:', 'http:'].includes(new URL(href).protocol)) {
      toast('http 또는 https로 시작하는 주소를 입력하세요.')
      return url.focus()
    }
    closeLink()
    if (range.length) editor.format('link', href, 'user')
    else {
      editor.insertText(range.index, href, { link: href }, 'user')
      editor.setSelection(range.index + href.length)
      editor.format('link', false, 'user')
    }
    update()
  }
  url.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      $('#set-link').click()
    }
  }
  for (const button of $$('[data-cmd]')) {
    button.onmousedown = (e) => e.preventDefault()
    button.onclick = () => {
      const cmd = button.dataset.cmd
      const sel = editor.getSelection(true)
      const fmt = editor.getFormat(sel)
      fields.hidden = true
      linkToggle.setAttribute('aria-expanded', 'false')
      if (cmd === 'undo' || cmd === 'redo') editor.history[cmd]()
      else if (cmd === 'clean') editor.removeFormat(sel.index, sel.length, 'user')
      else if (cmd === 'link') {
        range = sel
        url.value = fmt.link || ''
        fields.hidden = false
        linkToggle.setAttribute('aria-expanded', 'true')
        url.focus()
      } else if (['left', 'center', 'right'].includes(cmd))
        editor.format('align', cmd === 'left' ? false : cmd, 'user')
      else if (['bullet', 'ordered'].includes(cmd))
        editor.format('list', fmt.list === cmd ? false : cmd, 'user')
      else editor.format(cmd, !fmt[cmd], 'user')
      update()
    }
  }
  return editor
}
