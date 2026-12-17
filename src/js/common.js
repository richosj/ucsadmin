import {
  createIcons,
  PanelLeft,
  PanelTop,
  FolderOpen,
  House,
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  Clock3,
  Bell,
  UserRound,
  LogOut,
  LayoutDashboard,
  Users,
  Megaphone,
  MessagesSquare,
  ChartNoAxesCombined,
  ShieldCheck,
  History,
  Settings,
  BookOpen,
  CalendarDays,
  RefreshCw,
  UserRoundCheck,
  FileText,
  FileSpreadsheet,
  ImageUp,
  Pencil,
  Paperclip,
  List,
  ArrowLeft,
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  ListOrdered,
  Quote,
  Link2,
  RemoveFormatting,
  MessageCircleMore,
  Download,
  X,
  Search,
  Plus,
  Trash2,
  Eye,
  Copy,
  ArrowUpRight,
  RotateCcw,
} from 'lucide'
import { setupNavigation } from './navigation.js'
import { $, $$, escape, toast, confirmAction } from './ui.js'
import {
  begin,
  end,
  session,
  current,
  settings,
  waiting,
  me,
  isSuper,
  canEdit,
  read,
  log,
} from './store.js'

const page = document.body.dataset.page
createIcons({
  icons: {
    PanelLeft,
    PanelTop,
    FolderOpen,
    House,
    ChevronRight,
    ChevronDown,
    ChevronLeft,
    Clock3,
    Bell,
    UserRound,
    LogOut,
    LayoutDashboard,
    Users,
    Megaphone,
    MessagesSquare,
    ChartNoAxesCombined,
    ShieldCheck,
    History,
    Settings,
    BookOpen,
    CalendarDays,
    RefreshCw,
    UserRoundCheck,
    FileText,
    FileSpreadsheet,
    ImageUp,
    Pencil,
    Paperclip,
    List,
    ArrowLeft,
    Undo2,
    Redo2,
    Bold,
    Italic,
    Underline,
    Strikethrough,
    AlignLeft,
    AlignCenter,
    AlignRight,
    ListOrdered,
    Quote,
    Link2,
    RemoveFormatting,
    MessageCircleMore,
    Download,
    X,
    Search,
    Plus,
    Trash2,
    Eye,
    Copy,
    ArrowUpRight,
    RotateCcw,
  },
  attrs: { 'aria-hidden': 'true', 'stroke-width': 1.8 },
})
$$('[data-brand]').forEach((el) => (el.textContent = settings.name))
document.title += ' | ' + settings.name

function setupMasthead() {
  const masthead = $('#krds-masthead')
  if (!masthead) return
  const toggle = $('[data-action="masthead"]', masthead)
  const help = $('#masthead-body', masthead)
  function setExpanded(open) {
    help.hidden = !open
    toggle.setAttribute('aria-expanded', String(open))
    $('.sr-only', toggle).textContent = open ? '닫힘' : '열림'
  }
  toggle.addEventListener('click', () => setExpanded(help.hidden))
  masthead.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || help.hidden) return
    setExpanded(false)
    toggle.focus()
  })

  // 줄바꿈과 안내 펼침에 맞춰 고정 헤더, 메뉴, 본문의 시작 위치를 함께 조정한다.
  function syncHeight() {
    const height = masthead.getBoundingClientRect().height
    document.documentElement.style.setProperty('--masthead-height', height + 'px')
    if (help.scrollHeight > help.clientHeight) help.tabIndex = 0
    else help.removeAttribute('tabindex')
  }
  syncHeight()
  new ResizeObserver(syncHeight).observe(masthead)
}
setupMasthead()

function loginPage() {
  end()
  location.replace('./login.html')
}
if (page !== 'login') {
  if (!me) {
    sessionStorage.setItem('ucs.next', location.pathname + location.search)
    loginPage()
  } else if (!isSuper && (['admins', 'settings'].includes(page) || page.startsWith('admin-')))
    location.replace('./index.html')
  else setup()
}

