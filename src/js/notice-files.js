import { $, toast } from './ui.js'

// 파일 본문은 IndexedDB에 두고, 공지사항에는 파일 키와 표시 정보만 보관한다.
let database
function fileStore(mode, operation) {
  database ||= new Promise((resolve, reject) => {
    const request = indexedDB.open('ucs.notice-files', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('files')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  return database.then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction('files', mode)
        tx.onabort = () => reject(tx.error)
        const req = operation(tx.objectStore('files'))
        tx.oncomplete = () => resolve(req?.result)
      }),
  )
}
export async function saveFiles(files) {
  const added = files.filter((f) => f.blob)
  if (added.length)
    await fileStore('readwrite', (store) => {
      added.forEach((f) => store.put(f.blob, f.key))
    })
}
export async function removeFiles(files) {
  if (files.length) await fileStore('readwrite', (store) => files.forEach((f) => store.delete(f.key)))
}
export function fileList(list, files, remove) {
  list.replaceChildren()
  files.forEach((file) => {
    const li = document.createElement('li')
    const title = document.createElement(remove ? 'span' : 'button')
    title.textContent = file.name + ' (' + Math.ceil(file.size / 1024).toLocaleString() + ' KB)'
    li.append(title)
    if (remove) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.textContent = '삭제'
      btn.setAttribute('aria-label', file.name + ' 삭제')
      btn.onclick = () => remove(file)
      li.append(btn)
    } else {
      title.type = 'button'
      title.onclick = async () => {
        try {
          const blob = file.blob || (await fileStore('readonly', (store) => store.get(file.key)))
          const link = document.createElement('a')
          link.href = URL.createObjectURL(blob)
          link.download = file.name
          link.click()
          setTimeout(() => URL.revokeObjectURL(link.href), 2000)
        } catch {
          toast('첨부파일을 불러올 수 없습니다.')
        }
      }
    }
    list.append(li)
  })
}
export function uploadField(files) {
  const input = $('#files')
  $('#attach').onclick = () => input.click()
  const render = () =>
    fileList($('#uploads'), files, (file) => {
      const index = files.indexOf(file)
      files.splice(index, 1)
      render()
      const buttons = $('#uploads').querySelectorAll('button')
      ;(buttons[index] || buttons[index - 1] || $('#attach')).focus()
    })
  input.onchange = () => {
    for (const file of input.files) {
      if (files.length >= 5) {
        toast('파일은 최대 5개까지 첨부할 수 있습니다.')
        break
      }
      if (file.size > 10 * 1024 * 1024) {
        toast('파일당 최대 10MB까지 첨부할 수 있습니다.')
        continue
      }
      if (files.some((f) => f.name === file.name)) {
        toast('같은 이름의 파일이 있습니다.')
        continue
      }
      files.push({ key: crypto.randomUUID(), name: file.name, size: file.size, blob: file })
    }
    input.value = ''
    render()
  }
  render()
}
