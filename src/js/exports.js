import { $, download, toast } from './ui.js'
import { now } from './seed.js'

// 파일 생성 라이브러리는 XLSX를 선택했을 때만 로드한다.
export function bindDownloads(name, getRows) {
  $('#export').onclick = () => download(name, getRows())
  const button = $('#excel')
  button.onclick = async () => {
    if (button.hasAttribute('aria-busy')) return
    button.setAttribute('aria-busy', 'true')
    const label = button.innerHTML
    button.textContent = '엑셀 생성 중…'
    try {
      const [labels, ...rows] = getRows()
      const { default: writeExcel } = await import('write-excel-file/browser')
      const header = labels.map((value) => ({
        value,
        fontWeight: 'bold',
        textColor: '#FFFFFF',
        backgroundColor: '#1F539B',
        align: 'center',
        height: 26,
      }))
      const columns = labels.map((label) => ({
        width:
          { 번호: 10, 제목: 52, 첨부: 32, 내용: 70, 문의제목: 52, 대상: 46, 이메일: 36, 일시: 24 }[
            label
          ] || 20,
      }))
      const data = rows.map((row) =>
        row.map((value) => ({
          value: typeof value === 'number' ? value : String(value ?? ''),
          type: typeof value === 'number' ? Number : String,
          alignVertical: 'center',
          wrap: true,
        })),
      )
      await writeExcel([header, ...data], {
        sheet: name,
        columns,
        stickyRowsCount: 1,
        autoFilter: { from: { row: 1, column: 1 }, to: { row: data.length + 1, column: labels.length } },
      }).toFile(name + '_' + now().slice(0, 10).replaceAll('-', '') + '.xlsx')
    } catch (error) {
      console.error(error)
      toast('엑셀 파일을 생성하지 못했습니다. 다시 시도해 주세요.')
    } finally {
      button.innerHTML = label
      button.removeAttribute('aria-busy')
    }
  }
}
