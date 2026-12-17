import { $, $$, badge, toast } from './ui.js'
import { canEdit, log, me } from './store.js'
import {
  localMinute,
  popupStatus,
  getPopup,
  savePopup,
  deletePopup,
  watchMinute,
} from './popup-store.js'
import { safeUrl } from './portal-model.js'

const page = document.body.dataset.page
const params = new URLSearchParams(location.search)
const id = Number(params.get('id'))
params.delete('id')
const list = './popups.html' + (params.size ? '?' + params : '')
function url(mode, key) {
  const to = new URLSearchParams(params)
  to.set('id', key)
  return './popup-' + mode + '.html?' + to
}
function navigate(href, message) {
  sessionStorage.setItem('ucs.toast', message)
  location.replace(href)
}

const image = $('#preview-image')
let objectURL
function showImage(file) {
  if (objectURL) URL.revokeObjectURL(objectURL)
  $('#preview-blank').hidden = !!file
  image.hidden = !file
  $('#image-meta').textContent = ''
  if (!file) {
    image.removeAttribute('src')
    return
  }
  image.onload = () => {
    $('#image-meta').textContent =
      image.naturalWidth +
      ' × ' +
      image.naturalHeight +
      ' px' +
      (file instanceof Blob ? ' · ' + Math.ceil(file.size / 1024).toLocaleString() + ' KB' : '')
  }
  image.onerror = () => {
    image.hidden = true
    $('#image-meta').textContent = '이미지를 불러올 수 없습니다.'
  }
  image.src = file instanceof Blob ? (objectURL = URL.createObjectURL(file)) : file
}

function showStatus(record) {
  const { start, end } = record
  const status = start && end && start < end ? popupStatus(record) : '기간 확인'
  const message = {
    예약: start.replace('T', ' ') + '부터 노출됩니다.',
    '노출 중': end.replace('T', ' ') + '까지 노출됩니다.',
    종료: '설정한 노출 기간이 끝났습니다.',
    비노출: '기간에 관계없이 숨김 처리됩니다.',
    '기간 확인': '시작과 종료 일시를 확인하세요.',
  }[status]
  if ($('#preview-status').textContent !== status) $('#preview-status').innerHTML = badge(status)
  $('#preview-message').textContent = message
}

function detail(record) {
  $('#popup-title').textContent = record.title
  $('#popup-enabled').textContent = record.enabled ? '노출' : '비노출'
  $('#popup-start').textContent = record.start.replace('T', ' ')
  $('#popup-end').textContent = record.end.replace('T', ' ')
  $('#selected-image').textContent = record.name
  image.alt = $('#popup-alt').textContent = record.alt
  $('#popup-url').textContent = record.url || '연결 없음'
  showImage(record.image)
  watchMinute(() => showStatus(record))
  if (!canEdit) return
  $('#edit-popup').href = url('edit', record.id)
  const area = $('#delete-area')
  function confirm(show) {
    area.hidden = !show
    $('#delete-popup').setAttribute('aria-expanded', String(show))
    $(show ? '#cancel-delete' : '#delete-popup').focus()
  }
  $('#delete-popup').onclick = () => confirm(area.hidden)
  $('#cancel-delete').onclick = () => confirm(false)
  $('#confirm-delete').onclick = async (event) => {
    const button = event.currentTarget
    button.disabled = true
    try {
      await deletePopup(record)
      log('메인 팝업 삭제', record.title)
      navigate(list, '메인 팝업을 삭제했습니다.')
    } catch (error) {
      button.disabled = false
      toast(error.message)
    }
  }
}

