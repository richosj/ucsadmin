import { $, $$, badge, toast } from './ui.js'
import { read, save, current, me, canEdit, log } from './store.js'
import { now } from './seed.js'
import { createEditor, renderArticle } from './editor.js'
import { fileList, uploadField, saveFiles, removeFiles } from './notice-files.js'

const page = document.body.dataset.page
const params = new URLSearchParams(location.search)
const id = Number(params.get('id'))
const data = read('notices')
const original = page === 'notice-write' ? null : data.find((item) => item.id === id)
params.delete('id')
const list = './notices.html' + (params.size ? '?' + params : '')
function url(mode, id) {
  const dest = new URLSearchParams(params)
  dest.set('id', id)
  return './notice-' + mode + '.html?' + dest
}
function navigate(href, message) {
  sessionStorage.setItem('ucs.toast', message)
  location.replace(href)
}
function latest() {
  const user = current()
  if (!user || user.id !== me.id || user.role === '조회 전용') return
  const rows = read('notices')
  if (original && JSON.stringify(rows.find((n) => n.id === id)) !== JSON.stringify(original)) {
    toast('이 공지가 다른 화면에서 변경되었습니다. 목록에서 다시 확인해 주세요.')
    return
  }
  return rows
}

function article(item) {
  $('#notice-title').textContent = item.title
  $('#notice-status').innerHTML = badge(item.status)
  $('#notice-author').textContent = item.author
  $('#notice-date').textContent = item.date
  $('#notice-modified').hidden = !item.modified
  $('#notice-modified dd').textContent = item.modified || ''
  renderArticle(item)
  $('.notice-attachments').hidden = !item.files?.length
  fileList($('#downloads'), item.files || [])
}
function detail() {
  article(original)
  $('#edit-notice').href = url('edit', id)
  const index = data.indexOf(original)
  for (const [selector, other] of [
    ['#previous', data[index + 1]],
    ['#next', data[index - 1]],
  ]) {
    const link = $(selector)
    if (!other) link.hidden = true
    else {
      link.href = url('read', other.id)
      $('strong', link).textContent = other.title
    }
  }
  $('.adjacent').hidden = data.length < 2
  if (!canEdit) return
  const area = $('#delete-area')
  function deleting(show) {
    area.hidden = !show
    $('#delete-notice').setAttribute('aria-expanded', String(show))
    $(show ? '#cancel-delete' : '#delete-notice').focus()
  }
  $('#delete-notice').onclick = () => deleting(area.hidden)
  $('#cancel-delete').onclick = () => deleting(false)
  $('#confirm-delete').onclick = async () => {
    const rows = latest()
    if (!rows) return
    $('#confirm-delete').disabled = true
    save(
      'notices',
      rows.filter((n) => n.id !== id),
    )
    log('공지사항 삭제', original.title)
    try {
      await removeFiles(original.files || [])
    } catch {
      return navigate(list, '공지는 삭제했지만 첨부파일 정리에 실패했습니다.')
    }
    navigate(list, '공지사항을 삭제했습니다.')
  }
}
function writeForm() {
  const form = $('#notice-form')
  const editor = createEditor(original)
  const title = $('#subject')
  const status = $('#notice-type')
  const files = [...(original?.files || [])]
  uploadField(files)
  if (original) {
    status.value = original.status
    title.value = original.title
    $('#save-notice').textContent = '수정 저장'
    $('#cancel').href = url('read', id)
  } else $('#cancel').href = list
  const draft = () => ({
    title: title.value.trim(),
    status: status.value,
    author: original?.author || me.name,
    date: original?.date || now().slice(0, 10),
    body: editor.getText().trim(),
    delta: editor.getContents().ops,
    files,
    ...(original ? { modified: now() } : {}),
  })
  const pageTitle = $('h1').textContent
  $('#preview').onclick = () => {
    const item = draft()
    article({ ...item, title: item.title || '제목 없음' })
    form.hidden = true
    $('#preview-area').hidden = false
    $('h1').textContent = '공지사항 미리보기'
    $('h1').tabIndex = -1
    $('h1').focus()
    window.scrollTo(0, 0)
  }
  $('#return-edit').onclick = () => {
    $('#preview-area').hidden = true
    form.hidden = false
    $('h1').textContent = pageTitle
    editor.focus()
  }
  title.oninput = () => title.setCustomValidity('')
  form.onsubmit = async (e) => {
    e.preventDefault()
    const item = draft()
    if (!item.title) {
      title.setCustomValidity('제목을 입력하세요.')
      return title.reportValidity()
    }
    if (!item.body || editor.getLength() > 10001) {
      const error = $('#input-error')
      error.textContent = !item.body ? '내용을 입력하세요.' : '본문은 10,000자까지 입력할 수 있습니다.'
      error.hidden = false
      editor.root.setAttribute('aria-invalid', 'true')
      return editor.focus()
    }
    const button = $('#save-notice')
    if (button.disabled) return
    button.disabled = true
    let committed = false
    try {
      await saveFiles(files)
      const rows = latest()
      if (!rows) return
      const nextId = Math.max(read('lastNoticeId') || 0, rows[0]?.id || 0) + 1
      item.id = original?.id || nextId
      item.files = files.map(({ key, name, size }) => ({ key, name, size }))
      if (original) rows[rows.findIndex((row) => row.id === id)] = item
      else {
        save('lastNoticeId', nextId)
        rows.unshift(item)
      }
      save('notices', rows)
      committed = true
      const action = original ? '수정' : '등록'
      log('공지사항 ' + action, item.title)
      const removed = (original?.files || []).filter((old) => !files.some((f) => f.key === old.key))
      await removeFiles(removed)
      navigate(url('read', item.id), '공지사항을 ' + action + '했습니다.')
    } catch (error) {
      console.error(error)
      if (committed) navigate(url('read', item.id), '본문은 저장했지만 후속 처리에 실패했습니다.')
      else toast('저장하지 못했습니다. 브라우저 저장 공간을 확인하세요.')
    } finally {
      if (!committed) removeFiles(files.filter((f) => f.blob)).catch(console.error)
      button.disabled = false
    }
  }
}

if (me) {
  $$('[data-list]').forEach((link) => (link.href = list))
  if (page !== 'notice-write' && !original) navigate(list, '해당 공지사항을 찾을 수 없습니다.')
  else if (page === 'notice-read') detail()
  else if (!canEdit) navigate(original ? url('read', id) : list, '작성 권한이 없습니다.')
  else writeForm()
}
