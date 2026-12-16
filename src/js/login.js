import { $ } from './ui.js'
import { read, begin, digest, log } from './store.js'

const form = $('#login')
const { login, password } = form.elements
login.value = localStorage.getItem('ucs.remember') || ''
$('#remember').checked = !!login.value
$('#show-password').onclick = (e) => {
  const show = password.type === 'password'
  password.type = show ? 'text' : 'password'
  e.currentTarget.setAttribute('aria-pressed', String(show))
  e.currentTarget.setAttribute('aria-label', show ? '비밀번호 숨기기' : '비밀번호 표시')
  password.focus()
}
const error = $('#login-error')
function clearError() {
  error.hidden = true
  error.textContent = ''
  for (const field of [login, password]) {
    field.removeAttribute('aria-invalid')
    field.removeAttribute('aria-describedby')
  }
}
form.addEventListener('input', clearError)
$('#fill').onclick = () => {
  login.value = 'admin'
  password.value = 'admin1234'
  clearError()
  $('button[type=submit]').focus()
}
form.onsubmit = async (e) => {
  e.preventDefault()
  const user = read('admins').find((a) => a.login === login.value.trim() && a.status === '정상')
  if (!crypto.subtle) {
    error.hidden = false
    error.textContent = '로그인 시연은 localhost 또는 HTTPS 환경에서 실행해 주세요.'
    return
  }
  if (!user || user.passwordHash !== (await digest(password.value))) {
    error.hidden = false
    error.textContent = '아이디와 비밀번호 또는 계정 상태를 확인해 주세요.'
    for (const field of [login, password]) {
      field.setAttribute('aria-invalid', 'true')
      field.setAttribute('aria-describedby', 'login-error')
    }
    password.focus()
    return
  }
  localStorage.setItem('ucs.remember', $('#remember').checked ? login.value.trim() : '')
  begin(user.id)
  log('로그인', '관리자 시스템')
  const next = sessionStorage.getItem('ucs.next')
  sessionStorage.removeItem('ucs.next')
  const home = sessionStorage.getItem('ucs.layout') === 'top' ? './top.html' : './index.html'
  location.replace(
    next && /^\/[\w./-]+\.html(\?.*)?$/.test(next) && !next.startsWith('//') ? next : home,
  )
}
