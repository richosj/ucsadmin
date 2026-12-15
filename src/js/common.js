import {
  createIcons,
  Menu,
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
    Menu,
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
  $('[data-role]').textContent = me.role
  const small = matchMedia('(max-width: 900px)')
  const toggleMenu = (open) => {
    document.body.classList.toggle('collapsed', !open)
    $('.scrim').hidden = !small.matches || !open
    $('#menu-btn').setAttribute('aria-expanded', String(open))
    $('#menu-btn').setAttribute('aria-label', open ? '메뉴 접기' : '메뉴 열기')
    $('#sidebar').inert = !open
    $('main').inert = small.matches && open
  }
  toggleMenu(!small.matches && sessionStorage.getItem('ucs.collapsed') !== 'true')
  small.onchange = () => toggleMenu(!small.matches)
  $('#menu-btn').onclick = () => {
    const open = document.body.classList.contains('collapsed')
    toggleMenu(open)
    if (!small.matches) sessionStorage.setItem('ucs.collapsed', !open)
  }
  $('.scrim').onclick = () => toggleMenu(false)
  const closePopups = () => {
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
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return
    if (small.matches) toggleMenu(false)
    closePopups()
  })
  function notifications() {
    const count = waiting()
    $$('[data-waiting]').forEach((el) => (el.textContent = count))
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
  const tick = () => {
    const left = Math.ceil(((session()?.end || 0) - Date.now()) / 1000)
    if (left <= 0) return loginPage()
    $('#remaining').textContent = [Math.floor(left / 60), left % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':')
  }
  tick()
  setInterval(tick, 1000)
  $('#extend').onclick = () => {
    if (!current()) return loginPage()
    begin(me.id)
    tick()
    toast('로그인 시간이 연장되었습니다.')
  }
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
