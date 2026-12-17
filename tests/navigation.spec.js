import { test, expect } from '@playwright/test'

test('좌측 트리 펼침 상태, 3단계 필터 연동과 4단계 경로', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#menu-btn')).toHaveCount(0)
  await expect(page.locator('#sidebar')).toBeVisible()
  const current = page.locator('.nav-tree [aria-current]')
  await page.click('[aria-controls=nav-status]')
  await page.click('#nav-status a[href$="휴면"]')
  await expect(page.locator('#search [name=status]')).toHaveValue('휴면')
  await expect(current).toHaveText('휴면 회원')
  await page.selectOption('#search [name=status]', '정상')
  await expect(current).toHaveText('정상 회원')
  await page.reload()
  await expect(current).toBeVisible()
  await page.click('[aria-controls=nav-members]')
  await expect(page.locator('#nav-members')).toBeHidden()
  for (const id of ['system', 'history', 'access']) await page.click('[aria-controls=nav-' + id + ']')
  await page.click('#nav-access a[href$="로그아웃"]')
  await expect(page.locator('#search [name=status]')).toHaveValue('로그아웃')
  await expect(page.locator('#nav-members')).toBeHidden()
  await expect(current).toHaveText('로그아웃 이력')
  await expect(current).toBeVisible()
  await expect(page.locator('#records [data-field=action]')).toHaveCount(5)
  await expect(page.locator('#records [data-field=action]').first()).toHaveText('로그아웃')
  await expect(current).toBeInViewport()
  await page.click('[data-layout-choice=top]')
  await page.click('[aria-controls=nav-system]')
  await page.getByRole('link', { name: '포털 메뉴 관리' }).click()
  await expect(page.locator('body')).toHaveClass(/top-nav/)
  await expect(page.locator('h1')).toHaveText('포털 메뉴 관리')
  await expect(current).toHaveAttribute('href', './menus.html')
})

test('상단 드롭다운 단일 표시, 계정 메뉴와 외부 클릭, 작성 중 전환', async ({ page }) => {
  await page.goto('/')
  await page.click('[data-layout-choice=top]')
  await expect(page).toHaveURL(/top.html$/)
  await page.hover('[aria-controls=nav-members]')
  await expect(page.locator('#nav-members')).toBeHidden()
  await page.click('[aria-controls=nav-members]')
  await page.click('[aria-controls=nav-service]')
  await expect(page.locator('.nav-panel:visible')).toHaveCount(1)
  await page.click('.profile')
  await expect(page.locator('.nav-panel:visible')).toHaveCount(0)
  await page.click('[aria-controls=nav-service]')
  await expect(page.locator('#account')).toBeHidden()
  await page.locator('.scrim').click({ position: { x: 30, y: 500 } })
  await expect(page.locator('#nav-service')).toBeHidden()
  await page.click('[aria-controls=nav-service]')
  await page.click('#nav-service [href="./notice-write.html"]')
  await expect(page.locator('body')).toHaveClass(/top-nav/)
  await page.fill('#subject', '작성 중인 제목')
  await page.fill('#rich-body .ql-editor', '작성 중인 본문')
  await page.click('[data-layout-choice=side]')
  await expect(page.locator('.nav-tree [aria-current]')).toHaveText('공지 등록')
  await expect(page.locator('#subject')).toHaveValue('작성 중인 제목')
  await page.click('[data-layout-choice=top]')
  await expect(page.locator('#rich-body .ql-editor')).toHaveText('작성 중인 본문')
  await page.click('.brand')
  await expect(page).toHaveURL(/top.html$/)
})

test('메뉴 두 유형의 크기 전환과 가이드 예시', async ({ page }) => {
  await page.goto('/top.html')
  for (const width of [1366, 1201, 1101, 901, 900, 390, 320, 1280]) {
    await page.setViewportSize({ width, height: 740 })
    await expect(page.locator('#menu-btn')).toHaveCount(0)
    await expect(page.locator('#account .layout-switch')).toHaveCount(width <= 900 ? 1 : 0)
    await expect(page.locator('.nav-tree')).toBeVisible()
    await page.click('[aria-controls=nav-system]')
    await expect(page.locator('#nav-system')).toBeVisible()
    const bad = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          '.brand span,.layout-switch button, .nav-tree > li > :first-child, .nav-panel a, .nav-panel button',
        ),
      ]
        .filter(
          (el) =>
            el.clientWidth &&
            (el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > innerWidth + 1),
        )
        .map((el) => el.textContent),
    )
    expect(bad, '가로 넘침 ' + width).toEqual([])
    await page.keyboard.press('Escape')
  }
  await page.click('[data-nav][href="./guide.html"]')
  await page.fill('#find', 'nav-access')
  await expect(page.locator('.sample:visible')).toHaveCount(1)
  await page.click('.show-code:visible')
  await expect(page.locator('pre:visible')).toContainText('nav-history')
  await page.click('#sample-navigation a[href="./index.html"]')
  await expect(page.locator('body')).toHaveAttribute('data-layout', 'side')
})

test('업무 현황, 문의 답변과 활동 이력 연결', async ({ page }) => {
  await page.goto('/top.html')
  await expect(page.locator('#question-total')).toHaveText('27')
  await expect(page.locator('#pending-count')).toHaveText('12')
  await expect(page.locator('#replied-count')).toHaveText('15')
  await expect(page.locator('#recent-work li')).toHaveCount(3)
  await page.click('#reply-now')
  await page.fill('#rich-body .ql-editor', '확인했습니다.')
  await page.click('#save')
  await expect(page.locator('#answer')).toHaveText('확인했습니다.')
  await page.click('[data-home]')
  await expect(page.locator('#replied-count')).toHaveText('16')
  await expect(page.locator('#pending-count')).toHaveText('11')
  const latest = page.locator('#recent-work a').first()
  const label = '문의 답변 등록'
  await expect(latest).toContainText(label)
  await latest.click()
  await expect(page.locator('#search [name=status]')).toHaveValue(label)
})
