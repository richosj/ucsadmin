import { canEdit, current, me } from './store.js'

export function localMinute(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export function popupStatus(record, date = new Date()) {
  if (!record.enabled) return '비노출'
  const now = localMinute(date)
  if (now < record.start) return '예약'
  return now > record.end ? '종료' : '노출 중'
}

// 종료 시각의 마지막 분까지 포함한다. 열린 화면도 다음 분에 상태를 갱신한다.
export function watchMinute(update) {
  const tick = () => {
    update()
    setTimeout(tick, 60000 - (Date.now() % 60000))
  }
  tick()
}

function seed(store) {
  const today = new Date()
  const day = (offset) => {
    const date = new Date(today)
    date.setDate(date.getDate() + offset)
    return localMinute(date).slice(0, 10)
  }
  function add(id, title, from, to, enabled = true) {
    const name = 'popup-' + id + '.svg'
    store.add({
      id,
      title,
      alt: title,
      url: '',
      name,
      image: './samples/' + name,
      start: day(from) + 'T00:00',
      end: day(to) + 'T23:59',
      enabled,
      version: 1,
    })
  }
  add(1, '포털 서비스 정기 점검 안내', -2, 5)
  add(2, '봄맞이 도서관 문화 강좌', 3, 17)
  add(3, '시민 의견 설문조사', -5, 9, false)
  add(4, '온라인 민원 이용 안내', -15, -1)
}

let database
async function run(mode, action) {
  database ||= new Promise((resolve, reject) => {
    const request = indexedDB.open('ucs.popups', 2)
    request.onupgradeneeded = ({ oldVersion }) => {
      const db = request.result
      if (!oldVersion) seed(db.createObjectStore('popups', { keyPath: 'id', autoIncrement: true }))
      // 기존 목록이 비어 있어도 그대로 유지하고, 이미지 대신 ID만 읽어 순서를 초기화한다.
      const order = db.createObjectStore('order')
      const keys = request.transaction.objectStore('popups').getAllKeys()
      keys.onsuccess = () => order.put(keys.result.reverse(), 'ids')
    }
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => db.close()
      resolve(db)
    }
    request.onblocked = () => reject(new Error('다른 탭의 팝업 관리 화면을 닫고 새로고침해 주세요.'))
    request.onerror = () => reject(new Error('브라우저의 팝업 저장소를 열 수 없습니다.'))
  })
  const db = await database
  if (mode === 'readwrite') {
    const user = current()
    if (!user || user.id !== me?.id) throw new Error('로그인 후 다시 시도해 주세요.')
    if (!canEdit || user.role === '조회 전용') throw new Error('팝업을 변경할 권한이 없습니다.')
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['popups', 'order'], mode)
    tx.onabort = () => reject(new Error('팝업 처리에 실패했습니다. 브라우저 저장 공간을 확인해 주세요.'))
    const result = action(tx.objectStore('popups'), tx.objectStore('order'), reject)
    tx.oncomplete = () => resolve(result)
  })
}

export async function getPopups() {
  const [rows, ids] = await run('readonly', (store, order) => [store.getAll(), order.get('ids')])
  const byId = new Map(rows.result.map((row) => [row.id, row]))
  return ids.result.map((id) => byId.get(id))
}

export async function getPopup(id) {
  const key = Number(id)
  if (!Number.isSafeInteger(key)) return
  const request = await run('readonly', (store) => store.get(key))
  return request.result
}

function updateOrder(order, transform) {
  const request = order.get('ids')
  request.onsuccess = () => {
    const ids = transform(request.result)
    if (ids) order.put(ids, 'ids')
  }
}

export async function reorderPopups(previousIds, nextIds) {
  const before = [...previousIds]
  const after = [...nextIds]
  const proposed = new Set(after)
  if (
    proposed.size !== after.length ||
    after.length !== before.length ||
    before.some((id) => !proposed.has(id))
  )
    throw new Error('순서를 바꿀 팝업 목록이 올바르지 않습니다.')
  await run('readwrite', (_, order, reject) => {
    updateOrder(order, (ids) => {
      if (ids.length !== before.length || ids.some((id, index) => id !== before[index]))
        return reject(new Error('다른 화면에서 목록이 변경되었습니다. 새로고침 후 다시 시도해 주세요.'))
      return after
    })
  })
}

// 같은 트랜잭션에서 버전을 확인하고 게시 정보와 이미지 파일을 함께 변경한다.
function change(record, apply) {
  return run('readwrite', (store, order, reject) => {
    const check = store.get(record.id)
    check.onsuccess = () => {
      if (!check.result || check.result.version !== record.version) {
        reject(new Error('다른 화면에서 수정하거나 삭제한 팝업입니다. 목록을 새로고침해 주세요.'))
        return
      }
      apply(store, order)
    }
  })
}

export async function savePopup(record) {
  if (!record.id) {
    const row = { ...record, version: 1 }
    delete row.id
    const added = await run('readwrite', (store, order) => {
      const request = store.add(row)
      request.onsuccess = () => updateOrder(order, (ids) => [request.result, ...ids])
      return request
    })
    row.id = added.result
    return row
  }
  const row = { ...record, version: record.version + 1 }
  await change(record, (store) => store.put(row))
  return row
}

export async function deletePopup(record) {
  await change(record, (store, order) => {
    store.delete(record.id)
    updateOrder(order, (ids) => ids.filter((id) => id !== record.id))
  })
}
