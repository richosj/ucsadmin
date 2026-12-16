import { $, $$, toast, badge } from './ui.js'
import { me, isSuper, canEdit, current, digest, read, save, log } from './store.js'
import { now } from './seed.js'

const [kind, mode] = document.body.dataset.page.split('-')
const table = { member: 'members', admin: 'admins', inquiry: 'inquiries' }[kind]
const label = { member: '회원', admin: '관리자', inquiry: '문의' }[kind]
const params = new URLSearchParams(location.search)
const id = Number(params.get('id'))
params.delete('id')
const suffix = params.size ? '?' + params : ''
const list = './' + table + '.html' + suffix
const detail = (id, action = 'read') => {
  const query = new URLSearchParams(params)
  query.set('id', id)
  return './' + kind + '-' + action + '.html?' + query
}

function go(url, message) {
  sessionStorage.setItem('ucs.toast', message)
  location.replace(url)
}

if (me && (kind !== 'admin' || isSuper)) initialize()

async function initialize() {
  const selected = mode === 'write' ? null : read(table).find((item) => item.id === id)
  if (!selected && mode !== 'write') return go(list, '해당 항목을 찾을 수 없습니다.')
  if (mode !== 'read' && !canEdit) return go(list, '작성 권한이 없습니다.')
  const fixed = kind === 'admin' && selected?.id === 1
  const self = kind === 'admin' && selected?.id === me.id
  const inquiry = kind === 'inquiry'
  $$('[data-list]').forEach((a) => (a.href = list))
  if (selected) {
    $$('[data-field]').forEach((el) => (el.textContent = selected[el.dataset.field]))
    if ($('#status')) $('#status').innerHTML = badge(selected.status)
  }
  function latest() {
    const user = current()
    if (
      !user ||
      user.id !== me.id ||
      user.role === '조회 전용' ||
      (kind === 'admin' && user.role !== '최고관리자')
    ) {
      go(list, '로그인 상태와 권한을 확인하세요.')
      return
    }
    const rows = read(table)
    if (selected && JSON.stringify(rows.find((r) => r.id === id)) !== JSON.stringify(selected)) {
      toast('다른 화면에서 변경된 항목입니다. 목록에서 다시 확인해 주세요.')
      return
    }
    return rows
  }
  if (mode === 'read') {
    $('#edit').href = detail(id, inquiry ? 'reply' : 'edit')
    if (inquiry) {
      $('#edit span').textContent = selected.reply ? '답변 수정' : '답변 등록'
      $('#reply-meta').textContent = [selected.respondent, selected.repliedAt]
        .filter(Boolean)
        .join(' · ')
      if (selected.replyDelta) {
        const { renderArticle } = await import('./editor.js')
        renderArticle({ delta: selected.replyDelta }, $('#answer'))
      } else $('#answer').textContent = selected.reply || '등록된 답변이 없습니다.'
    }
    if (self || fixed || !canEdit) {
      $('#delete').hidden = true
      return
    }
    function showConfirm(open) {
      $('#delete-area').hidden = !open
      $('#delete').setAttribute('aria-expanded', String(open))
      $(open ? '#cancel-delete' : '#delete').focus()
    }
    $('#delete').onclick = () => showConfirm($('#delete-area').hidden)
    $('#cancel-delete').onclick = () => showConfirm(false)
    $('#confirm-delete').onclick = () => {
      const rows = latest()
      if (!rows) return
      save(
        table,
        rows.filter((item) => item.id !== id),
      )
      log(label + ' 삭제', selected.name || selected.title)
      go(list, '삭제되었습니다.')
    }
    return
  }
  const form = $('#record-form')
  $('#cancel').href = selected ? detail(id) : list
  const submit = $('#save')
  const action = selected ? '수정' : '등록'
  submit.textContent = inquiry
    ? selected.reply
      ? '답변 수정'
      : '답변 등록'
    : selected
      ? '수정 저장'
      : '등록'
  let editor
  if (inquiry) {
    submit.disabled = true
    const { createEditor } = await import('./editor.js')
    editor = createEditor(
      { delta: selected.replyDelta, body: selected.reply },
      '문의에 대한 답변을 입력하세요.',
    )
    submit.disabled = false
  } else if (selected) {
    for (const input of $$('input, select', form)) {
      const key = input.name
      if (key === 'password') {
        input.required = false
        $('#password-title').textContent = '비밀번호 (선택)'
        $('#password-hint').textContent = '변경할 때만 8~64자로 입력하세요.'
        input.closest('label').hidden = fixed
        input.disabled = fixed
      } else {
        input.value = selected[key]
        input.disabled = (fixed || self) && ['login', 'role', 'status'].includes(key)
      }
    }
    if (fixed) $('#protected').hidden = false
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (submit.disabled) return
    const changes = Object.fromEntries(new FormData(form))
    for (const key in changes) {
      if (key === 'password') continue
      changes[key] = changes[key].trim()
      if (!changes[key]) {
        form.elements[key].focus()
        return toast('빈칸을 입력해 주세요.')
      }
    }
    if (inquiry) {
      const reply = editor.getText().trim()
      if (!reply || editor.getLength() > 10001) {
        $('#input-error').textContent = '답변을 1자 이상 10,000자 이하로 입력하세요.'
        $('#input-error').hidden = false
        editor.root.setAttribute('aria-invalid', 'true')
        return editor.focus()
      }
      Object.assign(changes, {
        reply,
        replyDelta: editor.getContents().ops,
        respondent: me.name,
        repliedAt: now(),
        status: '답변완료',
      })
    }
    submit.disabled = true
    try {
      if (changes.password) changes.passwordHash = await digest(changes.password)
      delete changes.password
      const rows = latest()
      if (!rows) return
      const lastIdKey = table + 'LastId'
      const row = selected
        ? { ...selected, ...changes }
        : {
            id: Math.max(read(lastIdKey) || 0, rows[0]?.id || 0) + 1,
            date: now().slice(0, 10),
            ...changes,
          }
      if (
        row.login &&
        rows.some((r) => r.id !== row.id && r.login.toLowerCase() === row.login.toLowerCase())
      ) {
        form.elements.login.focus()
        return toast('이미 사용 중인 아이디입니다.')
      }
      if (selected) rows[rows.findIndex((r) => r.id === id)] = row
      else {
        save(lastIdKey, row.id)
        rows.unshift(row)
      }
      save(table, rows)
      const task = inquiry ? submit.textContent : action
      log(label + ' ' + task, row.name || row.title)
      go(detail(row.id), task + '되었습니다.')
    } catch (error) {
      console.error(error)
      toast('저장하지 못했습니다. 브라우저 저장 공간과 접속 환경을 확인해 주세요.')
    } finally {
      submit.disabled = false
    }
  }
}
