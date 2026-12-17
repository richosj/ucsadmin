import { test, expect } from '@playwright/test'
import { readdirSync } from 'node:fs'

const pages = readdirSync('src').filter((name) => name.endsWith('.html'))
const scan = async (page) => {
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.allSettled(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished),
    )
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
  return page.evaluate(async () => {
    const result = await window.axe.run(document)
    // 배경 이미지가 있는 선택 상자와 차트의 텍스트 영역은 단색 배경 위에 표시된다.
    const luminance = (color) => {
      const [r, g, b] = color
        .match(/[\d.]+/g)
        .slice(0, 3)
        .map(Number)
        .map((n) => n / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return r * 0.2126 + g * 0.7152 + b * 0.0722
    }
    const contrast = []
    for (const node of document.querySelectorAll(
      'select:enabled, #line-chart text, .ring span, .ring strong',
    )) {
      if (!node.getClientRects().length) continue
      let parent = node
      while (parent && getComputedStyle(parent).backgroundColor === 'rgba(0, 0, 0, 0)')
        parent = parent.parentElement
      const background = parent ? getComputedStyle(parent).backgroundColor : 'rgb(255, 255, 255)'
      const style = getComputedStyle(node)
      const color = node.matches('text') ? style.fill : style.color
      const a = luminance(background),
        b = luminance(color)
      contrast.push({
        target: node.id || node.tagName,
        color,
        background,
        ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
      })
    }
    return {
      contrast,
      issues: result.violations.flatMap((v) =>
        v.nodes.map((n) => [v.id, n.target.join(' '), n.failureSummary]),
      ),
      review: result.incomplete.flatMap((v) => v.nodes.map((n) => v.id + ' ' + n.target.join(' '))),
    }
  })
}
for (const width of [1280, 360]) {
  test('접근성 자동 검사 ' + width, async ({ page }, testInfo) => {
    test.setTimeout(120000)
    await page.setViewportSize({ width, height: 900 })
    await page.addInitScript({ path: 'node_modules/axe-core/axe.min.js' })
    await page.goto('/')
    const reports = {}
    const failures = []
    page.on('pageerror', (e) => failures.push(e.message))
    // 두 진입 페이지와 로그인을 한 번씩, 공용 화면은 두 배치에서 모두 검사한다.
    const shared = pages.filter((file) => !['index.html', 'top.html', 'login.html'].includes(file))
    for (const file of ['index.html', ...shared, 'top.html', ...shared, 'login.html']) {
      await page.goto('/' + file + (/-(read|edit|reply)\.html$/.test(file) ? '?id=1' : ''))
      await expect(page.locator('body')).toHaveAttribute('data-page', file.split('.')[0])
      await expect(page.locator('h1')).toBeVisible()
      if (file === 'inquiry-reply.html')
        await expect(page.locator('#rich-body .ql-editor')).toBeVisible()
      const layout = await page.locator('body').getAttribute('data-layout')
      reports[(layout || 'login') + '/' + file] = await scan(page)
    }
    await testInfo.attach('audit-' + width + '.json', {
      body: JSON.stringify(reports, null, 2),
      contentType: 'application/json',
    })
    const errors = Object.entries(reports).filter(([, r]) => r.issues.length)
    const unique = new Map()
    for (const [file, r] of errors)
      for (const [id, target, desc] of r.issues) {
        const key = id + ' ' + desc
        if (!unique.has(key)) unique.set(key, [file, id, target, desc])
      }
    console.log(
      width,
      pages.length,
      'pages,',
      Object.keys(reports).length,
      'views,',
      errors.length,
      'with issues,',
      Object.values(reports).reduce((a, r) => a + r.issues.length, 0),
      'nodes',
    )
    console.log(
      '수동 확인 항목',
      [...new Set(Object.values(reports).flatMap((r) => r.review))].slice(0, 22),
    )
    const contrasts = Object.values(reports).flatMap((r) => r.contrast)
    console.log(
      '보조 대비 검사',
      contrasts.length,
      '건, 최솟값',
      Math.min(...contrasts.map((c) => c.ratio)).toFixed(2),
    )
    expect(contrasts.filter((c) => !(c.ratio >= 4.5))).toEqual([])
    expect(failures).toEqual([])
    expect([...unique.values()]).toEqual([])
  })
}

