// 퍼블리싱용 모의 데이터 계층. 실제 연동 시 인증, 권한 검사, 조회·저장을 서버 API로 교체한다.
import { now, seed } from './seed.js'

const key = (name) => 'ucs.v1.' + name
if (!localStorage.getItem(key('settings'))) {
  const initial = seed('ac9689e2272427085e35b9d3e3e8bed88cb3434828b43b86fc0596cad4c6e270')
  for (const [name, value] of Object.entries(initial)) save(name, value)
}

export function read(name) {
  return JSON.parse(localStorage.getItem(key(name)))
}
export function save(name, value) {
  localStorage.setItem(key(name), JSON.stringify(value))
}
export const settings = read('settings')
export const session = () => JSON.parse(sessionStorage.getItem('ucs.session'))
export function begin(id) {
  sessionStorage.setItem(
    'ucs.session',
    JSON.stringify({ id, end: Date.now() + settings.timeout * 60000 }),
  )
  localStorage.setItem(key('visited'), 'true')
}
export function end() {
  sessionStorage.removeItem('ucs.session')
  localStorage.setItem(key('visited'), 'true')
}
export function current() {
  const s = session()
  if (s?.end > Date.now()) return read('admins').find((a) => a.id === s.id && a.status === '정상')
}
export function log(action, target) {
  const logs = read('logs')
  logs.unshift({
    id: (logs[0]?.id || 0) + 1,
    author: current()?.name || '시스템',
    action,
    target,
    date: now(),
  })
  save('logs', logs.slice(0, 500))
}
export async function digest(value) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
}
if (document.body.dataset.page === 'login') localStorage.setItem(key('visited'), 'true')
if (['index', 'top'].includes(document.body.dataset.page) && !localStorage.getItem(key('visited'))) {
  begin(1)
  log('로그인', '관리자 체험')
}
export const me = current()
export const canEdit = me && me.role !== '조회 전용'
export const isSuper = me?.role === '최고관리자'
export const waiting = () => read('inquiries').filter((i) => !i.reply).length
