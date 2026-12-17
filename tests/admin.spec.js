import { readFile } from 'node:fs/promises'
import { unzipSync, strFromU8 } from 'fflate'
import { test, expect } from '@playwright/test'

test('로그인, 로그아웃, 접근 제한과 원래 페이지 복귀', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('h1')).toHaveText('대시보드')
  await page.locator('.logout').click()
  await page.locator('#confirm [value=ok]').click()
  await expect(page).toHaveURL(/login.html/)
  await page.goto('/guide.html')
  await expect(page).toHaveURL(/login.html/)
  await page.locator('#fill').click()
  await page.fill('#password', 'bad')
  await page.click('button[type=submit]')
  await expect(page.locator('#login-error')).toBeVisible()
  await page.click('#fill')
  await page.click('button[type=submit]')
  await expect(page).toHaveURL(/guide.html/)
  await page.fill('#find', 'krds-accordion')
  await expect(page.locator('.sample:visible')).toHaveCount(1)
  await page.click('.btn-accordion')
  await expect(page.locator('#sample-panel')).toBeVisible()
  await page.click('.show-code:visible')
  await expect(page.locator('pre:visible')).toContainText('accordion')
})

test('모든 화면과 모바일 폭 확인', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.url())
  })
  for (const path of [
    'index',
    'top',
    'members',
    'member-write',
    'member-read',
    'member-edit',
    'admin-write',
    'admin-read',
    'admin-edit',
    'inquiry-read',
    'inquiry-reply',
    'inquiries',
    'admins',
    'settings',
    'profile',
    'guide',
    'notices',
    'notice-write',
    'notice-edit',
    'notice-read',
    'popups',
    'popup-write',
    'popup-edit',
    'popup-read',
    'statistics',
    'logs',
    'login',
  ]) {
    await page.goto('/' + path + '.html' + (/-(read|edit|reply)$/.test(path) ? '?id=1' : ''))
    await expect(page.locator('h1')).toBeVisible()
    await expect(page.locator('body')).toHaveAttribute('data-page', path)
    await expect(page.locator('include')).toHaveCount(0)
    for (const width of [1280, 390, 360, 320]) {
      await page.setViewportSize({ width, height: 844 })
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      expect.soft(overflow, path + ' ' + width).toBeLessThanOrEqual(1)
    }
  }
  expect(errors).toEqual([])
})

test('회원 등록, 검색, 수정, 삭제', async ({ page }) => {
  await page.goto('/')
  await page.click('[href="./members.html"][data-nav]')
  await page.click('#new')
  await page.fill('#record-form [name=name]', '검증회원')
  await page.fill('#record-form [name=login]', 'sample_123')
  await page.fill('#record-form [name=email]', 'sample@example.com')
  await page.click('#save')
  await page.locator('[data-list]').first().click()
  await page.fill('#search [name=query]', 'sample_123')
  await page.click('#search .primary')
  await expect(page.locator('#total')).toHaveText('1')
  await page.click('.link-cell')
  await page.click('#edit')
  await page.selectOption('#record-form [name=status]', '휴면')
  await page.click('#save')
  await expect(page.locator('#status')).toHaveText('휴면')
  await page.click('#delete')
  await page.click('#confirm-delete')
  await expect(page.locator('#total')).toHaveText('0')
})

test('문의 답변, 공지 등록, 통계 다운로드', async ({ page }) => {
  await page.goto('/')
  await page.locator('#recent-inquiries a').first().click()
  await page.click('#edit')
  await page.fill('#rich-body .ql-editor', '확인하였습니다.')
  await page.click('#save')
  await expect(page.locator('#answer')).toHaveText('확인하였습니다.')
  await expect(page.locator('[data-waiting]')).toHaveText('11')
  await page.click('[data-nav][href="./notices.html"]')
  await page.click('#new')
  await page.fill('[name=title]', '테스트 공지')
  await page.fill('#rich-body .ql-editor', '테스트 본문')
  await page.click('#save-notice')
  await expect(page.locator('#notice-title')).toHaveText('테스트 공지')
  await page.goto('/')
  await expect(page.locator('#recent-notices')).toContainText('테스트 공지')
  await page.goto('/statistics.html')
  await page.selectOption('#period', '30')
  await expect(page.locator('#stat-rows tr')).toHaveCount(30)
  const csv = page.waitForEvent('download')
  await page.click('#export')
  expect((await csv).suggestedFilename()).toContain('.csv')
})