function setup() {
  document.body.classList.add('ready')
  if (!isSuper) $$('[data-super]').forEach((el) => (el.hidden = true))
  if (!canEdit) $$('[data-edit]').forEach((el) => (el.hidden = true))
  $('[data-username]').textContent = me.name
  $('.profile').setAttribute('aria-label', me.name + ' 님 내 계정 메뉴')
  $('[data-role]').textContent = me.role
  setupNavigation(page, closePopups)
  function closePopups() {
    $$('.popup').forEach((el) => (el.hidden = true))
    $$('[data-popup]').forEach((el) => el.setAttribute('aria-expanded', 'false'))
  }
  document.addEventListener('click', (e) => {
    const button = e.target.closest('[data-popup]')
    if (!button && e.target.closest('.popup')) return
    const open = button?.getAttribute('aria-expanded') === 'false'
    closePopups()
    if (open) {
      $('#' + button.dataset.popup).hidden = false
      button.setAttribute('aria-expanded', 'true')
    }
  })
  document.addEventListener('focusin', (e) => {
    const trigger = $('[data-popup][aria-expanded=true]')
    if (trigger && !trigger.closest('.popup-wrap').contains(e.target) && !e.target.closest('dialog'))
      closePopups()
  })
  document.addEventListener('keydown', (e) => {
    if ($('dialog[open]')) return
    if (e.key !== 'Escape') return
    const trigger = $('[data-popup][aria-expanded=true]')
    closePopups()
    trigger?.focus()
  })
  function notifications() {
    const count = waiting()
    $$('[data-waiting]').forEach((el) => (el.textContent = count))
    $('#alarm').setAttribute(
      'aria-label',
      settings.notification ? '알림, 미답변 문의 ' + count + '건' : '알림 꺼짐',
    )
    $('#alarm').classList.toggle('unread', !!count && settings.notification)
    $('#alert-list').innerHTML = !settings.notification
      ? '<p>알림이 꺼져 있습니다.</p>'
      : count
        ? '<a href="./inquiries.html?status=답변대기">답변을 기다리는 문의 ' +
          count +
          '건</a>' +
          read('inquiries')
            .filter((q) => !q.reply)
            .slice(0, 3)
            .map((q) => '<a href="./inquiry-read.html?id=' + q.id + '">' + escape(q.title) + '</a>')
            .join('')
        : '<p>새 알림이 없습니다.</p>'
  }
  notifications()
  document.addEventListener('ucs:updated', notifications)
  $$('[data-logout]').forEach(
    (button) =>
      (button.onclick = async () => {
        if (await confirmAction('로그아웃하시겠습니까?', '로그아웃')) {
          log('로그아웃', '관리자 시스템')
          loginPage()
        }
      }),
  )
  const warning = $('#session-warning')
  let warned = false
  const tick = () => {
    const left = Math.ceil(((session()?.end || 0) - Date.now()) / 1000)
    if (left <= 0) return loginPage()
    $('#remaining').textContent = [Math.floor(left / 60), left % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':')
    $('#compact-time').textContent = $('#remaining').textContent
    if (left <= 120 && !warned && !$('dialog[open]')) {
      warned = true
      warning.showModal()
    }
    $('#warning-time').textContent = $('#remaining').textContent
  }
  tick()
  setInterval(tick, 1000)
  function extend() {
    if (!current()) return loginPage()
    if (warning.open) warning.close()
    warned = false
    begin(me.id)
    tick()
    toast('로그인 시간이 연장되었습니다.')
  }
  for (const btn of $$('#extend,#compact-extend,#warning-extend')) btn.onclick = extend
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) location.reload()
  })
  window.addEventListener('storage', (e) => {
    if (['ucs.v1.admins', 'ucs.v1.settings'].includes(e.key)) location.reload()
  })
  if (sessionStorage.getItem('ucs.toast')) {
    toast(sessionStorage.getItem('ucs.toast'))
    sessionStorage.removeItem('ucs.toast')
  }
}
