// 포털 메뉴 관리 화면 전용 더미 데이터. 관리자 계정과 탐색 메뉴에는 연결하지 않는다.
export const roles = ['비회원', '일반회원', '기업회원', '기관회원']
export const maxDepth = 4
const members = roles.slice(1)

function item(id, name, children = [], allowed = roles) {
  return {
    id,
    name,
    type: children.length ? 'group' : 'page',
    enabled: true,
    visible: [...allowed],
    access: [...allowed],
    create: [],
    update: [],
    remove: [],
    url: children.length ? '' : '/portal/' + id,
    newTab: false,
    children,
  }
}

export function loadMenus() {
  return (
    JSON.parse(localStorage.getItem('ucs.demo.portalMenus')) ?? [
      item('about', '서비스 안내', [
        item('intro', '포털 소개'),
        item('usage', '이용 방법'),
        item('support', '이용 지원', [
          item('faq', '자주 묻는 질문'),
          {
            ...item('contact', '문의하기', [], members),
            create: [...members],
            update: [...members],
            remove: [...members],
          },
        ]),
      ]),
      item('services', '민원·신청', [
        item('apply', '민원 신청 안내'),
        item('education', '교육 프로그램', [
          item('courses', '교육 일정'),
          item(
            'enrol',
            '교육 신청',
            [
              { ...item('individual', '개인 신청', [], ['일반회원']), create: ['일반회원'] },
              { ...item('team', '단체 신청', [], roles.slice(2)), create: roles.slice(2) },
            ],
            members,
          ),
        ]),
        item('forms', '신청 서식'),
      ]),
      item('news', '소식·자료', [
        item('notices', '공지사항'),
        item('library', '자료실'),
        {
          ...item('krds', '대한민국 디자인 시스템'),
          type: 'link',
          url: 'https://www.krds.go.kr/',
          newTab: true,
        },
        { ...item('events', '행사 안내'), enabled: false },
      ]),
      item(
        'my',
        '나의 공간',
        [
          item('requests', '신청 내역', [], members),
          item('company', '기업 정보', [], ['기업회원']),
          item('agency', '기관 정보', [], ['기관회원']),
        ],
        members,
      ),
    ]
  )
}

export function safeUrl(value) {
  if (!value || /[\s\\\u0000-\u001F]/.test(value) || value.startsWith('//')) return false
  try {
    const url = new URL(value, location.href)
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
  } catch {
    return false
  }
}

export function flatten(tree, ancestors = []) {
  return tree.flatMap((node, index) => [
    { node, ancestors, index, siblings: tree, depth: ancestors.length + 1, parent: ancestors.at(-1) },
    ...flatten(node.children, [...ancestors, node]),
  ])
}
export const height = (node) => 1 + Math.max(0, ...node.children.map(height))

// 모든 이동 경로(드래그, 버튼, 상위 메뉴 선택)에서 같은 트리 제약을 사용한다.
export function destinationError(node, parent, siblings) {
  if (parent && (node === parent.node || parent.ancestors.includes(node)))
    return '자기 자신이나 하위 메뉴 아래로 이동할 수 없습니다.'
  if ((parent?.depth || 0) + height(node) > maxDepth)
    return '하위 메뉴를 포함해 최대 4단계까지 만들 수 있습니다.'
  if (siblings.some((other) => other.id !== node.id && other.name === node.name))
    return '같은 위치에 이름이 같은 메뉴가 있습니다.'
  return ''
}

export function planMove(tree, id, targetId, position) {
  const rows = flatten(tree)
  const find = (id) => rows.find((r) => r.node.id === id)
  const from = find(id)
  let to = find(targetId)
  if (!from || !to) return { error: '이동할 메뉴를 찾을 수 없습니다.' }
  const { node, parent, index, siblings } = from
  if (['indent', 'up', 'down', 'outdent'].includes(position)) {
    if (position === 'outdent') {
      if (!parent) return { error: '이미 최상위 메뉴입니다.' }
      to = find(parent.id)
      position = 'after'
    } else {
      const sibling = siblings[index + (position === 'down' ? 1 : -1)]
      if (!sibling)
        return { error: position === 'down' ? '마지막 메뉴입니다.' : '앞에 위치한 메뉴가 없습니다.' }
      to = find(sibling.id)
      position = { up: 'before', down: 'after', indent: 'inside' }[position]
    }
  }
  if (node === to.node) return { error: '다른 위치로 이동하세요.' }
  const inside = position === 'inside'
  const nextParent = inside ? to : find(to.parent?.id)
  const list = inside ? to.node.children : to.siblings
  const error = destinationError(node, nextParent, list)
  if (error) return { error }
  let offset = inside ? list.length : to.index + Number(position === 'after')
  if (list === siblings && offset > index) offset--
  if (list === siblings && offset === index) return { error: '이미 이 위치에 있습니다.' }
  return {
    apply() {
      siblings.splice(index, 1)
      list.splice(offset, 0, node)
    },
  }
}