function editor(record) {
  const form = $('#popup-form')
  const fields = form.elements
  const input = $('#popup-upload')
  const submit = $('#save-popup')
  const error = $('#popup-error')
  const remove = $('#remove-image')
  let file = record?.image
  let name = record?.name
  let pending = 0
  function preview() {
    image.alt = fields.alt.value.trim()
    $('#enabled-help').textContent = fields.enabled.checked
      ? '설정한 기간에만 노출됩니다.'
      : '기간에 관계없이 비노출 상태로 저장됩니다.'
    showStatus({ start: fields.start.value, end: fields.end.value, enabled: fields.enabled.checked })
  }
  function setImage(blob, filename) {
    file = blob
    name = filename
    input.setAttribute('aria-required', String(!file))
    remove.hidden = !file
    $('#selected-image').textContent = name || '이미지를 끌어 놓거나 선택하세요.'
    showImage(file)
  }
  if (record) {
    for (const key of ['title', 'alt', 'url', 'start', 'end']) fields[key].value = record[key]
    fields.enabled.checked = record.enabled
    submit.textContent = '수정 저장'
  } else {
    const end = new Date()
    end.setDate(end.getDate() + 7)
    fields.start.value = localMinute()
    fields.end.value = localMinute(end).slice(0, 10) + 'T23:59'
  }
  $('#cancel').href = record ? url('read', record.id) : list
  setImage(file, name)
  watchMinute(preview)

  function clearError() {
    const field = $('[aria-invalid]', form)
    if (field) {
      field.removeAttribute('aria-invalid')
      field.removeAttribute('aria-errormessage')
    }
    error.hidden = true
  }
  function invalid(field, text) {
    clearError()
    field.setAttribute('aria-invalid', 'true')
    field.setAttribute('aria-errormessage', error.id)
    const anchor = field === input ? $('.popup-file-line') : field
    anchor.after(error)
    error.textContent = text
    error.hidden = false
    field.focus()
    anchor.scrollIntoView({ block: 'center' })
  }
  form.oninput = (event) => {
    if (event.target.hasAttribute('aria-invalid')) clearError()
    preview()
  }

  // 파일 선택과 드롭을 동일하게 검사하고 마지막에 선택한 이미지만 반영한다.
  async function choose(files) {
    const candidate = files[0]
    if (!candidate) return
    const token = ++pending
    submit.disabled = false
    clearError()
    if (files.length !== 1) return invalid(input, '이미지는 한 장만 선택해 주세요.')
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(candidate.type))
      return invalid(input, 'JPG, PNG, GIF 또는 WebP 이미지를 선택해 주세요.')
    if (candidate.size > 5 * 1024 * 1024) return invalid(input, '5MB 이하의 이미지를 선택해 주세요.')
    const probe = new Image()
    probe.src = URL.createObjectURL(candidate)
    submit.disabled = true
    try {
      await probe.decode()
      if (pending === token) setImage(candidate, candidate.name)
    } catch {
      if (pending === token) invalid(input, '이미지를 읽을 수 없습니다. 파일을 확인해 주세요.')
    } finally {
      URL.revokeObjectURL(probe.src)
      if (pending === token) submit.disabled = false
    }
  }
  input.onchange = () => {
    choose([...input.files])
    input.value = ''
  }
  const drop = $('.popup-drop')
  drop.ondragover = (event) => {
    event.preventDefault()
    drop.classList.add('drag-over')
  }
  drop.ondragleave = () => drop.classList.remove('drag-over')
  drop.ondrop = (event) => {
    event.preventDefault()
    drop.classList.remove('drag-over')
    choose(event.dataTransfer.files)
  }
  remove.onclick = () => {
    pending++
    submit.disabled = false
    clearError()
    setImage(null, '')
    input.focus()
  }
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (submit.disabled) return
    const row = {
      ...record,
      image: file,
      name,
      title: fields.title.value.trim(),
      alt: fields.alt.value.trim(),
      enabled: fields.enabled.checked,
      url: fields.url.value.trim(),
      start: fields.start.value,
      end: fields.end.value,
    }
    if (!row.title) return invalid(fields.title, '팝업 제목을 입력해 주세요.')
    if (!file) return invalid(input, '팝업 이미지를 선택해 주세요.')
    if (!row.alt) return invalid(fields.alt, '이미지의 대체 텍스트를 입력해 주세요.')
    if (row.url && (!/^(https?:\/\/|\/)/i.test(row.url) || !safeUrl(row.url)))
      return invalid(fields.url, 'http://, https:// 또는 /로 시작하는 올바른 주소를 입력해 주세요.')
    if (!row.start || !fields.start.validity.valid)
      return invalid(fields.start, '시작 일시를 입력해 주세요.')
    if (!row.end || !fields.end.validity.valid || row.start >= row.end)
      return invalid(fields.end, '종료 일시는 시작 일시보다 늦어야 합니다.')
    clearError()
    submit.disabled = true
    try {
      const saved = await savePopup(row)
      const action = record ? '수정' : '등록'
      log('메인 팝업 ' + action, saved.title)
      navigate(url('read', saved.id), '메인 팝업을 ' + action + '했습니다.')
    } catch (err) {
      submit.disabled = false
      $('.actions', form).before(error)
      error.textContent = err.message
      error.hidden = false
    }
  }
}

async function init() {
  $$('[data-list]').forEach((a) => (a.href = list))
  const record = page === 'popup-write' ? null : await getPopup(id)
  if (page !== 'popup-write' && !record) return navigate(list, '해당 팝업을 찾을 수 없습니다.')
  if (page === 'popup-read') detail(record)
  else if (!canEdit) navigate(record ? url('read', id) : list, '작성 권한이 없습니다.')
  else editor(record)
}
if (me) init().catch((error) => navigate(list, error.message))