test('건너뛰기, 모바일 메뉴, 계정 메뉴와 만료 안내의 키보드 접근', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.addInitScript({ path: 'node_modules/axe-core/axe.min.js' })
  await page.goto('/')
  await page.keyboard.press('Tab')
  await expect(page.locator('a.skip').first()).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
  const members = page.locator('[aria-controls=nav-members]')
  await expect(members).toBeVisible()
  await expect(page.locator('#nav-members')).toBeHidden()
  await members.press('Enter')
  await expect(members).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Tab')
  await expect(page.locator('#nav-members a').first()).toBeFocused()
  expect((await scan(page)).issues).toEqual([])
  await page.keyboard.press('Escape')
  await expect(members).toBeFocused()
  await expect(page.locator('#nav-members')).toBeHidden()
  await page.locator('.profile').press('Enter')
  await page.keyboard.press('Tab')
  await expect(page.locator('#compact-extend')).toBeFocused()
  await expect(page.locator('#account .layout-switch')).toBeVisible()
  expect((await scan(page)).issues).toEqual([])
  await page.keyboard.press('Escape')
  await expect(page.locator('.profile')).toBeFocused()
  await page.evaluate(() => {
    const data = JSON.parse(sessionStorage.getItem('ucs.session'))
    sessionStorage.setItem('ucs.session', JSON.stringify({ ...data, end: Date.now() + 119000 }))
  })
  await expect(page.locator('#warning-extend')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#session-warning')).not.toBeVisible()
  await expect(page.locator('#remaining')).toHaveText(/^(30:00|29:5\d)$/)
})
test('편집기 키보드 탈출, 입력 오류와 미리보기 초점', async ({ page }) => {
  await page.goto('/')
  await page.goto('/notice-write.html')
  const body = page.locator('#rich-body .ql-editor')
  await page.fill('#subject', '키보드 테스트')
  await page.locator('#save-notice').press('Enter')
  await expect(body).toBeFocused()
  await expect(body).toHaveAttribute('aria-invalid', 'true')
  await page.keyboard.type('Text')
  await page.keyboard.press('Tab')
  await expect(page.locator('#attach')).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(body).toBeFocused()
  await page.locator('#preview').press('Enter')
  await expect(page.locator('h1')).toBeFocused()
  await page.locator('#return-edit').press('Enter')
  await expect(body).toBeFocused()
})
test('페이지 이동과 통계 표 대체 수단', async ({ page }) => {
  await page.goto('/')
  await page.selectOption('#period', '30')
  await page.locator('#chart-table').press('Enter')
  await expect(page.locator('#stat-rows tr')).toHaveCount(30)
  await expect(page.locator('#table')).toBeFocused()
  await page.goto('/members.html')
  await page.locator('#pages [data-page="2"]').press('Enter')
  await expect(page.locator('.list-head h2')).toBeFocused()
  await expect(page.locator('#page-summary')).toContainText('2페이지')
})

test('로그인 오류 안내 연결 및 정정', async ({ page }) => {
  await page.goto('/login.html')
  await page.fill('[name=login]', 'invalid')
  await page.fill('#password', 'invalid')
  await page.locator('#password').press('Enter')
  await expect(page.locator('#password')).toHaveAccessibleDescription(/아이디와 비밀번호/)
  await page.locator('#fill').press('Enter')
  await expect(page.locator('#password')).not.toHaveAttribute('aria-invalid', 'true')
  await expect(page.locator('#login-error')).toBeHidden()
})

test('상단 4단계 메뉴와 모바일 전환 후 키보드 탐색', async ({ page }) => {
  await page.addInitScript({ path: 'node_modules/axe-core/axe.min.js' })
  await page.goto('/top.html')
  const system = page.locator('[aria-controls=nav-system]')
  await expect(page.locator('#nav-system')).toBeHidden()
  await expect(system).toBeVisible()
  await system.focus()
  await expect(system).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('#nav-system a').first()).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('[aria-controls=nav-history]')).toBeFocused()
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'Enter', 'ArrowRight'])
    await page.keyboard.press(key)
  await expect(page.locator('#nav-access a').first()).toBeFocused()
  expect((await scan(page)).issues).toEqual([])
  await page.keyboard.press('Escape')
  await expect(system).toBeFocused()
  await expect(page.locator('#nav-system')).toBeHidden()
  await system.press('Enter')
  await page.locator('#nav-access a').first().press('Enter')
  await expect(page.locator('#search [name=status]')).toHaveValue('로그인')
  await expect(page.locator('#records [data-field=action]').first()).toHaveText('로그인')
  await expect(system).toHaveClass(/on-path/)
  await page.setViewportSize({ width: 360, height: 740 })
  await expect(page.locator('#account .layout-switch')).toHaveCount(1)
  await expect(system).toBeVisible()
  await system.press('Enter')
  const current = page.locator('#nav-access [aria-current=page]')
  await expect(current).toHaveText('로그인 이력')
  await expect(current).toBeVisible()
  await current.focus()
  await expect(current).toBeFocused()
  expect((await scan(page)).issues).toEqual([])
  await page.keyboard.press('Escape')
  await expect(system).toBeFocused()
  await expect(page.locator('#nav-system')).toBeHidden()
})
