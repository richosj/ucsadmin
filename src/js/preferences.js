import { $, $$, toast } from './ui.js'
import { read, save, me, settings, isSuper, log, begin } from './store.js'

const form = $('form.preferences')
const isSettings = form.id === 'settings'
function fill() {
  const data = isSettings ? settings : me
  for (const input of $$('[name]', form)) {
    if (input.type === 'checkbox') input.checked = data[input.name]
    else input.value = data[input.name]
  }
}
if (me) fill()
form.onreset = () => setTimeout(fill)
form.onsubmit = (e) => {
  e.preventDefault()
  const name = form.elements.name.value.trim()
  if (!name) return toast('이름을 입력해 주세요.')
  if (isSettings && isSuper) {
    const { timeout, notification } = form.elements
    Object.assign(settings, { name, timeout: timeout.value, notification: notification.checked })
    save('settings', settings)
    begin(me.id)
  } else if (!isSettings && me) {
    const admins = read('admins')
    Object.assign(
      admins.find((a) => a.id === me.id),
      { name, email: form.elements.email.value },
    )
    save('admins', admins)
  } else return
  log('수정', $('h1').textContent)
  sessionStorage.setItem('ucs.toast', '저장되었습니다.')
  location.reload()
}
