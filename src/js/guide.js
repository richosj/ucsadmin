import { createEditor } from './editor.js'
import { bindDownloads } from './exports.js'
import editorHTML from '../includes/rich-editor.html?raw'
import mastheadHTML from '../includes/masthead.html?raw'
import navHTML from '../includes/sidebar.html?raw'
import downloadsHTML from '../includes/downloads.html?raw'
import { $, $$, toast, confirmAction } from './ui.js'

const samples = $$('.sample')
const snippets = {
  'sample-editor':
    '<span id="body-label">내용</span><span id="length"></span>\n' +
    editorHTML +
    '\n<p hidden id="input-error"></p>',
  'sample-masthead': mastheadHTML,
  'sample-navigation': navHTML,
  'sample-download': downloadsHTML,
}
for (const sample of samples) {
  const preview = $('.preview', sample)
  const source = snippets[preview.id] ?? preview.innerHTML.trim().replace(/\n {10}/g, '\n')
  const pre = $('pre', sample)
  $('code', pre).textContent = source
  const show = $('.show-code', sample)
  const title = $('h2', sample).textContent.trim()
  const copy = $('.copy-code', sample)
  pre.id = 'code-' + samples.indexOf(sample)
  show.setAttribute('aria-controls', pre.id)
  show.setAttribute('aria-label', show.textContent + ' · ' + title)
  copy.setAttribute('aria-label', copy.textContent.trim() + ' · ' + title)
  show.onclick = () => {
    pre.hidden = !pre.hidden
    show.setAttribute('aria-expanded', String(!pre.hidden))
    show.textContent = pre.hidden ? 'HTML 보기' : 'HTML 닫기'
    show.setAttribute('aria-label', show.textContent + ' · ' + title)
  }
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(source)
      toast('HTML을 복사했습니다.')
    } catch {
      if (pre.hidden) show.click()
      window.getSelection().selectAllChildren(pre)
      toast('선택한 코드를 복사해 주세요.')
    }
  }
}
function filter() {
  const group = $('.filters [aria-pressed=true]').textContent
  const keyword = $('#find').value.trim().toLowerCase()
  samples.forEach((el) => {
    const match = $('h2', el).textContent + ' ' + $('code', el).textContent
    el.hidden =
      (group !== '전체' && el.dataset.group !== group) || !match.toLowerCase().includes(keyword)
  })
  $('#no-match').hidden = samples.some((el) => !el.hidden)
}
$('#find').oninput = filter
$$('.filters button').forEach(
  (btn) =>
    (btn.onclick = () => {
      $('.filters [aria-pressed=true]').setAttribute('aria-pressed', 'false')
      btn.setAttribute('aria-pressed', 'true')
      filter()
    }),
)
$('#sample-masthead button').onclick = () => {
  const toggle = $('[data-action="masthead"]')
  if ($('#masthead-body').hidden) toggle.click()
  toggle.focus()
}
$('.btn-accordion').onclick = (e) => {
  const button = e.currentTarget
  const open = button.classList.toggle('active')
  button.setAttribute('aria-expanded', String(open))
  $('.accordion-item').classList.toggle('active', open)
  $('#sample-panel').hidden = !open
}
$$('.page-link').forEach(
  (btn) =>
    (btn.onclick = () => {
      $('.page-link.active').removeAttribute('aria-current')
      $('.page-link.active').classList.remove('active')
      btn.classList.add('active')
      btn.setAttribute('aria-current', 'page')
      toast(btn.textContent + '페이지를 선택했습니다.')
    }),
)
$('#dialog-example').onclick = async () => {
  if (await confirmAction('변경 사항을 저장하시겠습니까?', '저장')) toast('저장되었습니다.')
}
$('#toast-example').onclick = () => toast('저장되었습니다.')
createEditor(null, '직접 입력하고 서식을 적용해 보세요.')
bindDownloads('공지사항 예시', () => [
  ['번호', '구분', '제목', '작성자'],
  [2, '중요', '시스템 정기 점검 안내', '김관리'],
  [1, '일반', '서비스 이용 안내', '이서연'],
])