test('설정 저장 및 조회 전용 권한', async ({ page }) => {
  await page.goto('/')
  await page.goto('/settings.html')
  await page.fill('[name=name]', '관리 시스템')
  await page.click('#settings .primary')
  await expect(page.locator('[data-brand]')).toHaveText('관리 시스템')
  await page.goto('/admins.html')
  await page.click('#new')
  for (const [field, value] of Object.entries({
    name: '조회자',
    login: 'viewer',
    password: 'test1234',
    email: 'viewer@example.com',
  })) {
    await page.fill('#record-form [name=' + field + ']', value)
  }
  await page.selectOption('[name=role]', '조회 전용')
  await page.click('#save')
  await expect(page.locator('[data-field=name]')).toHaveText('조회자')
  await page.goto('/login.html')
  await page.fill('[name=login]', 'viewer')
  await page.fill('#password', 'test1234')
  await page.click('button[type=submit]')
  await expect(page.locator('h1')).toHaveText('대시보드')
  await expect(page.locator('[data-super]:visible')).toHaveCount(0)
  await expect(page.locator('.shortcuts [data-edit]:visible')).toHaveCount(0)
  await expect(page.locator('.shortcuts [data-view-only]:visible')).toHaveCount(2)
  await page.click('[data-layout-choice=top]')
  await page.click('[aria-controls=nav-system]')
  await expect(page.locator('#nav-system [data-super]:visible')).toHaveCount(0)
  await expect(page.locator('#nav-system a[href="./profile.html"]')).toBeVisible()
  await page.goto('/members.html')
  await expect(page.locator('#new')).toBeHidden()
  await page.locator('.link-cell').first().click()
  await expect(page.locator('#edit')).toBeHidden()
  await expect(page.locator('#delete')).toBeHidden()
  await page.goto('/notice-write.html')
  await expect(page).toHaveURL(/notices.html/)
  await expect(page.locator('#new')).toBeHidden()
  await page.locator('.link-cell').first().click()
  await expect(page.locator('#edit-notice')).toBeHidden()
  await page.goto('/popup-write.html')
  await expect(page).toHaveURL(/popups.html/)
  await expect(page.locator('#new')).toBeHidden()
  await expect(page.locator('.popup-item input').first()).toBeDisabled()
  await page.goto('/popup-edit.html?id=1')
  await expect(page).toHaveURL(/popup-read.html/)
  await expect(page.locator('#preview-image')).toBeVisible()
  await expect(page.locator('#edit-popup')).toBeHidden()
  await expect(page.locator('#delete-popup')).toBeHidden()
})

test('모바일 메뉴, 공지사항 상세와 가이드 예제', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.click('[aria-controls=nav-service]')
  await page.click('[data-nav][href="./notices.html"]')
  await page.locator('.link-cell').first().click()
  await expect(page.locator('h1')).toHaveText('공지사항 상세')
  await expect(page.locator('#notice-body')).toContainText('정기 점검')
  await page.click('[href="./guide.html"][data-nav]')
  await page.getByRole('button', { name: '피드백', exact: true }).click()
  await expect(page.locator('.sample:visible')).toHaveCount(2)
  await page.click('#dialog-example')
  await page.click('#confirm [value=ok]')
  await expect(page.locator('.toast')).toHaveText('저장되었습니다.')
})

test('공지 등록, 서식, 첨부, 미리보기, 수정, 삭제', async ({ page }) => {
  page.on('pageerror', console.error)
  await page.goto('/')
  await page.goto('/notices.html')
  await page.click('#new')
  await expect(page).toHaveURL(/notice-write.html/)
  await page.fill('#subject', '서식 테스트')
  await page.selectOption('#notice-type', '중요')
  await page.click('#save-notice')
  await expect(page.locator('#input-error')).toBeVisible()
  const body = page.locator('#rich-body .ql-editor')
  await body.fill('강조 문구')
  await body.press('Control+a')
  await page.click('[data-cmd=bold]')
  await expect(body.locator('strong')).toHaveText('강조 문구')
  await page.setInputFiles('#files', {
    name: '첨부.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('내용'),
  })
  await page.click('#preview')
  await expect(page.locator('#notice-body strong')).toHaveText('강조 문구')
  await page.click('#return-edit')
  await page.click('#save-notice')
  await expect(page).toHaveURL(/notice-read.html/)
  await expect(page.locator('#notice-status')).toHaveText('중요')
  await expect(page.locator('#notice-body strong')).toHaveText('강조 문구')
  const file = page.waitForEvent('download')
  await page.click('#downloads button')
  expect(await readFile(await (await file).path(), 'utf8')).toBe('내용')
  await page.click('#edit-notice')
  await expect(page).toHaveURL(/notice-edit.html/)
  await expect(body.locator('strong')).toHaveText('강조 문구')
  await page.fill('#subject', '수정된 공지')
  await page.click('#save-notice')
  await expect(page.locator('#notice-title')).toHaveText('수정된 공지')
  await page.click('#delete-notice')
  await page.click('#confirm-delete')
  await expect(page).toHaveURL(/notices.html/)
  await expect(page.locator('#records')).not.toContainText('수정된 공지')
})

test('검색 결과 엑셀 내보내기 및 목록 복귀', async ({ page }) => {
  page.on('pageerror', console.error)
  page.on('console', (entry) => {
    if (entry.type() === 'error') console.log(entry.text())
  })
  await page.goto('/')
  await page.goto('/notices.html')
  await page.fill('[name=query]', '정기 점검')
  await page.click('#search .primary')
  await expect(page.locator('#total')).toHaveText('1')
  await page.click('.link-cell')
  await page.locator('[data-list]').first().click()
  await expect(page.locator('[name=query]')).toHaveValue('정기 점검')
  const pending = page.waitForEvent('download', { timeout: 6000 })
  await page.click('#excel')
  const file = await pending
  expect(file.suggestedFilename()).toMatch(/\.xlsx$/)
  const workbook = unzipSync(await readFile(await file.path()))
  const sheet = strFromU8(workbook['xl/worksheets/sheet1.xml'])
  expect(sheet.match(/<row /g)).toHaveLength(2)
  const contents =
    sheet + (workbook['xl/sharedStrings.xml'] ? strFromU8(workbook['xl/sharedStrings.xml']) : '')
  expect(contents).toContain('시스템 정기 점검 안내')
  expect(contents).not.toContain('개인정보 처리방침')
})
