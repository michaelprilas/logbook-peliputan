import React, { useState, useMemo, useRef, useEffect, useCallback, startTransition } from 'react';
import pkpLogo from './assets/logo-pkp.svg';
import initialActivities from './data/activities.json';
import initialNews from './data/news.json';
import gryaData from './data/grya.json';
import { fetchLiveActivities, fetchLiveNews } from './utils/googleSheetSync';
import CoverageMap from './components/CoverageMap';
import { SegmentedControl, TabBar } from 'glisse';
import {
  Search,
  Calendar,
  MapPin,
  Users,
  Video,
  Newspaper,
  Copy,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  ArrowUpRight,
  ArrowLeft,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download,
  X,
  FileText,
  FileSpreadsheet,
  FolderArchive,
  Layers,
  Wrench,
  LayoutDashboard,
  Filter,
  PieChart,
  CalendarDays,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Minus,
  RotateCcw,
  Sparkles,
  Clock,
  RefreshCw,
  Info,
  Eye,
  TrendingUp,
  Flame,
  BookOpen,
  Share2,
  Image as ImageIcon
} from 'lucide-react';

const MONTH_ORDER = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const NAV_ITEMS = [
  { id: 'search', label: 'Pencarian', short: 'Cari', icon: Search },
  { id: 'dashboard', label: 'Dashboard', short: 'Dashboard', icon: LayoutDashboard },
  { id: 'rekapitulasi', label: 'Rekap', short: 'Rekap', icon: FileText },
  { id: 'berita', label: 'Berita', short: 'Berita', icon: Newspaper },
  { id: 'tim', label: 'Tim', short: 'Tim', icon: Users },
];

const EXTERNAL_LINKS = [
  {
    href: 'https://docs.google.com/spreadsheets/d/16Q_Mrbs2oHPMv-xcCaB9zJ5_JMjAfr9F/edit?usp=sharing&ouid=110437050343134361164&rtpof=true&sd=true',
    title: 'Database Logbook', desc: 'Google Sheet logbook peliputan', icon: FileSpreadsheet, color: '#216950'
  },
  {
    href: 'https://docs.google.com/spreadsheets/d/19BIJfZg3ZzV4uDEAbQg77LDBzQtxYr2O3BQbYmy5caU/edit?usp=sharing',
    title: 'Database Berita', desc: 'Google Sheet arsip rilis berita', icon: FileSpreadsheet, color: '#216950'
  },
  {
    href: 'https://kemenpkp-my.sharepoint.com/:f:/g/personal/michael_simanjuntak_pkp_go_id/IgBnGmV91qZ8SIBsyncviMcnAXid1tndVpqlDekxtrBpaD0?e=t1CM9D',
    title: 'Dokumentasi', desc: 'Folder arsip foto & video (SharePoint)', icon: FolderArchive, color: '#0f172a'
  },
];

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const formatLongDate = (iso) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (isNaN(dt)) return iso;
  return `${DAY_NAMES[dt.getDay()]}, ${d} ${MONTH_ORDER[m - 1]} ${y}`;
};

const DEFAULT_REKAP_SORT = { field: 'nomor', direction: 'desc' };

// Navigation controls live in their own small components so that moving the
// glass thumb only re-renders the control, not the whole app.
const navValueFor = (menu) => (NAV_ITEMS.some(n => n.id === menu) ? menu : null);

const useNavSelection = (current, onNavigate) => {
  const [sel, setSel] = useState(navValueFor(current));
  useEffect(() => { setSel(navValueFor(current)); }, [current]);
  const change = useCallback((id) => { setSel(id); onNavigate(id); }, [onNavigate]);
  return [sel, change];
};

const DesktopNav = React.memo(function DesktopNav({ current, onNavigate }) {
  const [sel, change] = useNavSelection(current, onNavigate);
  return (
    <SegmentedControl
      size="lg"
      className="glass-nav"
      value={sel}
      onValueChange={change}
      items={NAV_ITEMS.map(({ id, label, icon: Icon }) => ({
        value: id,
        label: (
          <span className="inline-flex items-center gap-1.5 px-1.5 text-[13px] font-bold whitespace-nowrap">
            <Icon className="hidden xl:block w-4 h-4 shrink-0" aria-hidden="true" />
            {label}
          </span>
        ),
      }))}
    />
  );
});

const MobileTabBar = React.memo(function MobileTabBar({ current, onNavigate }) {
  const [sel, change] = useNavSelection(current, onNavigate);
  return (
    <TabBar
      className="glass-tabbar"
      value={sel}
      onValueChange={change}
      items={NAV_ITEMS.map(({ id, short, icon: Icon }) => ({
        value: id,
        label: short,
        icon: <Icon className="w-5 h-5" aria-hidden="true" />,
      }))}
    />
  );
});

// Pages in the "Lainnya" menu that are still being built (under maintenance)
const MAINTENANCE_PAGES = [
  { id: 'laporan', title: 'Laporan Pimpinan', desc: 'Format rekap untuk pimpinan', icon: FileText,
    heading: 'Modul Laporan Berkala Pimpinan', body: 'Fitur format laporan berkala resmi untuk pimpinan sedang disiapkan.' },
  { id: 'webbanner', title: 'Webbanner & Infografis', desc: 'Arsip desain banner web dan infografis', icon: ImageIcon,
    heading: 'Webbanner & Infografis', body: 'Galeri arsip webbanner dan infografis Biro Komunikasi Publik sedang disiapkan.' },
  { id: 'grya', title: 'Majalah GRYA', desc: 'Edisi majalah dari pkp.go.id', icon: BookOpen, ready: true },
];
const MAINTENANCE_IDS = MAINTENANCE_PAGES.filter(m => !m.ready).map(m => m.id);

const formatSyncTime = (iso) => {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  const wib = new Date(d.getTime() + (7 * 60 + d.getTimezoneOffset()) * 60000);
  return `${wib.getDate()} ${MONTH_ORDER[wib.getMonth()]} ${wib.getFullYear()}, ${String(wib.getHours()).padStart(2, '0')}.${String(wib.getMinutes()).padStart(2, '0')} WIB`;
};

// Split article text into readable paragraphs. Uses line breaks when present;
// otherwise groups sentences (~3 per paragraph) for text scraped as one block.
const toParagraphs = (text) => {
  const lines = (text || '').split(/\n+/).map(t => t.trim()).filter(Boolean);
  if (lines.length !== 1 || lines[0].length < 400) return lines;
  const parts = lines[0].split(/(?<=[.!?]["”’)]?)\s+(?=["“]?[A-Z])/);
  const sentences = [];
  for (const part of parts) {
    const prev = sentences[sentences.length - 1];
    if (prev && /\b[A-Z][A-Za-z]{0,3}\.$/.test(prev)) sentences[sentences.length - 1] = `${prev} ${part}`;
    else sentences.push(part);
  }
  const paras = [];
  let cur = [];
  for (const sentence of sentences) {
    cur.push(sentence);
    if (cur.length >= 3 || cur.join(' ').length >= 320) { paras.push(cur.join(' ')); cur = []; }
  }
  if (cur.length) paras.push(cur.join(' '));
  return paras;
};

export default function App() {
  const [activities, setActivities] = useState(initialActivities);

  // Navigation: 'search' (default) | 'dashboard' | 'rekapitulasi' | 'laporan' | 'tim'
  const [currentMenu, setCurrentMenu] = useState('search');
  const [menuHistory, setMenuHistory] = useState(['search']);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const searchInputRef = useRef(null);

  // "/" focuses the search box (jumps to the Pencarian view if needed)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      e.preventDefault();
      setCurrentMenu('search');
      requestAnimationFrame(() => searchInputRef.current?.focus());
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Search state for "Pencarian Kegiatan"
  const [searchQuery, setSearchQuery] = useState('');

  // Filter state for "Rekapitulasi Kegiatan" (Table)
  const [rekapSearch, setRekapSearch] = useState('');
  
  // Multi-select months: empty array means ALL months selected
  const [selectedMonths, setSelectedMonths] = useState([]);
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState(false);
  const monthPickerRef = useRef(null);

  const [selectedNewsStatus, setSelectedNewsStatus] = useState('all');
  const [isNewsStatusPickerOpen, setIsNewsStatusPickerOpen] = useState(false);
  const newsStatusPickerRef = useRef(null);

  const [selectedVideoStatus, setSelectedVideoStatus] = useState('all');
  const [isVideoStatusPickerOpen, setIsVideoStatusPickerOpen] = useState(false);
  const videoStatusPickerRef = useRef(null);

  const [selectedProvince, setSelectedProvince] = useState('all');
  const [isProvincePickerOpen, setIsProvincePickerOpen] = useState(false);
  const [provinceSearch, setProvinceSearch] = useState('');
  const provincePickerRef = useRef(null);

  // Multi-select officers: empty array means ALL officers selected (AND logic)
  const [selectedOfficers, setSelectedOfficers] = useState([]);
  const [isOfficerPickerOpen, setIsOfficerPickerOpen] = useState(false);
  const [officerSearch, setOfficerSearch] = useState('');
  const officerPickerRef = useRef(null);

  // Sort state for "Rekapitulasi Kegiatan" (Table)
  const [rekapSort, setRekapSort] = useState(DEFAULT_REKAP_SORT);
  const [isSortPickerOpen, setIsSortPickerOpen] = useState(false);
  const sortPickerRef = useRef(null);

  // Detail Drawer state
  const [selectedDetailItem, setSelectedDetailItem] = useState(null);

  // Copy status per activity id
  const [copyStatus, setCopyStatus] = useState({});

  // News states for "Halaman Berita"
  const [news, setNews] = useState(initialNews);
  const [selectedNewsYear, setSelectedNewsYear] = useState('2026');
  const [newsSearch, setNewsSearch] = useState('');
  const [newsSort, setNewsSort] = useState('newest'); // 'newest' | 'popular' | 'oldest'
  const [isNewsSortPickerOpen, setIsNewsSortPickerOpen] = useState(false);
  const newsSortPickerRef = useRef(null);
  const [selectedNewsDetail, setSelectedNewsDetail] = useState(null);
  const [newsCopyStatus, setNewsCopyStatus] = useState({});
  const [newsLimit, setNewsLimit] = useState(30);

  // Hover state for Dashboard Monthly Bar Chart (null when not hovering)
  const [hoveredMonth, setHoveredMonth] = useState(null);

  // Interactive Calendar State in Dashboard (default to today)
  const todayDateStr = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const [calendarMonth, setCalendarMonth] = useState(() => new Date().getMonth());
  const [calendarYear, setCalendarYear] = useState(() => new Date().getFullYear());
  const [isCalendarMonthPickerOpen, setIsCalendarMonthPickerOpen] = useState(false);
  const calendarMonthPickerRef = useRef(null);
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  });

  // Live Sync states
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState(null);
  const [syncToast, setSyncToast] = useState(null);

  // Live Sync function: directly queries Google Sheets with fallback to /api/sync
  const triggerLiveSync = useCallback(async (isManual = false) => {
    setIsSyncing(true);
    let success = false;
    let actCount = 0;

    try {
      // 1. Direct fetch from Google Sheet (works on GitHub Pages & Localhost)
      const liveActivities = await fetchLiveActivities();
      if (Array.isArray(liveActivities) && liveActivities.length > 0) {
        setActivities(liveActivities);
        actCount = liveActivities.length;
        success = true;
      }
    } catch (directErr) {
      console.warn('Direct Google Sheet fetch failed, trying local middleware fallback...', directErr);
      // 2. Fallback to /api/sync if on local dev server
      try {
        const res = await fetch('/api/sync', { cache: 'no-store' });
        const result = await res.json();
        if (result.success && Array.isArray(result.data) && result.data.length > 0) {
          setActivities(result.data);
          actCount = result.data.length;
          success = true;
        }
      } catch (localErr) {
        console.warn('Local sync fallback failed:', localErr);
      }
    }

    // Also update news in background
    try {
      const liveNews2026 = await fetchLiveNews();
      if (Array.isArray(liveNews2026) && liveNews2026.length > 0) {
        setNews(prev => {
          const non2026 = prev.filter(n => n.tahun !== '2026');
          return [...liveNews2026, ...non2026];
        });
      }
    } catch {
      // Optional news sync failure is non-fatal
    }

    setIsSyncing(false);

    if (success) {
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} WIB`;
      setLastSyncTime(timeStr);

      if (isManual) {
        setSyncToast({
          type: 'success',
          message: `Live Sync berhasil! ${actCount} kegiatan terdata langsung dari Google Sheet.`
        });
        setTimeout(() => setSyncToast(null), 4000);
      }
    } else if (isManual) {
      setSyncToast({
        type: 'error',
        message: 'Tidak dapat terhubung ke Google Sheet saat ini. Menampilkan data tersimpan.'
      });
      setTimeout(() => setSyncToast(null), 4000);
    }
  }, []);

  // Run live sync immediately on mount, on tab visibility change, and periodically every 45s
  useEffect(() => {
    triggerLiveSync(false);
    const interval = setInterval(() => triggerLiveSync(false), 45000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerLiveSync(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [triggerLiveSync]);

  // Close all popovers and dropdowns whenever currentMenu changes to prevent stuck states
  useEffect(() => {
    setIsDropdownOpen(false);
    setIsMonthPickerOpen(false);
    setIsNewsStatusPickerOpen(false);
    setIsVideoStatusPickerOpen(false);
    setIsProvincePickerOpen(false);
    setIsOfficerPickerOpen(false);
    setIsNewsSortPickerOpen(false);
    setIsCalendarMonthPickerOpen(false);
  }, [currentMenu]);

  // Navigate menu helper that immediately closes dropdown and transitions page non-blockingly
  const mainRef = useRef(null);
  const navTimerRef = useRef(null);
  const navigateRef = useRef(null);
  const onNavigate = useCallback((menu) => navigateRef.current?.(menu), []);

  const navigateMenu = (menu) => {
    setIsDropdownOpen(false);
    setIsMonthPickerOpen(false);
    setIsNewsStatusPickerOpen(false);
    setIsVideoStatusPickerOpen(false);
    setIsProvincePickerOpen(false);
    setIsOfficerPickerOpen(false);
    setIsNewsSortPickerOpen(false);
    setIsCalendarMonthPickerOpen(false);
    clearTimeout(navTimerRef.current);
    const main = mainRef.current;
    if (main) main.style.opacity = '0';
    // Let the glass thumb move first; render the (heavier) next page once it has settled
    navTimerRef.current = setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'instant' });
      setMenuHistory(prev => (prev[prev.length - 1] === menu ? prev : [...prev, menu]));
      setCurrentMenu(menu);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (mainRef.current) mainRef.current.style.opacity = '1';
      }));
    }, 200);
  };
  navigateRef.current = navigateMenu;

  // Functional Back Handler
  const goBack = useCallback(() => {
    if (selectedDetailItem) {
      setSelectedDetailItem(null);
      return;
    }
    if (selectedNewsDetail) {
      setSelectedNewsDetail(null);
      return;
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (menuHistory.length > 1) {
      const newHistory = [...menuHistory];
      newHistory.pop(); // Pop current
      const prev = newHistory[newHistory.length - 1] || 'search';
      setMenuHistory(newHistory);
      startTransition(() => {
        setCurrentMenu(prev);
      });
    } else {
      startTransition(() => {
        setCurrentMenu('search');
      });
    }
  }, [selectedDetailItem, selectedNewsDetail, menuHistory]);

  // Close dropdowns on outside click or touch
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
      if (monthPickerRef.current && !monthPickerRef.current.contains(event.target)) {
        setIsMonthPickerOpen(false);
      }
      if (newsStatusPickerRef.current && !newsStatusPickerRef.current.contains(event.target)) {
        setIsNewsStatusPickerOpen(false);
      }
      if (videoStatusPickerRef.current && !videoStatusPickerRef.current.contains(event.target)) {
        setIsVideoStatusPickerOpen(false);
      }
      if (provincePickerRef.current && !provincePickerRef.current.contains(event.target)) {
        setIsProvincePickerOpen(false);
      }
      if (officerPickerRef.current && !officerPickerRef.current.contains(event.target)) {
        setIsOfficerPickerOpen(false);
      }
      if (sortPickerRef.current && !sortPickerRef.current.contains(event.target)) {
        setIsSortPickerOpen(false);
      }
      if (newsSortPickerRef.current && !newsSortPickerRef.current.contains(event.target)) {
        setIsNewsSortPickerOpen(false);
      }
      if (calendarMonthPickerRef.current && !calendarMonthPickerRef.current.contains(event.target)) {
        setIsCalendarMonthPickerOpen(false);
      }
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelectedDetailItem(null);
        setSelectedNewsDetail(null);
        setIsDropdownOpen(false);
        setIsMonthPickerOpen(false);
        setIsNewsStatusPickerOpen(false);
        setIsVideoStatusPickerOpen(false);
        setIsProvincePickerOpen(false);
        setIsOfficerPickerOpen(false);
        setIsSortPickerOpen(false);
        setIsNewsSortPickerOpen(false);
        setIsCalendarMonthPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // R-32: Auto-focus first interactive element when drawer dialog opens
  useEffect(() => {
    if (selectedDetailItem || selectedNewsDetail) {
      const timer = setTimeout(() => {
        const dialog = document.querySelector('[role="dialog"]');
        if (dialog) {
          const firstBtn = dialog.querySelector('button');
          firstBtn?.focus();
        }
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [selectedDetailItem, selectedNewsDetail]);

  // Helper to format nomor without .0
  const cleanNomor = (nomor) => {
    if (!nomor) return '';
    return String(nomor).replace(/\.0$/, '');
  };

  // Helper for initials
  const getInitials = (name) => {
    if (!name) return '??';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };

  // Officer Leaderboard calculation & peak months
  const officerStats = useMemo(() => {
    const counts = {};
    activities.forEach(item => {
      item.petugas.forEach(p => {
        const name = p.trim();
        if (!name || name === '-') return;
        counts[name] = (counts[name] || 0) + 1;
      });
    });
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [activities]);

  const maxOfficerCount = useMemo(() => {
    return officerStats.length > 0 ? officerStats[0].count : 1;
  }, [officerStats]);

  // Officer peak month calculation
  const officerPeakMonths = useMemo(() => {
    const map = {};
    activities.forEach(item => {
      item.petugas.forEach(p => {
        const name = p.trim();
        if (!name || name === '-') return;
        if (!map[name]) map[name] = {};
        map[name][item.bulan] = (map[name][item.bulan] || 0) + 1;
      });
    });
    const peaks = {};
    Object.entries(map).forEach(([name, mCounts]) => {
      let topMonth = 'Juli';
      let topCount = 0;
      Object.entries(mCounts).forEach(([m, c]) => {
        if (c > topCount) {
          topCount = c;
          topMonth = m;
        }
      });
      peaks[name] = topMonth;
    });
    return peaks;
  }, [activities]);

  // Unique lists for dropdowns in Rekapitulasi
  const provinces = useMemo(() => {
    const set = new Set();
    activities.forEach(a => {
      if (a.provinsi && a.provinsi.trim()) {
        set.add(a.provinsi.trim());
      }
    });
    return Array.from(set).sort();
  }, [activities]);

  const provinceCounts = useMemo(() => {
    const map = {};
    activities.forEach(a => {
      const p = a.provinsi?.trim();
      if (p) {
        map[p] = (map[p] || 0) + 1;
      }
    });
    return map;
  }, [activities]);

  const filteredProvinces = useMemo(() => {
    if (!provinceSearch.trim()) return provinces;
    const q = provinceSearch.toLowerCase().trim();
    return provinces.filter(p => p.toLowerCase().includes(q));
  }, [provinces, provinceSearch]);

  const activeMonths = useMemo(() => {
    const present = new Set(activities.map(a => a.bulan));
    return MONTH_ORDER.filter(m => present.has(m));
  }, [activities]);

  // Month counts for the multi-select picker & Dashboard chart
  const monthCounts = useMemo(() => {
    const map = {};
    activities.forEach(a => {
      if (a.bulan) {
        map[a.bulan] = (map[a.bulan] || 0) + 1;
      }
    });
    return map;
  }, [activities]);

  const maxMonthCount = useMemo(() => {
    const counts = Object.values(monthCounts);
    return counts.length > 0 ? Math.max(...counts) : 1;
  }, [monthCounts]);

  // Find peak month
  const peakMonth = useMemo(() => {
    let topM = 'Maret';
    let topC = 0;
    Object.entries(monthCounts).forEach(([m, c]) => {
      if (c > topC) {
        topC = c;
        topM = m;
      }
    });
    return { name: topM, count: topC };
  }, [monthCounts]);

  // Month multi-select toggler
  const toggleMonth = (month) => {
    setSelectedMonths(prev => {
      if (prev.includes(month)) {
        return prev.filter(m => m !== month);
      } else {
        return [...prev, month];
      }
    });
  };

  const selectQuarter = (quarterMonths) => {
    setSelectedMonths(quarterMonths);
  };

  // Officer multi-select toggler
  const toggleOfficer = (name) => {
    setSelectedOfficers(prev => {
      if (prev.includes(name)) {
        return prev.filter(o => o !== name);
      } else {
        return [...prev, name];
      }
    });
  };

  // Reset all filters in Rekapitulasi
  const resetRekapFilters = () => {
    setRekapSearch('');
    setSelectedMonths([]);
    setSelectedNewsStatus('all');
    setSelectedVideoStatus('all');
    setSelectedProvince('all');
    setSelectedOfficers([]);
    setProvinceSearch('');
    setRekapSort(DEFAULT_REKAP_SORT);
    setIsMonthPickerOpen(false);
    setIsNewsStatusPickerOpen(false);
    setIsVideoStatusPickerOpen(false);
    setIsProvincePickerOpen(false);
    setIsOfficerPickerOpen(false);
    setIsSortPickerOpen(false);
  };

  // Active filters count
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (rekapSearch.trim()) count++;
    if (selectedMonths.length > 0) count++;
    if (selectedNewsStatus !== 'all') count++;
    if (selectedVideoStatus !== 'all') count++;
    if (selectedProvince !== 'all') count++;
    if (selectedOfficers.length > 0) count++;
    if (rekapSort.field !== DEFAULT_REKAP_SORT.field || rekapSort.direction !== DEFAULT_REKAP_SORT.direction) count++;
    return count;
  }, [rekapSearch, selectedMonths, selectedNewsStatus, selectedVideoStatus, selectedProvince, selectedOfficers, rekapSort]);

  // Results for "Pencarian Kegiatan" (1-column cards)
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const query = searchQuery.toLowerCase();
    return activities.filter(item => {
      const matchTitle = item.kegiatan.toLowerCase().includes(query);
      const matchLoc = (item.lokasi || '').toLowerCase().includes(query);
      const matchOfficers = item.petugas.some(p => p.toLowerCase().includes(query));
      const matchNews = (item.judul_berita || '').toLowerCase().includes(query);
      const matchNomor = cleanNomor(item.nomor) === query.trim();
      return matchTitle || matchLoc || matchOfficers || matchNews || matchNomor;
    }).reverse(); // newest first
  }, [activities, searchQuery]);

  // Filtered results for "Rekapitulasi Kegiatan" (Table)
  const rekapResults = useMemo(() => {
    return activities.filter(item => {
      if (rekapSearch.trim()) {
        const query = rekapSearch.toLowerCase();
        const matchTitle = item.kegiatan.toLowerCase().includes(query);
        const matchLoc = (item.lokasi || '').toLowerCase().includes(query);
        const matchOfficers = item.petugas.some(p => p.toLowerCase().includes(query));
        const matchNews = (item.judul_berita || '').toLowerCase().includes(query);
        const matchNomor = cleanNomor(item.nomor) === query.trim();
        if (!matchTitle && !matchLoc && !matchOfficers && !matchNews && !matchNomor) return false;
      }

      // Multi-select month filter
      if (selectedMonths.length > 0 && !selectedMonths.includes(item.bulan)) {
        return false;
      }

      if (selectedNewsStatus === 'with_news' && !item.ada_berita) return false;
      if (selectedNewsStatus === 'no_news' && item.ada_berita) return false;
      if (selectedVideoStatus === 'with_video' && !item.ada_video) return false;
      if (selectedVideoStatus === 'no_video' && item.ada_video) return false;
      if (selectedProvince !== 'all' && item.provinsi !== selectedProvince) return false;

      // Multi-select officer filter: AND logic (harus bertugas bersama)
      if (selectedOfficers.length > 0 && !selectedOfficers.every(officer => item.petugas.includes(officer))) {
        return false;
      }

      return true;
    });
  }, [
    activities,
    rekapSearch,
    selectedMonths,
    selectedNewsStatus,
    selectedVideoStatus,
    selectedProvince,
    selectedOfficers
  ]);

  // Sort Options for Rekapitulasi Table
  const SORT_OPTIONS = [
    { id: 'nomor-asc', field: 'nomor', direction: 'asc', label: 'Nomor (1 → Terakhir)' },
    { id: 'nomor-desc', field: 'nomor', direction: 'desc', label: 'Nomor (Terakhir → 1)' },
    { id: 'tanggal-desc', field: 'tanggal', direction: 'desc', label: 'Tanggal (Terbaru → Terlama)' },
    { id: 'tanggal-asc', field: 'tanggal', direction: 'asc', label: 'Tanggal (Terlama → Terbaru)' },
    { id: 'kegiatan-asc', field: 'kegiatan', direction: 'asc', label: 'Nama Kegiatan (A → Z)' },
    { id: 'kegiatan-desc', field: 'kegiatan', direction: 'desc', label: 'Nama Kegiatan (Z → A)' },
    { id: 'lokasi-asc', field: 'lokasi', direction: 'asc', label: 'Lokasi (A → Z)' },
    { id: 'petugas-asc', field: 'petugas', direction: 'asc', label: 'Petugas (A → Z)' },
    { id: 'berita-desc', field: 'berita', direction: 'desc', label: 'Status Berita (Ada Dahulu)' },
    { id: 'video-desc', field: 'video', direction: 'desc', label: 'Status Video (Ada Dahulu)' },
  ];

  const handleToggleSort = (field) => {
    setRekapSort(prev => {
      if (prev.field === field) {
        return { field, direction: prev.direction === 'asc' ? 'desc' : 'asc' };
      }
      const defaultDesc = ['tanggal', 'berita', 'video'].includes(field);
      return { field, direction: defaultDesc ? 'desc' : 'asc' };
    });
  };

  const currentSortLabel = useMemo(() => {
    const found = SORT_OPTIONS.find(opt => opt.field === rekapSort.field && opt.direction === rekapSort.direction);
    return found ? found.label : `${rekapSort.field} (${rekapSort.direction})`;
  }, [rekapSort]);

  // Sorted results for "Rekapitulasi Kegiatan" (Table)
  const sortedRekapResults = useMemo(() => {
    const list = [...rekapResults];
    const { field, direction } = rekapSort;
    if (!field) return list;

    const multiplier = direction === 'asc' ? 1 : -1;

    return list.sort((a, b) => {
      if (field === 'nomor') {
        const numA = parseInt(cleanNomor(a.nomor), 10) || 0;
        const numB = parseInt(cleanNomor(b.nomor), 10) || 0;
        return (numA - numB) * multiplier;
      }
      if (field === 'tanggal') {
        const dateA = a.tanggal || '';
        const dateB = b.tanggal || '';
        const diff = dateA.localeCompare(dateB);
        if (diff !== 0) return diff * multiplier;
        const numA = parseInt(cleanNomor(a.nomor), 10) || 0;
        const numB = parseInt(cleanNomor(b.nomor), 10) || 0;
        return (numA - numB) * multiplier;
      }
      if (field === 'kegiatan') {
        const strA = (a.kegiatan || '').toLowerCase();
        const strB = (b.kegiatan || '').toLowerCase();
        return strA.localeCompare(strB, 'id') * multiplier;
      }
      if (field === 'lokasi') {
        const strA = (a.lokasi || '').toLowerCase();
        const strB = (b.lokasi || '').toLowerCase();
        return strA.localeCompare(strB, 'id') * multiplier;
      }
      if (field === 'petugas') {
        const strA = (a.petugas[0] || '').toLowerCase();
        const strB = (b.petugas[0] || '').toLowerCase();
        return strA.localeCompare(strB, 'id') * multiplier;
      }
      if (field === 'berita') {
        const scoreA = a.ada_berita && a.link_berita ? 2 : a.ada_berita ? 1 : 0;
        const scoreB = b.ada_berita && b.link_berita ? 2 : b.ada_berita ? 1 : 0;
        if (scoreA !== scoreB) return (scoreA - scoreB) * multiplier;
        const numA = parseInt(cleanNomor(a.nomor), 10) || 0;
        const numB = parseInt(cleanNomor(b.nomor), 10) || 0;
        return (numA - numB) * multiplier;
      }
      if (field === 'video') {
        const scoreA = (a.link_videos && a.link_videos.length > 0) || a.link_video ? 2 : a.ada_video ? 1 : 0;
        const scoreB = (b.link_videos && b.link_videos.length > 0) || b.link_video ? 2 : b.ada_video ? 1 : 0;
        if (scoreA !== scoreB) return (scoreA - scoreB) * multiplier;
        const numA = parseInt(cleanNomor(a.nomor), 10) || 0;
        const numB = parseInt(cleanNomor(b.nomor), 10) || 0;
        return (numA - numB) * multiplier;
      }
      return 0;
    });
  }, [rekapResults, rekapSort]);

  // Render the Rekap table in chunks so opening it never freezes the page
  const REKAP_CHUNK = 60;
  const [rekapVisible, setRekapVisible] = useState(REKAP_CHUNK);
  const rekapSentinelRef = useRef(null);
  useEffect(() => { setRekapVisible(REKAP_CHUNK); }, [sortedRekapResults, currentMenu]);
  useEffect(() => {
    const el = rekapSentinelRef.current;
    if (!el || rekapVisible >= sortedRekapResults.length) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some(e => e.isIntersecting)) setRekapVisible(v => v + REKAP_CHUNK * 2);
    }, { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [rekapVisible, sortedRekapResults.length, currentMenu]);

  // Copy WhatsApp Formatted Report
  const copyReport = (item) => {
    let videoSection = '🎬 *Publikasi Video:* Belum ada\n';
    if (item.link_videos && item.link_videos.length > 1) {
      videoSection = `🎬 *Publikasi Video:*\n` + item.link_videos.map((v, i) => `   ${i + 1}. ${v}`).join('\n') + '\n';
    } else if (item.link_video || (item.link_videos && item.link_videos.length > 0)) {
      videoSection = `🎬 *Publikasi Video:* ${item.link_video || item.link_videos[0]}\n`;
    }

    const waText = `📢 *LAPORAN PELIPUTAN PIMPINAN KEMENTERIAN PKP*\n\n` +
      `📅 *Tanggal:* ${item.tanggal_formatted || item.tanggal}\n` +
      `📍 *Lokasi:* ${item.lokasi || '-'}\n` +
      `📌 *Kegiatan:* ${item.kegiatan}\n` +
      `👥 *Petugas:* ${item.petugas.join(', ') || item.petugas_raw || '-'}\n` +
      (item.link_berita ? `📰 *Publikasi Berita:* ${item.link_berita}\n` : `📰 *Publikasi Berita:* Belum ada\n`) +
      videoSection +
      (item.judul_berita ? `📑 *Judul Berita:* ${item.judul_berita}\n` : '');

    navigator.clipboard.writeText(waText);
    setCopyStatus(prev => ({ ...prev, [item.id]: true }));
    setTimeout(() => {
      setCopyStatus(prev => ({ ...prev, [item.id]: false }));
    }, 2500);
  };

  // Export table data to CSV
  const exportCSV = () => {
    const headers = ['Nomor', 'Tanggal', 'Kegiatan', 'Lokasi', 'Provinsi', 'Petugas', 'Status Berita', 'Judul Berita', 'Link Berita', 'Status Video', 'Link Video'];
    const rows = sortedRekapResults.map(a => [
      cleanNomor(a.nomor),
      `"${a.tanggal_formatted || a.tanggal}"`,
      `"${(a.kegiatan || '').replace(/"/g, '""')}"`,
      `"${(a.lokasi || '').replace(/"/g, '""')}"`,
      `"${(a.provinsi || '').replace(/"/g, '""')}"`,
      `"${a.petugas.join(', ')}"`,
      a.ada_berita ? '"Tercantum"' : '"Tidak ada"',
      `"${(a.judul_berita || '').replace(/"/g, '""')}"`,
      `"${a.link_berita || ''}"`,
      a.ada_video ? '"Tercantum"' : '"Tidak ada"',
      `"${(a.link_videos && a.link_videos.length > 0 ? a.link_videos.join(' , ') : (a.link_video || ''))}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `rekap_peliputan_pkp_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // News WA Copy Helper
  const copyNewsWA = (item) => {
    const waText = 
      `📰 *RILIS BERITA KEMENTERIAN PKP*\n` +
      `━━━━━━━━━━━━━━━━━━━━━\n` +
      `📌 *Judul:* ${item.judul}\n` +
      `📅 *Tanggal:* ${item.tanggal_formatted}\n` +
      `📍 *Lokasi:* ${item.lokasi || 'Jakarta Pusat'}\n` +
      `👁️ *Pembaca:* ${item.pembaca ? item.pembaca.toLocaleString('id-ID') : '-'}\n\n` +
      (item.ringkasan ? `📝 *Ringkasan:*\n${item.ringkasan}\n\n` : '') +
      `🔗 *Tautan Resmi:*\n${item.link}`;

    navigator.clipboard.writeText(waText);
    setNewsCopyStatus(prev => ({ ...prev, [item.id]: true }));
    setTimeout(() => {
      setNewsCopyStatus(prev => ({ ...prev, [item.id]: false }));
    }, 2500);
  };

  // News calculations & filtering
  const newsYearCounts = useMemo(() => {
    const counts = { all: news.length, '2026': 0, '2025': 0, '2024': 0 };
    news.forEach(item => {
      if (counts[item.tahun] !== undefined) {
        counts[item.tahun]++;
      }
    });
    return counts;
  }, [news]);

  const filteredNews = useMemo(() => {
    let result = news;

    // Filter by year
    if (selectedNewsYear !== 'all') {
      result = result.filter(n => n.tahun === selectedNewsYear);
    }

    // Filter by search query
    if (newsSearch.trim()) {
      const q = newsSearch.toLowerCase();
      result = result.filter(n => 
        (n.judul && n.judul.toLowerCase().includes(q)) ||
        (n.lokasi && n.lokasi.toLowerCase().includes(q)) ||
        (n.ringkasan && n.ringkasan.toLowerCase().includes(q)) ||
        (n.isi_lengkap && n.isi_lengkap.toLowerCase().includes(q))
      );
    }

    // Sort
    result = [...result].sort((a, b) => {
      if (newsSort === 'popular') {
        return (b.pembaca || 0) - (a.pembaca || 0);
      }
      if (newsSort === 'oldest') {
        return (a.tanggal || '').localeCompare(b.tanggal || '') || (a.id - b.id);
      }
      // default: newest
      return (b.tanggal || '').localeCompare(a.tanggal || '') || (b.id - a.id);
    });

    return result;
  }, [news, selectedNewsYear, newsSearch, newsSort]);

  // Statistics for the filtered news
  const newsStats = useMemo(() => {
    const totalCount = filteredNews.length;
    let totalReaders = 0;
    let topArticle = null;
    let maxReaders = -1;

    filteredNews.forEach(item => {
      const p = item.pembaca || 0;
      totalReaders += p;
      if (p > maxReaders) {
        maxReaders = p;
        topArticle = item;
      }
    });

    const avgReaders = totalCount > 0 ? Math.round(totalReaders / totalCount) : 0;

    return {
      totalCount,
      totalReaders,
      avgReaders,
      topArticle
    };
  }, [filteredNews]);

  // Paginated/limited view
  const displayedNews = useMemo(() => {
    return filteredNews.slice(0, newsLimit);
  }, [filteredNews, newsLimit]);

  // Majalah layout: hero (most read + 2 latest) and the remaining grid
  const showNewsHero = !newsSearch.trim() && filteredNews.length > 3;
  // Hero follows the chosen sort (default: newest) — first item big, next two beside it
  const newsHero = useMemo(() => {
    const [top, ...rest] = filteredNews;
    return { top, latest: rest.slice(0, 2) };
  }, [filteredNews]);
  const newsGridItems = useMemo(() => {
    if (!showNewsHero) return displayedNews;
    const heroIds = new Set([newsHero.top?.id, ...newsHero.latest.map(n => n.id)]);
    return displayedNews.filter(n => !heroIds.has(n.id));
  }, [displayedNews, newsHero, showNewsHero]);
  const newsMaxReaders = useMemo(() => filteredNews.reduce((m, n) => Math.max(m, n.pembaca || 0), 0), [filteredNews]);

  const totalBerita = useMemo(() => activities.filter(a => a.ada_berita).length, [activities]);
  const totalVideo = useMemo(() => activities.filter(a => a.ada_video).length, [activities]);
  const percentBerita = activities.length > 0 ? Math.round((totalBerita / activities.length) * 100) : 0;
  const percentVideo = activities.length > 0 ? Math.round((totalVideo / activities.length) * 100) : 0;

  // Activities grouped by date (YYYY-MM-DD) for interactive Calendar
  const activitiesByDate = useMemo(() => {
    const map = {};
    activities.forEach(item => {
      if (item.tanggal) {
        if (!map[item.tanggal]) map[item.tanggal] = [];
        map[item.tanggal].push(item);
      }
    });
    return map;
  }, [activities]);

  // Calendar days generation for calendarMonth & calendarYear
  const calendarDaysMatrix = useMemo(() => {
    const firstDay = new Date(calendarYear, calendarMonth, 1).getDay(); // 0 is Sun
    const totalDays = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    
    // Adjust so week starts on Monday (0=Mon, 6=Sun)
    const startOffset = (firstDay + 6) % 7;
    
    const days = [];
    for (let i = 0; i < startOffset; i++) {
      days.push(null);
    }
    for (let d = 1; d <= totalDays; d++) {
      const dayStr = String(d).padStart(2, '0');
      const mStr = String(calendarMonth + 1).padStart(2, '0');
      const dateKey = `${calendarYear}-${mStr}-${dayStr}`;
      days.push({
        dayNumber: d,
        dateKey,
        items: activitiesByDate[dateKey] || []
      });
    }
    // Pad to exactly 42 slots (6 full weeks of 7 days) to lock the calendar height across all months
    while (days.length < 42) {
      days.push(null);
    }
    return days;
  }, [calendarYear, calendarMonth, activitiesByDate]);

  // Total activities in current viewed calendar month
  const totalActivitiesInCurrentCalendarMonth = useMemo(() => {
    const currentMonthName = MONTH_ORDER[calendarMonth];
    return monthCounts[currentMonthName] || 0;
  }, [calendarMonth, monthCounts]);

  // Selected date activities
  const selectedDateActivities = useMemo(() => {
    return activitiesByDate[selectedCalendarDate] || [];
  }, [activitiesByDate, selectedCalendarDate]);

  // Activities sorted so newest/latest appears first
  const recentActivities = useMemo(() => {
    return [...activities].reverse().slice(0, 8);
  }, [activities]);

  // Latest activity date in the data (ISO yyyy-mm-dd) for "Data s.d." labels
  const latestDataDate = useMemo(() => {
    return activities.reduce((max, a) => (a.tanggal && a.tanggal > max ? a.tanggal : max), '');
  }, [activities]);

  const currentMonthCount = useMemo(() => {
    return monthCounts[MONTH_ORDER[new Date().getMonth()]] || 0;
  }, [monthCounts]);

  return (
    <div className="min-h-screen text-slate-800 flex flex-col font-sans antialiased overflow-x-clip pb-[calc(88px+env(safe-area-inset-bottom))] lg:pb-0">
      
      {/* Floating Live Sync Notification Toast */}
      {syncToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 popover-motion">
          <div className={`flex items-center gap-2.5 px-4 py-2 border text-xs font-mono ${
            syncToast.type === 'success'
              ? 'bg-[#dbeafe] text-[#1e40af] border-[#93c5fd] rounded-md'
              : 'bg-[#ef4444] text-white border-[#ef4444] rounded-md'
          }`}>
            <span className={`w-2 h-2 shrink-0 ${syncToast.type === 'success' ? 'bg-[#16a34a]' : 'bg-white'}`} />
            <span>{syncToast.message}</span>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TOP NAVBAR (IFRALDAS CLEAN MODERN BAR)                   */}
      {/* ======================================================== */}
      <header className="sticky top-0 z-40 px-4 sm:px-8 py-3 bg-white/95 backdrop-blur-xs border-b border-[#e2e8f0] shadow-xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 sm:gap-6">
          
          {/* Brand Identity */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <button 
              type="button"
              onClick={() => navigateMenu('search')}
              className="flex items-center gap-3 text-left select-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#64748b] rounded-2xl p-1 -m-1"
              aria-label="Kembali ke Beranda Pencarian Kegiatan"
            >
              <img
                src={pkpLogo}
                alt="Logo Kementerian Perumahan dan Kawasan Permukiman RI"
                className="w-8 h-8 object-contain shrink-0"
              />
              <div>
                <span className="font-heading font-extrabold text-[#0f172a] text-base sm:text-lg tracking-tight block">
                  Archive<span className="brand-gradient-text font-extrabold">Peliputan</span>
                </span>
                <p className="text-[10px] text-[#64748b] tracking-wider uppercase font-medium hidden md:block">
                  Biro Komunikasi Publik PKP
                </p>
              </div>
            </button>

            <div className="hidden lg:flex items-center gap-2">
              <span className="hidden lg:inline-flex items-center px-2.5 py-0.5 text-xs font-bold text-[#2563eb] bg-[#dbeafe] rounded-full">
                {activities.length} kegiatan
              </span>

              {/* Direct Google Sheets Live Sync Button (iFraldas Outline Button) */}
              <button
                type="button"
                onClick={() => triggerLiveSync(true)}
                disabled={isSyncing}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1 text-xs font-semibold rounded-full border transition-all cursor-pointer select-none ${
                  isSyncing
                    ? 'bg-[#f1f5f9] text-[#64748b] border-[#cbd5e1]'
                    : 'bg-[#eff6ff] hover:bg-[#dcfce7] text-[#15803d] border-transparent'
                }`}
                title={`Live Sync Google Sheet.${lastSyncTime ? ` Terakhir: ${lastSyncTime}.` : ''} Klik untuk sinkronkan data.`}
              >
                <RefreshCw className={`w-3 h-3 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
                <span className="hidden xl:inline">{isSyncing ? 'Menyinkron…' : (lastSyncTime ? `Sinkron ${lastSyncTime}` : 'Sinkronkan')}</span>
              </button>
            </div>
          </div>

          {/* Primary Navigation — desktop tabs (mobile uses bottom tab bar) */}
          <div className="flex items-center gap-2 shrink-0">
            <nav aria-label="Navigasi utama" className="hidden lg:block">
              <DesktopNav current={currentMenu} onNavigate={onNavigate} />
            </nav>

            {/* Mobile-only sync icon */}
            <button
              type="button"
              onClick={() => triggerLiveSync(true)}
              disabled={isSyncing}
              aria-label={`Sinkronkan data Google Sheet${lastSyncTime ? ` (terakhir ${lastSyncTime})` : ''}`}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full border border-[#e2e8f0] text-[#475569] bg-white"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} aria-hidden="true" />
            </button>

            {/* "Lainnya" dropdown: secondary pages & external databases */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setIsDropdownOpen(prev => !prev)}
                aria-haspopup="menu"
                aria-expanded={isDropdownOpen}
                aria-label="Menu lainnya"
                className={`inline-flex items-center justify-center gap-1.5 h-10 lg:h-auto w-10 lg:w-auto lg:px-3.5 lg:py-2 text-xs font-bold rounded-full border select-none whitespace-nowrap transition-colors cursor-pointer ${
                  MAINTENANCE_PAGES.some(m => m.id === currentMenu) || isDropdownOpen
                    ? 'bg-[#dbeafe] text-[#1e40af] border-[#93c5fd]'
                    : 'bg-white text-[#475569] border-[#e2e8f0] hover:text-[#0f172a] hover:border-[#cbd5e1]'
                }`}
              >
                <Layers className="w-4 h-4 lg:w-3.5 lg:h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden lg:inline">Lainnya</span>
                <ChevronDown className={`hidden lg:block w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>

              {isDropdownOpen && (
                <div role="menu" className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-lg border border-[#e2e8f0] p-1.5 z-50 popover-motion origin-top-right">
                  <div className="px-3 pt-1.5 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                    Modul lainnya
                  </div>
                  {MAINTENANCE_PAGES.map(({ id, title, desc, icon: Icon, ready }) => (
                    <button
                      key={id}
                      type="button"
                      role="menuitem"
                      onClick={() => navigateMenu(id)}
                      className={`w-full px-3 py-2.5 rounded-xl text-left text-xs flex items-center justify-between cursor-pointer transition-colors ${
                        currentMenu === id ? 'bg-[#eff6ff]' : 'hover:bg-[#f1f5f9]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon className="w-4 h-4 shrink-0 text-[#2563eb]" aria-hidden="true" />
                        <div>
                          <div className="flex items-center gap-1.5 font-bold text-[#0f172a]">
                            <span>{title}</span>
                            {!ready && <span className="text-[10px] font-bold bg-[#fef3c7] text-[#92400e] px-1.5 rounded-full">Segera</span>}
                          </div>
                          <div className="text-[11px] text-[#64748b]">{desc}</div>
                        </div>
                      </div>
                    </button>
                  ))}

                  <div className="my-1 border-t border-[#e2e8f0]" />
                  <div className="px-3 pt-1.5 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                    Sumber data
                  </div>

                  {EXTERNAL_LINKS.map(({ href, title, desc, icon: Icon, color }) => (
                    <a
                      key={href}
                      role="menuitem"
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setIsDropdownOpen(false)}
                      className="w-full px-3 py-2.5 rounded-xl text-left text-xs flex items-center justify-between text-[#0f172a] hover:bg-[#f1f5f9] transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <Icon className="w-4 h-4 shrink-0" style={{ color }} aria-hidden="true" />
                        <div>
                          <div className="font-bold">{title}</div>
                          <div className="text-[11px] text-[#64748b]">{desc}</div>
                        </div>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-[#64748b] shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ======================================================== */}
      {/* MAIN BODY CONTAINER                                      */}
      {/* ======================================================== */}
      <main ref={mainRef} style={{ transition: 'opacity 160ms ease' }} className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-5 lg:px-6 py-3.5 space-y-3.5">
        
        {/* ======================================================== */}
        {/* VIEW 1: PENCARIAN KEGIATAN (IFRALDAS CLEAN FEED)         */}
        {/* ======================================================== */}
        {currentMenu === 'search' && (
          <div className="space-y-4 page-transition">
            
            {/* Search Box Card */}
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-4">
            <div className="invo-card relative overflow-hidden p-5 sm:p-7 flex flex-col justify-center">
              <div className="absolute -right-16 -top-20 w-56 h-56 rounded-full bg-[#dbeafe]" aria-hidden="true" />
              <div className="absolute right-24 -top-10 w-24 h-24 rounded-full bg-[#fef3c7]" aria-hidden="true" />
              <div className="absolute -right-6 top-16 w-16 h-16 rounded-full bg-[#eff6ff]" aria-hidden="true" />
              <div className="relative mb-4">
                <h2 className="font-black text-[24px] leading-tight sm:text-4xl text-[#0f172a] tracking-tight">
                  Halo! Cari <span className="brand-gradient-text">liputan</span> apa hari ini? <span aria-hidden="true">👋</span>
                </h2>
                <p className="text-xs sm:text-sm text-[#64748b] mt-1">
                  Temukan rilis berita, video liputan, dan riwayat penugasan personil sepanjang tahun 2026.
                </p>
              </div>

              {/* Main Search Input */}
              <div className="relative z-[1]">
                <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-[#2563eb] pointer-events-none" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="search"
                  autoFocus
                  aria-label="Cari kegiatan, rilis berita, atau petugas"
                  placeholder="Cari topik, kota, atau petugas…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-12 pl-11 pr-12 bg-white hover:border-[#64748b] [&::-webkit-search-cancel-button]:hidden focus:border-[#93c5fd] border-2 border-[#e2e8f0] focus:border-[#93c5fd] rounded-full text-[#0f172a] text-[15px] placeholder:text-[#94a3b8] focus:outline-none focus:ring-4 focus:ring-[#93c5fd]/15 transition-all shadow-[0_4px_14px_-6px_rgba(37,99,235,0.18)]"
                />
                {!searchQuery && (
                  <kbd className="hidden md:inline-flex absolute right-4 top-1/2 -translate-y-1/2 items-center justify-center w-6 h-6 rounded-md border border-[#e2e8f0] bg-[#f1f5f9] text-[11px] font-mono text-[#64748b]" title="Tekan / untuk mencari">/</kbd>
                )}
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Hapus kata kunci pencarian"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-[#64748b] hover:text-[#0f172a] transition-colors cursor-pointer touch-target"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Popular Search Chips (iFraldas Rounded Pills) */}
              <div className="relative flex items-center gap-2 flex-wrap mt-4 text-xs">
                <span className="text-[#64748b] font-bold text-xs mr-0.5">Populer:</span>
                {['Rusun', 'BSPS', 'Singkawang', 'Jatiwangi', 'Michael', 'Ilham', 'Fitrah', 'Jakarta', 'Kunker'].map((tag, i) => {
                  const chip = [['#1e40af','#dbeafe'],['#334155','#f1f5f9'],['#92400e','#fef3c7']][i % 3];
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setSearchQuery(tag)}
                      className="px-3.5 py-1.5 rounded-full text-xs font-bold transition-transform cursor-pointer hover:-translate-y-0.5"
                      style={{ color: chip[0], background: chip[1] }}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick glance tiles (desktop) */}
            <div className="hidden lg:grid grid-rows-3 gap-2.5">
              {[
                { label: 'Agenda hari ini', value: (activitiesByDate[todayDateStr] || []).length, sub: formatLongDate(todayDateStr), bg: 'linear-gradient(135deg, #2563eb, #3b82f6)', ink: '#ffffff', icon: CalendarDays, onClick: () => navigateMenu('dashboard') },
                { label: 'Liputan bulan ini', value: currentMonthCount, sub: `${MONTH_ORDER[new Date().getMonth()]} ${new Date().getFullYear()}`, bg: 'linear-gradient(135deg, #0f172a, #1e293b)', ink: '#ffffff', icon: TrendingUp, onClick: () => { setSelectedMonths([MONTH_ORDER[new Date().getMonth()]]); navigateMenu('rekapitulasi'); } },
                { label: 'Total kegiatan', value: activities.length, sub: `${totalBerita} berita · ${totalVideo} video`, bg: 'linear-gradient(135deg, #fef3c7, #fde68a)', ink: '#78350f', icon: PieChart, onClick: () => navigateMenu('rekapitulasi') },
              ].map(({ label, value, sub, bg, ink, icon: Icon, onClick }) => (
                <button
                  key={label}
                  type="button"
                  onClick={onClick}
                  className="relative overflow-hidden rounded-[18px] px-4 py-2.5 text-left flex items-center justify-between gap-3 cursor-pointer transition-transform hover:-translate-y-0.5"
                  style={{ backgroundImage: bg, color: ink }}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold opacity-80">{label}</div>
                    <div className="text-2xl font-black leading-tight">{value}</div>
                    <div className="text-xs font-semibold opacity-80 truncate">{sub}</div>
                  </div>
                  <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                </button>
              ))}
            </div>
            </div>

            {/* Results Feed OR 5 Latest Activities When Search is Empty */}
            {searchQuery.trim() ? (
              <div className="space-y-3">
                
                <div className="flex items-center justify-between px-1 text-xs text-[#64748b] font-medium">
                  <p>
                    Ditemukan <span className="text-[#64748b] font-bold">{searchResults.length}</span> kegiatan
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-[#64748b] hover:underline font-bold cursor-pointer"
                  >
                    Reset Pencarian
                  </button>
                </div>

                {searchResults.length === 0 && (
                  <div className="invo-card p-10 text-center space-y-2 border border-dashed border-[#cbd5e1]">
                    <Search className="w-8 h-8 text-[#64748b] mx-auto" aria-hidden="true" />
                    <h4 className="font-heading font-bold text-[#0f172a] text-base">
                      Tidak ditemukan kegiatan yang cocok
                    </h4>
                    <p className="text-xs text-[#64748b] max-w-sm mx-auto">
                      Coba gunakan kata kunci umum lainnya seperti nama daerah atau nama personil.
                    </p>
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#dbeafe] text-[#1e40af] hover:bg-[#1d4ed8] text-xs font-bold transition-all shadow-xs hover:shadow cursor-pointer"
                      >
                        Reset Kata Kunci
                      </button>
                    </div>
                  </div>
                )}

                {/* 2-Column Feed on desktop */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {searchResults.map(item => (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedDetailItem(item)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedDetailItem(item);
                        }
                      }}
                      aria-label={`Detail kegiatan: ${item.kegiatan}`}
                      className="invo-card invo-card-hover p-4 sm:p-5 flex flex-col motion-card-enter cursor-pointer group transition-all focus-visible:outline-2 focus-visible:outline-[#64748b]"
                    >
                      {/* Top Row */}
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold px-2.5 py-0.5 bg-[#f1f5f9] text-[#64748b] border border-[#e2e8f0] rounded-md text-xs">
                            #{cleanNomor(item.nomor)}
                          </span>
                          <span className="text-xs text-[#64748b] font-medium flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-[#64748b]" aria-hidden="true" />
                            {item.tanggal_formatted || item.tanggal}
                          </span>
                        </div>

                        {item.lokasi && (
                          <div className="flex items-center gap-1 text-[#0f172a] bg-[#ffffff] px-2.5 py-0.5 rounded-full border border-[#e2e8f0] text-xs font-medium">
                            <MapPin className="w-3 h-3 text-[#ef4444] shrink-0" aria-hidden="true" />
                            <span className="truncate max-w-[220px]">{item.lokasi}</span>
                          </div>
                        )}
                      </div>

                      {/* Title */}
                      <h3 className="font-heading font-bold text-base sm:text-lg text-[#0f172a] leading-snug mb-2 group-hover:text-[#64748b] transition-colors">
                        {item.kegiatan}
                      </h3>

                      {/* News Quote (Editorial Border) */}
                      {item.judul_berita && (
                        <div className="mb-2.5 p-3 border-l-4 border-[#64748b] bg-[#f1f5f9]/50 rounded-r-xl text-xs space-y-1">
                          <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[11px] text-[#64748b]">
                            <Newspaper className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Rilis Berita Resmi</span>
                          </div>
                          <p className="text-[#0f172a] leading-relaxed font-medium">{item.judul_berita}</p>
                        </div>
                      )}

                      {/* Officers */}
                      <div className="flex items-center gap-1.5 flex-wrap mb-3 text-xs">
                        <span className="text-[11px] font-bold text-[#64748b] uppercase tracking-wider">Petugas:</span>
                        {item.petugas.length > 0 ? (
                          item.petugas.map((officer, idx) => (
                            <span
                              key={idx}
                              className="bg-[#f1f5f9] text-[#0f172a] border border-[#e2e8f0] px-2.5 py-0.5 rounded-full text-xs font-medium"
                            >
                              {officer}
                            </span>
                          ))
                        ) : (
                          <span className="text-[#64748b] text-xs italic">Tidak tercatat</span>
                        )}
                      </div>

                      {/* Action Bar */}
                      <div className="mt-auto pt-3 border-t border-[#e2e8f0] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          {item.link_berita ? (
                            <a
                              href={item.link_berita}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-full bg-[#f1f5f9] text-[#64748b] hover:bg-[#f1f5f9] transition-colors"
                            >
                              <Newspaper className="w-3 h-3" aria-hidden="true" />
                              <span>pkp.go.id</span>
                              <ArrowUpRight className="w-3 h-3 opacity-60" aria-hidden="true" />
                            </a>
                          ) : (
                            <span className="text-xs text-[#64748b] font-medium">
                              Belum ada rilis
                            </span>
                          )}

                          {item.link_videos && item.link_videos.length > 1 ? (
                            <div className="inline-flex items-center gap-1.5 flex-wrap" onClick={(e) => e.stopPropagation()}>
                              {item.link_videos.map((vUrl, idx) => (
                                <a
                                  key={idx}
                                  href={vUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-full bg-[#f1f5f9] text-[#0f172a] hover:bg-[#d6e9f7] transition-colors"
                                  title={`Video ${idx + 1}: ${vUrl}`}
                                >
                                  <Video className="w-3 h-3" aria-hidden="true" />
                                  <span>Video {idx + 1}</span>
                                  <ArrowUpRight className="w-2.5 h-2.5 opacity-60" aria-hidden="true" />
                                </a>
                              ))}
                            </div>
                          ) : (item.link_video || (item.link_videos && item.link_videos.length > 0)) ? (
                            <a
                              href={item.link_video || item.link_videos[0]}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-full bg-[#f1f5f9] text-[#0f172a] hover:bg-[#d6e9f7] transition-colors"
                            >
                              <Video className="w-3 h-3" aria-hidden="true" />
                              <span>Video</span>
                              <ArrowUpRight className="w-3 h-3 opacity-60" aria-hidden="true" />
                            </a>
                          ) : null}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Salin format WhatsApp kegiatan nomor ${cleanNomor(item.nomor)}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              copyReport(item);
                            }}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-full transition-all cursor-pointer shadow-xs ${
                              copyStatus[item.id]
                                ? 'bg-[#dcfce7] text-[#166534] shadow-xs'
                                : 'bg-[#2563eb] hover:bg-[#1d4ed8] text-white shadow-xs hover:shadow'
                            }`}
                          >
                            {copyStatus[item.id] ? (
                              <>
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Format WA Tersalin!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Salin WA</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              /* When search input is empty: Show 5 Latest Activities */
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#f59e0b]" aria-hidden="true" />
                    <h3 className="font-heading font-extrabold text-sm sm:text-base text-[#0f172a]">
                      Liputan terbaru
                    </h3>
                  </div>
                  <span className="hidden sm:inline text-xs text-[#64748b]">
                    Ketik di atas untuk mencari seluruh {activities.length} kegiatan
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {recentActivities.map(item => (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedDetailItem(item)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedDetailItem(item);
                        }
                      }}
                      aria-label={`Detail kegiatan terbaru: ${item.kegiatan}`}
                      className="invo-card invo-card-hover p-4 flex flex-row items-start sm:items-center justify-between gap-3 motion-card-enter cursor-pointer group transition-all focus-visible:outline-2 focus-visible:outline-[#64748b]"
                    >
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#475569]">
                          <span className="font-extrabold px-2 py-0.5 bg-[#dbeafe] text-[#2563eb] rounded-md">
                            #{cleanNomor(item.nomor)}
                          </span>
                          <span className="font-medium whitespace-nowrap inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-[#9ca3af]" aria-hidden="true" />
                            {item.tanggal_formatted || item.tanggal}
                          </span>
                          {item.lokasi && (
                            <span className="inline-flex items-center gap-1 font-medium min-w-0">
                              <MapPin className="w-3.5 h-3.5 text-[#ef4444] shrink-0" aria-hidden="true" />
                              <span>{item.lokasi}</span>
                            </span>
                          )}
                        </div>
                        <h4 className="font-heading font-bold text-[#0f172a] text-sm sm:text-base leading-snug group-hover:text-[#64748b] transition-colors">
                          {item.kegiatan}
                        </h4>
                        <div className="text-xs text-[#64748b] inline-flex items-start gap-1.5">
                          <Users className="w-3.5 h-3.5 mt-px shrink-0 text-[#9ca3af]" aria-hidden="true" />
                          {item.petugas.length > 0
                            ? <span className="text-[#0f172a] font-medium">{item.petugas.join(', ')}</span>
                            : <span className="italic">Petugas belum tercatat</span>}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                        <button
                          type="button"
                          aria-label={`Salin format WhatsApp kegiatan nomor ${cleanNomor(item.nomor)}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            copyReport(item);
                          }}
                          className={`w-10 h-10 inline-flex items-center justify-center rounded-full border transition-all cursor-pointer shadow-xs ${
                            copyStatus[item.id]
                              ? 'bg-[#dcfce7] text-[#166534] border-[#86efac]'
                              : 'bg-white hover:bg-[#f1f5f9] hover:border-[#64748b] text-[#0f172a] hover:text-[#64748b] border-[#cbd5e1]'
                          }`}
                          title="Salin Format WA"
                        >
                          {copyStatus[item.id] ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* VIEW 2: DASHBOARD (IFRALDAS HARMONIOUS METRICS)          */}
        {/* ======================================================== */}
        {currentMenu === 'dashboard' && (
          <div className="space-y-4 page-transition">
            
            {/* Top Back Action Bar */}
            <div className="flex items-center justify-between pb-0.5">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={goBack}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold text-[#0f172a] bg-white hover:bg-[#ffffff] border border-[#cbd5e1] hover:border-[#64748b] hover:text-[#64748b] transition-all select-none cursor-pointer shadow-xs"
                  title="Kembali ke Pencarian"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Pencarian</span>
                </button>
                <span className="text-xs font-bold text-[#64748b] hidden sm:inline uppercase tracking-wider">
                  Dashboard Analisis & Ringkasan Peliputan 2026
                </span>
              </div>
            </div>

            {/* ROW 1: 3 COMPACT KPI CARDS (COL-SPAN-2) + KALENDER & AGENDA (COL-SPAN-10) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              
              {/* Left Column (2 cols): iFraldas Metric Cards */}
              <div className="lg:col-span-2 grid grid-cols-3 lg:flex lg:flex-col justify-between gap-2.5 sm:gap-3">
                
                {[
                  { label: 'Kegiatan', value: activities.length, foot: `${currentMonthCount} bulan ini`, icon: PieChart, from: '#2563eb', to: '#3b82f6', ink: '#ffffff' },
                  { label: 'Rilis Berita', value: totalBerita, foot: `${percentBerita}% terliput`, icon: Newspaper, from: '#0f172a', to: '#1e293b', ink: '#ffffff' },
                  { label: 'Video', value: totalVideo, foot: `${percentVideo}% terliput`, icon: Video, from: '#fef3c7', to: '#fde68a', ink: '#78350f' },
                ].map(({ label, value, foot, icon: Icon, from, to, ink }) => (
                  <div
                    key={label}
                    className="relative overflow-hidden rounded-[20px] p-3.5 sm:p-4 flex-1 flex flex-col justify-between shadow-[0_10px_24px_-16px_rgba(15,23,42,0.35)] min-w-0"
                    style={{ backgroundImage: `linear-gradient(135deg, ${from}, ${to})`, color: ink }}
                  >
                    <div className="absolute -right-6 -top-6 w-20 h-20 rounded-full bg-white/10" aria-hidden="true" />
                    <div className="absolute right-6 -bottom-8 w-16 h-16 rounded-full bg-white/10" aria-hidden="true" />
                    <div className="relative flex items-center justify-between gap-1">
                      <span className="text-[11px] sm:text-xs font-bold opacity-80 truncate">{label}</span>
                      <span className="hidden sm:flex w-7 h-7 rounded-full bg-white/15 items-center justify-center shrink-0">
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    </div>
                    <div className="relative text-2xl sm:text-3xl font-black tracking-tight my-1.5">{value}</div>
                    <div className="relative text-[11px] sm:text-xs font-bold opacity-80 truncate">{foot}</div>
                  </div>
                ))}
              </div>

              {/* Right Column (10 cols): iFraldas Harmonious Calendar & Agenda */}
              <div className="lg:col-span-10 invo-card p-5 sm:p-6 flex flex-col justify-between h-full lg:h-[540px]">
                
                {/* Header Kalender & Month Switcher */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-[#e2e8f0]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-[#2563eb] flex items-center justify-center shrink-0">
                      <CalendarDays className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h3 className="font-heading font-extrabold text-[#0f172a] text-base sm:text-lg">
                          Kalender Liputan
                        </h3>
                        <span className="px-2.5 py-0.5 text-xs font-bold text-[#2563eb] bg-[#dbeafe] rounded-full">
                          {totalActivitiesInCurrentCalendarMonth} agenda
                        </span>
                      </div>
                      <p className="text-xs text-[#64748b] mt-0.5">
                        Ketuk tanggal untuk melihat agenda hari itu
                      </p>
                    </div>
                  </div>

                  {/* Month Switcher Controls & Today Shortcut */}
                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => {
                        const now = new Date();
                        setCalendarMonth(now.getMonth());
                        setCalendarYear(now.getFullYear());
                        const y = now.getFullYear();
                        const m = String(now.getMonth() + 1).padStart(2, '0');
                        const d = String(now.getDate()).padStart(2, '0');
                        setSelectedCalendarDate(`${y}-${m}-${d}`);
                      }}
                      className={`px-3.5 py-1 text-xs font-bold rounded-full border transition-all cursor-pointer ${
                        selectedCalendarDate === todayDateStr
                          ? 'bg-[#dbeafe] text-[#1e40af] border-[#64748b] shadow-xs'
                          : 'bg-white hover:bg-[#f1f5f9] hover:border-[#64748b] text-[#0f172a] hover:text-[#64748b] border-[#cbd5e1]'
                      }`}
                      title="Kembali ke tanggal hari ini"
                    >
                      Hari ini
                    </button>

                    {/* Fixed-width month switcher container */}
                    <div className="relative flex items-center bg-[#ffffff] border border-[#cbd5e1] rounded-full p-0.5 shrink-0 w-[215px] sm:w-[230px] justify-between" ref={calendarMonthPickerRef}>
                      <button
                        type="button"
                        onClick={() => setCalendarMonth(prev => (prev === 0 ? 11 : prev - 1))}
                        className="p-1.5 hover:bg-white rounded-full text-[#0f172a] hover:text-[#64748b] transition-colors cursor-pointer shrink-0"
                        title="Bulan sebelumnya"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>

                      {/* Month Picker Trigger Button */}
                      <button
                        type="button"
                        onClick={() => setIsCalendarMonthPickerOpen(prev => !prev)}
                        className={`w-38 sm:w-42 flex-1 inline-flex items-center justify-center gap-1.5 px-2 py-1 text-xs font-bold rounded-full transition-all cursor-pointer select-none shrink-0 ${
                          isCalendarMonthPickerOpen
                            ? 'bg-[#dbeafe] text-[#1e40af]'
                            : 'bg-white hover:bg-[#f1f5f9] text-[#0f172a] border border-[#e2e8f0]'
                        }`}
                        title="Klik untuk memilih bulan"
                      >
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate text-center">{MONTH_ORDER[calendarMonth]} {calendarYear}</span>
                        <ChevronDown className={`w-3 h-3 shrink-0 transition-transform duration-200 ${isCalendarMonthPickerOpen ? 'rotate-180' : ''}`} />
                      </button>

                      <button
                        type="button"
                        onClick={() => setCalendarMonth(prev => (prev === 11 ? 0 : prev + 1))}
                        className="p-1.5 hover:bg-white rounded-full text-[#0f172a] hover:text-[#64748b] transition-colors cursor-pointer shrink-0"
                        title="Bulan berikutnya"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>

                      {/* Month Picker Popover Overlay */}
                      {isCalendarMonthPickerOpen && (
                        <div className="absolute right-0 top-full mt-1.5 w-64 sm:w-72 bg-white border border-[#e2e8f0] rounded-2xl p-3 z-40 shadow-xs popover-motion origin-top-right">
                          <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#e2e8f0]">
                            <div>
                              <span className="font-heading font-bold text-[#0f172a] text-xs block uppercase">Pilih Bulan</span>
                              <span className="text-[10px] text-[#64748b]">Tahun {calendarYear}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const now = new Date();
                                setCalendarMonth(now.getMonth());
                                setCalendarYear(now.getFullYear());
                                const y = now.getFullYear();
                                const m = String(now.getMonth() + 1).padStart(2, '0');
                                const d = String(now.getDate()).padStart(2, '0');
                                setSelectedCalendarDate(`${y}-${m}-${d}`);
                                setIsCalendarMonthPickerOpen(false);
                              }}
                              className="text-[11px] font-bold text-[#64748b] hover:underline cursor-pointer"
                            >
                              Bulan Ini
                            </button>
                          </div>

                          {/* 12 Months Grid */}
                          <div className="grid grid-cols-3 gap-1.5">
                            {MONTH_ORDER.map((monthName, idx) => {
                              const isSelected = calendarMonth === idx;
                              const count = monthCounts[monthName] || 0;
                              return (
                                <button
                                  key={monthName}
                                  type="button"
                                  onClick={() => {
                                    setCalendarMonth(idx);
                                    const mStr = String(idx + 1).padStart(2, '0');
                                    setSelectedCalendarDate(`${calendarYear}-${mStr}-01`);
                                    setIsCalendarMonthPickerOpen(false);
                                  }}
                                  className={`p-2 rounded-2xl text-left transition-all cursor-pointer flex flex-col justify-between border ${
                                    isSelected
                                      ? 'bg-[#dbeafe] text-[#1e40af] border-[#64748b] shadow-xs'
                                      : count > 0
                                      ? 'bg-[#f1f5f9]/40 hover:bg-[#f1f5f9] text-[#0f172a] border-[#e2e8f0]'
                                      : 'bg-white hover:bg-[#ffffff] text-[#64748b] border-[#e2e8f0]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between w-full">
                                    <span className="text-xs font-bold">
                                      {monthName.slice(0, 3)}
                                    </span>
                                    {isSelected && <Check className="w-3 h-3" />}
                                  </div>
                                  <div className={`text-[10px] mt-1 font-medium ${
                                    isSelected
                                      ? 'text-[#1e40af]/80'
                                      : count > 0
                                      ? 'text-[#64748b] font-bold'
                                      : 'text-[#64748b]'
                                  }`}>
                                    {count > 0 ? `${count} agenda` : '0'}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* DUA KOLOM: KALENDER DI SEBELAH KIRI, AGENDA DI SEBELAH KANAN */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 flex-1 items-stretch min-h-0">
                  
                  {/* SISI KIRI (7-8 Kolom): Matriks Kalender Bulanan */}
                  <div className="md:col-span-7 xl:col-span-8 flex flex-col justify-between h-full">
                    
                    {/* Header Hari (Sen - Min) */}
                    <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center text-xs font-bold text-[#94a3b8] mb-1.5 shrink-0">
                      {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d, i) => (
                        <span key={d} className={`py-1 ${i >= 5 ? 'text-[#b45309]' : ''}`}>{d}</span>
                      ))}
                    </div>

                    {/* Matriks Tanggal (Locked 6 Rows Grid) */}
                    <div className="grid grid-cols-7 grid-rows-6 gap-1 sm:gap-1.5 h-[340px] sm:h-[350px]">
                      {calendarDaysMatrix.map((item, idx) => {
                        if (!item) {
                          return <div key={`empty-${idx}`} className="h-full bg-transparent border border-transparent" />;
                        }

                        const isSelected = selectedCalendarDate === item.dateKey;
                        const isToday = item.dateKey === todayDateStr;
                        const hasActivities = item.items.length > 0;
                        const count = item.items.length;

                        return (
                          <button
                            key={item.dateKey}
                            type="button"
                            onClick={() => setSelectedCalendarDate(item.dateKey)}
                            className={`h-full rounded-2xl flex flex-col items-center justify-between p-1 text-xs transition-all relative cursor-pointer hover:scale-[1.04] ${
                              isSelected
                                ? 'bg-[#2563eb] text-white font-extrabold shadow-[0_8px_18px_-10px_rgba(37,99,235,0.6)]'
                                : isToday
                                ? 'bg-white text-[#2563eb] ring-2 ring-[#93c5fd] font-bold'
                                : hasActivities
                                ? `${count >= 4 ? 'bg-[#93c5fd]' : count === 3 ? 'bg-[#bfdbfe]' : count === 2 ? 'bg-[#dbeafe]' : 'bg-[#eff6ff]'} text-[#1e3a8a]`
                                : 'bg-[#f8fafc] text-[#cbd5e1]'
                            }`}
                          >
                            <span className="leading-none mt-0.5 text-xs font-bold">{item.dayNumber}</span>
                            {hasActivities && (
                              <div className={`flex items-center gap-1 text-[10px] font-extrabold px-1.5 rounded-full ${
                                isSelected
                                  ? 'bg-white/20 text-white'
                                  : 'bg-white/70 text-[#1e40af]'
                              }`}>
                                <span>{count}</span>
                              </div>
                            )}
                            {!hasActivities && <div className="h-0.5"></div>}
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-2 text-[11px] text-[#64748b] flex items-center justify-between shrink-0">
                      <span className="flex items-center gap-1.5">
                        <span>Sedikit</span>
                        {['#eff6ff', '#dbeafe', '#bfdbfe', '#93c5fd'].map(c => (
                          <span key={c} className="w-3.5 h-3.5 rounded-md inline-block" style={{ background: c }} aria-hidden="true" />
                        ))}
                        <span>Banyak agenda</span>
                      </span>
                    </div>

                  </div>

                  {/* SISI KANAN (4-5 Kolom): Rincian Agenda pada Tanggal Terpilih */}
                  <div className="md:col-span-5 xl:col-span-4 border-t md:border-t-0 md:border-l border-[#e2e8f0] md:pl-5 pt-4 md:pt-0 flex flex-col justify-between h-full min-h-0">
                    <div className="flex flex-col h-full min-h-0">
                      {/* Header Agenda */}
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2 border-b border-[#e2e8f0] shrink-0">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span className="text-sm font-extrabold text-[#0f172a]">
                            {formatLongDate(selectedCalendarDate)}
                          </span>
                          {selectedCalendarDate === todayDateStr && (
                            <span className="text-[11px] font-bold bg-[#fef3c7] text-[#b45309] px-2 py-0.5 rounded-full">
                              Hari ini
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-bold text-[#2563eb] bg-[#dbeafe] rounded-full px-2.5 py-0.5">
                          {selectedDateActivities.length} agenda
                        </span>
                      </div>

                      {/* List of activities for the selected date - Locked Height */}
                      <div key={selectedCalendarDate} className="space-y-2 h-[340px] sm:h-[350px] overflow-y-auto pr-1 agenda-motion">
                        {selectedDateActivities.length > 0 ? (
                          selectedDateActivities.map(item => (
                            <div
                              key={item.id}
                              role="button"
                              tabIndex={0}
                              onClick={() => setSelectedDetailItem(item)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setSelectedDetailItem(item);
                                }
                              }}
                              aria-label={`Detail agenda: ${item.kegiatan}`}
                              className="p-3 bg-white hover:bg-[#ffffff] border border-[#e2e8f0] hover:border-[#e2e8f0] rounded-2xl shadow-xs hover:shadow-xs transition-all text-xs flex flex-col justify-between cursor-pointer group focus-visible:outline-2 focus-visible:outline-[#64748b]"
                            >
                              <div>
                                <div className="flex items-center justify-between gap-1.5 mb-1.5">
                                  <span className="font-bold text-[10px] bg-[#f1f5f9] text-[#64748b] border border-[#e2e8f0] rounded-md px-1.5 py-0.2">
                                    #{cleanNomor(item.nomor)}
                                  </span>
                                  {item.lokasi && (
                                    <span className="text-[10px] text-[#64748b] truncate max-w-[140px] inline-flex items-center gap-1 font-medium">
                                      <MapPin className="w-3 h-3 text-[#ef4444] shrink-0" aria-hidden="true" />
                                      <span>{item.lokasi}</span>
                                    </span>
                                  )}
                                </div>
                                <p className="font-bold text-[#0f172a] line-clamp-2 leading-snug group-hover:text-[#64748b] transition-colors">
                                  {item.kegiatan}
                                </p>
                              </div>

                              <div className="mt-2.5 pt-2 border-t border-[#e2e8f0] flex items-center justify-between">
                                <span className="text-[10px] text-[#64748b] truncate max-w-[130px] inline-flex items-center gap-1 font-medium">
                                  <Users className="w-3 h-3 text-[#0f172a] shrink-0" aria-hidden="true" />
                                  <span>{item.petugas.join(', ') || 'Belum tercatat'}</span>
                                </span>

                                <div className="flex items-center gap-1 shrink-0">
                                  {item.link_berita && (
                                    <a
                                      href={item.link_berita}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="text-[10px] font-bold rounded-full bg-[#f1f5f9] text-[#64748b] hover:bg-[#f1f5f9] px-2 py-0.5 transition-colors"
                                    >
                                      Berita
                                    </a>
                                  )}
                                  <button
                                    type="button"
                                    aria-label={`Salin format WhatsApp kegiatan nomor ${cleanNomor(item.nomor)}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      copyReport(item);
                                    }}
                                    className="p-1 rounded-full border border-[#cbd5e1] hover:border-[#64748b] hover:bg-[#f1f5f9] text-[#0f172a] hover:text-[#64748b] transition-colors cursor-pointer shadow-xs"
                                    title="Salin WA"
                                  >
                                    {copyStatus[item.id] ? <Check className="w-3.5 h-3.5 text-[#216950]" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="h-full flex flex-col items-center justify-center p-6 text-center bg-[#ffffff] border border-dashed border-[#e2e8f0] rounded-2xl">
                            <Calendar className="w-7 h-7 text-[#64748b] mx-auto mb-2" aria-hidden="true" />
                            <p className="text-xs text-[#0f172a] font-bold">
                              Tidak ada agenda pada tanggal ini
                            </p>
                            <p className="text-[11px] text-[#64748b] mt-0.5">
                              Pilih tanggal bertitik di sebelah kiri untuk melihat rincian agenda liputan.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    {selectedDateActivities.length > 0 && (
                      <div className="pt-2.5 text-xs text-[#64748b] flex items-center justify-between border-t border-[#e2e8f0] mt-2">
                        <span>Total: <strong className="text-[#0f172a]">{selectedDateActivities.length}</strong> agenda</span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMonths([MONTH_ORDER[calendarMonth]]);
                            setCurrentMenu('rekapitulasi');
                          }}
                          className="text-[#64748b] font-bold hover:underline cursor-pointer"
                        >
                          Buka Rekapitulasi →
                        </button>
                      </div>
                    )}

                  </div>

                </div>

              </div>

            </div>

            {/* ROW 2: MONTHLY VOLUME BAR CHART & SURFACE DEEP SLATE CARD */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              
              {/* Left (8 cols): iFraldas Monthly Bar Chart */}
              <div 
                className="lg:col-span-8 invo-card p-5 sm:p-6 flex flex-col justify-between min-w-0"
                onMouseLeave={() => setHoveredMonth(null)}
              >
                
                {/* Header with Monthly Total & Subtitle */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <div>
                    <h3 className="font-extrabold text-base sm:text-lg text-[#0f172a]">
                      Aktivitas Peliputan Bulanan
                    </h3>
                    <p className="text-xs text-[#64748b] mt-0.5">
                      Data s.d. {latestDataDate ? formatLongDate(latestDataDate).split(', ')[1] : '-'}
                    </p>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-2xl sm:text-3xl font-heading font-black brand-gradient-text">
                        {hoveredMonth ? (monthCounts[hoveredMonth] || 0) : peakMonth.count}
                      </span>
                      <span className="text-xs text-[#64748b]">
                        {hoveredMonth ? `kegiatan di bulan ${hoveredMonth}` : `kegiatan di bulan puncak (${peakMonth.name})`}
                      </span>
                    </div>
                  </div>

                  {/* Filter hint */}
                  <div className="self-start flex items-center gap-1.5 text-xs font-bold text-[#b45309] bg-[#fef3c7] px-3 py-1 rounded-full">
                    <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Puncak: {peakMonth.name} ({peakMonth.count})</span>
                  </div>
                </div>

                {/* Harmonious Bar Chart */}
                <div className="pt-6 pb-1 flex-1 flex flex-col">
                  <div className="flex items-end justify-between gap-1.5 sm:gap-3 h-48 lg:h-auto lg:flex-1 lg:min-h-[12rem] border-b border-[#e2e8f0] px-1 pb-2">
                    {activeMonths.map((month, mIdx) => {
                      const barColors = [['#2563eb','#60a5fa']];
                      const [barFrom, barTo] = barColors[mIdx % barColors.length];
                      const count = monthCounts[month] || 0;
                      const heightPct = Math.round((count / maxMonthCount) * 100);
                      const isHovered = hoveredMonth === month;
                      const isPeak = month === peakMonth.name;

                      return (
                        <div
                          key={month}
                          onMouseEnter={() => setHoveredMonth(month)}
                          onMouseLeave={() => setHoveredMonth(null)}
                          onClick={() => {
                            setSelectedMonths([month]);
                            setCurrentMenu('rekapitulasi');
                          }}
                          className="flex-1 flex flex-col items-center h-full justify-end cursor-pointer group relative"
                        >
                          {/* Centered Number Above Bar */}
                          <span className={`text-[11px] font-extrabold mb-1 ${isPeak ? 'text-[#b45309]' : 'text-[#64748b]'}`}>
                            {isPeak ? `★ ${count}` : count}
                          </span>

                          {/* Tooltip Floating Pill */}
                          {isHovered && (
                            <div className="absolute -top-9 left-1/2 -translate-x-1/2 z-30 pointer-events-none whitespace-nowrap bg-[#dbeafe] text-[#1e40af] text-[10px] font-bold px-2.5 py-1 rounded-lg shadow-xs flex flex-col items-center">
                              <span>{count} Kegiatan ({month})</span>
                            </div>
                          )}

                          {/* Bar */}
                          <div
                            className={`w-full max-w-[36px] chart-bar-animated rounded-xl transition-all ${
                              isHovered || isPeak ? 'opacity-100 shadow-[0_8px_16px_-8px_rgba(15,23,42,0.5)]' : 'opacity-80'
                            }`}
                            style={{ height: `${Math.max(heightPct, 8)}%`, backgroundImage: isPeak ? 'linear-gradient(180deg, #f59e0b, #fcd34d)' : `linear-gradient(180deg, ${barFrom}, ${barTo})` }}
                          />

                          {/* Month Label */}
                          <span className={`text-[10px] font-bold mt-2 transition-colors ${
                            isHovered ? 'text-[#64748b]' : isPeak ? 'text-[#64748b]' : 'text-[#64748b]'
                          }`}>
                            {month.slice(0, 3)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Footer notes */}
                <div className="flex items-center justify-between pt-3 text-xs text-[#64748b]">
                  <span className="hidden sm:inline">Klik batang untuk melihat kegiatan bulan itu</span>
                  <button 
                    type="button"
                    onClick={() => setCurrentMenu('rekapitulasi')}
                    className="text-[#2563eb] font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Lihat Rekap Lengkap</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>

              </div>

              {/* Right: Kegiatan Peliputan Terbaru */}
              <div className="lg:col-span-4 invo-card p-5 flex flex-col min-w-0">
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#e2e8f0]">
                  <h4 className="font-heading font-extrabold text-[#0f172a] text-sm sm:text-base">
                    Kegiatan Peliputan Terbaru
                  </h4>
                  <button
                    type="button"
                    onClick={() => setCurrentMenu('search')}
                    className="text-xs font-bold text-[#64748b] hover:underline cursor-pointer"
                  >
                    Cari Kegiatan →
                  </button>
                </div>

                <div className="divide-y divide-[#f1f5f9]">
                  {recentActivities.slice(0, 6).map(item => (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedDetailItem(item)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedDetailItem(item);
                        }
                      }}
                      className="py-2.5 px-2 flex items-start justify-between gap-3 group cursor-pointer hover:bg-[#ffffff] rounded-2xl transition-colors"
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <div className="text-[11px] font-bold bg-[#f1f5f9] text-[#475569] border border-[#e2e8f0] rounded-md px-1.5 py-0.5 mt-0.5 shrink-0">
                          #{cleanNomor(item.nomor)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-[#0f172a] text-xs sm:text-sm line-clamp-1 group-hover:text-[#64748b] transition-colors">
                            {item.kegiatan}
                          </p>
                          <div className="flex items-center gap-1.5 text-[11px] text-[#64748b] mt-0.5 font-medium min-w-0">
                            <span className="flex items-center gap-1 whitespace-nowrap shrink-0">
                              <Calendar className="w-3 h-3 text-[#64748b]" />
                              {item.tanggal_formatted || item.tanggal}
                            </span>
                            <span className="shrink-0">•</span>
                            <span className="truncate min-w-0">{item.kota || item.lokasi || '-'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Salin format WhatsApp kegiatan nomor ${cleanNomor(item.nomor)}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            copyReport(item);
                          }}
                          className="p-1.5 rounded-full border border-[#cbd5e1] hover:border-[#64748b] hover:bg-[#f1f5f9] text-[#0f172a] hover:text-[#64748b] transition-colors cursor-pointer shadow-xs"
                          title="Salin WA"
                        >
                          {copyStatus[item.id] ? <Check className="w-3.5 h-3.5 text-[#216950]" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>

            {/* ROW 3: PETA SEBARAN (FULL WIDTH) */}
            <div>
              {/* Right: Peta sebaran liputan */}
              <div className="min-w-0">
                <CoverageMap
                  activities={activities}
                  onOpenActivity={(item) => setSelectedDetailItem(item)}
                  onOpenProvince={(prov) => { setSelectedProvince(prov); navigateMenu('rekapitulasi'); }}
                />
              </div>

            </div>

          </div>
        )}

        {/* ======================================================== */}
        {/* VIEW 3: REKAPITULASI KEGIATAN                            */}
        {/* ======================================================== */}
        {currentMenu === 'rekapitulasi' && (
          <div className="space-y-4 page-transition">
            
            {/* Filter Card */}
            <div className="invo-card p-4 sm:p-5 rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={goBack}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-sans font-semibold text-[#64748b] bg-[#f1f5f9] hover:bg-[#f1f5f9] rounded-full border border-[#cbd5e1] transition-colors cursor-pointer select-none"
                    title="Kembali"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Kembali</span>
                  </button>
                  <div>
                    <h3 className="text-base sm:text-lg font-heading font-black text-[#0f172a] leading-tight">
                      Rekapitulasi Kegiatan
                    </h3>
                    <p className="text-[11px] font-sans text-[#64748b]">
                      Tabel data interaktif seluruh penugasan liputan pimpinan Kementerian PKP.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {activeFiltersCount > 0 && (
                    <button
                      type="button"
                      onClick={resetRekapFilters}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-sans font-semibold rounded-full border border-[#f9cccc] bg-[#fdf2f2] text-[#ef4444] hover:bg-[#FFE0E4] transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Atur Ulang ({activeFiltersCount})</span>
                    </button>
                  )}

                  <button
                    onClick={exportCSV}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-sans font-bold rounded-full bg-[#dbeafe] text-[#1e40af] hover:bg-[#1d4ed8] shadow-xs hover:shadow transition-all cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Ekspor CSV</span>
                  </button>
                </div>
              </div>

              {/* Table search input */}
              <div className="relative mb-3">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748b] pointer-events-none" />
                <input
                  type="text"
                  placeholder="Filter tabel berdasarkan nama kegiatan, lokasi daerah, judul berita, atau nama petugas..."
                  value={rekapSearch}
                  onChange={(e) => setRekapSearch(e.target.value)}
                  className="w-full pl-10 pr-9 py-2 bg-[#ffffff] focus:bg-white border border-[#e2e8f0] focus:border-[#64748b] rounded-full text-[#0f172a] text-xs font-sans placeholder:text-[#64748b] focus:outline-none transition-all"
                />
                {rekapSearch && (
                  <button
                    onClick={() => setRekapSearch('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#64748b] hover:text-[#0f172a]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Filter controls with clear initial labels */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                
                {/* 1. Multi-Select Bulan */}
                <div className="relative" ref={monthPickerRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMonthPickerOpen(!isMonthPickerOpen);
                      setIsNewsStatusPickerOpen(false);
                      setIsVideoStatusPickerOpen(false);
                      setIsProvincePickerOpen(false);
                      setIsOfficerPickerOpen(false);
                    }}
                    className={`w-full bg-white hover:bg-[#ffffff] border rounded-full px-3 py-1.5 text-xs font-sans font-medium flex items-center justify-between text-left transition-colors cursor-pointer ${
                      selectedMonths.length > 0 ? 'border-[#64748b] bg-[#f1f5f9] text-[#64748b] font-bold' : 'border-[#e2e8f0] text-[#0f172a]'
                    }`}
                  >
                    <span className="truncate">
                      {selectedMonths.length === 0
                        ? 'Bulan: Semua'
                        : selectedMonths.length === 1
                        ? `Bulan: ${selectedMonths[0]}`
                        : `Bulan: ${selectedMonths.length} Terpilih`}
                    </span>
                    <ChevronDown className={`w-3.5 h-3.5 text-[#64748b] shrink-0 ml-1 transition-transform duration-200 ${isMonthPickerOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isMonthPickerOpen && (
                    <div className="absolute left-0 mt-1.5 w-72 bg-white rounded-2xl border border-[#e2e8f0] p-3 z-30 shadow-xs popover-motion origin-top-left">
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#e2e8f0] text-xs font-sans">
                        <span className="font-heading font-bold text-[#0f172a] uppercase tracking-wider text-[11px]">Pilih Bulan</span>
                        <button
                          type="button"
                          onClick={() => setSelectedMonths([])}
                          className="text-[#64748b] hover:underline font-bold text-[11px]"
                        >
                          Pilih Semua
                        </button>
                      </div>

                      {/* Quarters */}
                      <div className="grid grid-cols-4 gap-1 mb-2">
                        {[['Q1', ['Januari', 'Februari', 'Maret']], ['Q2', ['April', 'Mei', 'Juni']], ['Q3', ['Juli', 'Agustus', 'September']], ['Q4', ['Oktober', 'November', 'Desember']]].map(([label, qMonths]) => (
                          <button
                            key={label}
                            type="button"
                            onClick={() => selectQuarter(qMonths)}
                            className="px-2 py-1 text-[10px] font-sans font-bold rounded-full bg-[#ffffff] hover:bg-[#f1f5f9] text-[#0f172a] hover:text-[#64748b] border border-[#e2e8f0] transition-colors"
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      {/* Checkboxes */}
                      <div className="space-y-0.5 max-h-48 overflow-y-auto pr-1">
                        {activeMonths.map(month => (
                          <label
                            key={month}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded-2xl hover:bg-[#ffffff] cursor-pointer text-xs font-sans select-none"
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={selectedMonths.includes(month)}
                                onChange={() => toggleMonth(month)}
                                className="h-3.5 w-3.5 rounded text-[#64748b] border-[#e2e8f0] accent-[#2563eb]"
                              />
                              <span className={selectedMonths.includes(month) ? 'font-bold text-[#64748b]' : 'text-[#0f172a]'}>
                                {month}
                              </span>
                            </div>
                            <span className="text-[10px] text-[#64748b] font-sans bg-[#ffffff] px-2 py-0.5 rounded-full">
                              {monthCounts[month] || 0}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Status Berita */}
                <div className="relative" ref={newsStatusPickerRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setIsNewsStatusPickerOpen(!isNewsStatusPickerOpen);
                      setIsMonthPickerOpen(false);
                      setIsVideoStatusPickerOpen(false);
                      setIsProvincePickerOpen(false);
                      setIsOfficerPickerOpen(false);
                    }}
                    className={`w-full bg-white hover:bg-[#ffffff] border rounded-full px-3 py-1.5 text-xs font-sans font-medium flex items-center justify-between text-left transition-colors cursor-pointer ${
                      selectedNewsStatus !== 'all' ? 'border-[#64748b] bg-[#f1f5f9] text-[#64748b] font-bold' : 'border-[#e2e8f0] text-[#0f172a]'
                    }`}
                  >
                    <span className="truncate">
                      {selectedNewsStatus === 'all'
                        ? 'Berita: Semua'
                        : selectedNewsStatus === 'with_news'
                        ? `Berita: Ada (${totalBerita})`
                        : 'Berita: Belum Ada'}
                    </span>
                    <ChevronDown className={`w-3.5 h-3.5 text-[#64748b] shrink-0 ml-1 transition-transform duration-200 ${isNewsStatusPickerOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isNewsStatusPickerOpen && (
                    <div className="absolute left-0 mt-1.5 w-60 bg-white rounded-2xl border border-[#e2e8f0] p-2 z-30 shadow-xs popover-motion origin-top-left">
                      <div className="px-2.5 py-1.5 font-heading font-bold text-[10px] text-[#64748b] uppercase tracking-wider border-b border-[#e2e8f0] mb-1">
                        Status Rilis Berita
                      </div>
                      <div className="space-y-0.5">
                        {[
                          { id: 'all', label: 'Semua Status Berita', count: null, desc: 'Tampilkan seluruh kegiatan' },
                          { id: 'with_news', label: 'Berita Tercantum', count: totalBerita, desc: 'Rilis pers resmi sudah terbit' },
                          { id: 'no_news', label: 'Belum Ada Berita', count: activities.length - totalBerita, desc: 'Belum terbit rilis pers' }
                        ].map(opt => {
                          const isSelected = selectedNewsStatus === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setSelectedNewsStatus(opt.id);
                                setIsNewsStatusPickerOpen(false);
                              }}
                              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-2xl text-xs transition-colors text-left cursor-pointer border ${
                                isSelected
                                  ? 'bg-[#f1f5f9] text-[#64748b] border-[#64748b] font-bold'
                                  : 'hover:bg-[#ffffff] text-[#0f172a] border-transparent font-medium'
                              }`}
                            >
                              <div>
                                <div className="flex items-center gap-1.5 font-sans">
                                  <span>{opt.label}</span>
                                  {opt.count !== null && (
                                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                                      isSelected ? 'bg-[#dbeafe] text-[#1e40af]' : 'bg-[#f1f5f9] text-[#0f172a]'
                                    }`}>
                                      {opt.count}
                                    </span>
                                  )}
                                </div>
                                <div className={`text-[10px] font-sans ${isSelected ? 'text-[#64748b]/80' : 'text-[#64748b]'}`}>{opt.desc}</div>
                              </div>
                              {isSelected && <Check className="w-3.5 h-3.5 text-[#64748b] shrink-0 ml-2" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. Status Video */}
                <div className="relative" ref={videoStatusPickerRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setIsVideoStatusPickerOpen(!isVideoStatusPickerOpen);
                      setIsMonthPickerOpen(false);
                      setIsNewsStatusPickerOpen(false);
                      setIsProvincePickerOpen(false);
                      setIsOfficerPickerOpen(false);
                    }}
                    className={`w-full bg-white hover:bg-[#ffffff] border rounded-full px-3 py-1.5 text-xs font-sans font-medium flex items-center justify-between text-left transition-colors cursor-pointer ${
                      selectedVideoStatus !== 'all' ? 'border-[#64748b] bg-[#f1f5f9] text-[#64748b] font-bold' : 'border-[#e2e8f0] text-[#0f172a]'
                    }`}
                  >
                    <span className="truncate">
                      {selectedVideoStatus === 'all'
                        ? 'Video: Semua'
                        : selectedVideoStatus === 'with_video'
                        ? `Video: Ada (${totalVideo})`
                        : 'Video: Belum Ada'}
                    </span>
                    <ChevronDown className={`w-3.5 h-3.5 text-[#64748b] shrink-0 ml-1 transition-transform duration-200 ${isVideoStatusPickerOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isVideoStatusPickerOpen && (
                    <div className="absolute left-0 mt-1.5 w-60 bg-white rounded-2xl border border-[#e2e8f0] p-2 z-30 shadow-xs popover-motion origin-top-left">
                      <div className="px-2.5 py-1.5 font-heading font-bold text-[10px] text-[#64748b] uppercase tracking-wider border-b border-[#e2e8f0] mb-1">
                        Status Tautan Video
                      </div>
                      <div className="space-y-0.5">
                        {[
                          { id: 'all', label: 'Semua Status Video', count: null, desc: 'Tampilkan seluruh liputan' },
                          { id: 'with_video', label: 'Video Tercantum', count: totalVideo, desc: 'Dokumentasi video tersedia' },
                          { id: 'no_video', label: 'Belum Ada Video', count: activities.length - totalVideo, desc: 'Belum ada tautan video' }
                        ].map(opt => {
                          const isSelected = selectedVideoStatus === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setSelectedVideoStatus(opt.id);
                                setIsVideoStatusPickerOpen(false);
                              }}
                              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-2xl text-xs transition-colors text-left cursor-pointer border ${
                                isSelected
                                  ? 'bg-[#f1f5f9] text-[#64748b] border-[#64748b] font-bold'
                                  : 'hover:bg-[#ffffff] text-[#0f172a] border-transparent font-medium'
                              }`}
                            >
                              <div>
                                <div className="flex items-center gap-1.5 font-sans">
                                  <span>{opt.label}</span>
                                  {opt.count !== null && (
                                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                                      isSelected ? 'bg-[#dbeafe] text-[#1e40af]' : 'bg-[#f1f5f9] text-[#0f172a]'
                                    }`}>
                                      {opt.count}
                                    </span>
                                  )}
                                </div>
                                <div className={`text-[10px] font-sans ${isSelected ? 'text-[#64748b]/80' : 'text-[#64748b]'}`}>{opt.desc}</div>
                              </div>
                              {isSelected && <Check className="w-3.5 h-3.5 text-[#64748b] shrink-0 ml-2" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* 4. Provinsi */}
                <div className="relative" ref={provincePickerRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setIsProvincePickerOpen(!isProvincePickerOpen);
                      setIsMonthPickerOpen(false);
                      setIsNewsStatusPickerOpen(false);
                      setIsVideoStatusPickerOpen(false);
                      setIsOfficerPickerOpen(false);
                    }}
                    className={`w-full bg-white hover:bg-[#ffffff] border rounded-full px-3 py-1.5 text-xs font-sans font-medium flex items-center justify-between text-left transition-colors cursor-pointer ${
                      selectedProvince !== 'all' ? 'border-[#64748b] bg-[#f1f5f9] text-[#64748b] font-bold' : 'border-[#e2e8f0] text-[#0f172a]'
                    }`}
                  >
                    <span className="truncate">
                      {selectedProvince === 'all' ? 'Wilayah: Semua' : `Wilayah: ${selectedProvince}`}
                    </span>
                    <ChevronDown className={`w-3.5 h-3.5 text-[#64748b] shrink-0 ml-1 transition-transform duration-200 ${isProvincePickerOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isProvincePickerOpen && (
                    <div className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-72 bg-white rounded-2xl border border-[#e2e8f0] p-3 z-30 shadow-xs popover-motion origin-top-left sm:origin-top-right">
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#e2e8f0] text-xs font-sans">
                        <div>
                          <span className="font-heading font-bold text-[#0f172a] uppercase tracking-wider block text-[11px]">Filter Wilayah</span>
                          <span className="text-[10px] text-[#64748b]">{provinces.length} provinsi tercatat</span>
                        </div>
                        {selectedProvince !== 'all' && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProvince('all');
                              setIsProvincePickerOpen(false);
                            }}
                            className="text-[#64748b] hover:underline font-bold text-[11px]"
                          >
                            Reset
                          </button>
                        )}
                      </div>

                      {/* Mini search for province */}
                      <div className="relative mb-2">
                        <Search className="w-3.5 h-3.5 text-[#64748b] absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={provinceSearch}
                          onChange={(e) => setProvinceSearch(e.target.value)}
                          placeholder="Cari provinsi..."
                          className="w-full pl-8 pr-7 py-1 text-xs bg-[#ffffff] focus:bg-white border border-[#e2e8f0] focus:border-[#64748b] rounded-full focus:outline-none font-sans"
                        />
                        {provinceSearch && (
                          <button
                            type="button"
                            onClick={() => setProvinceSearch('')}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-[#0f172a]"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>

                      <div className="space-y-0.5 max-h-52 overflow-y-auto pr-1">
                        {/* Option 'Semua Wilayah' */}
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProvince('all');
                            setIsProvincePickerOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-2xl text-xs font-sans transition-colors text-left cursor-pointer border ${
                            selectedProvince === 'all'
                              ? 'bg-[#f1f5f9] text-[#64748b] border-[#64748b] font-bold'
                              : 'hover:bg-[#ffffff] text-[#0f172a] border-transparent font-medium'
                          }`}
                        >
                          <span>Semua Wilayah</span>
                          {selectedProvince === 'all' && <Check className="w-3.5 h-3.5 text-[#64748b] shrink-0 ml-2" />}
                        </button>

                        {filteredProvinces.map(p => {
                          const isSelected = selectedProvince === p;
                          const count = provinceCounts[p] || 0;
                          return (
                            <button
                              key={p}
                              type="button"
                              onClick={() => {
                                setSelectedProvince(p);
                                setIsProvincePickerOpen(false);
                              }}
                              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-2xl text-xs font-sans transition-colors text-left cursor-pointer border ${
                                isSelected
                                  ? 'bg-[#f1f5f9] text-[#64748b] border-[#64748b] font-bold'
                                  : 'hover:bg-[#ffffff] text-[#0f172a] border-transparent font-medium'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 truncate">
                                <MapPin className={`w-3 h-3 shrink-0 ${isSelected ? 'text-[#64748b]' : 'text-[#64748b]'}`} />
                                <span className="truncate">{p}</span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                  isSelected ? 'bg-[#dbeafe] text-[#1e40af]' : 'bg-[#f1f5f9] text-[#0f172a]'
                                }`}>
                                  {count}
                                </span>
                                {isSelected && <Check className="w-3.5 h-3.5 text-[#64748b] shrink-0" />}
                              </div>
                            </button>
                          );
                        })}
                        {filteredProvinces.length === 0 && (
                          <div className="text-center py-4 text-xs font-sans text-[#64748b]">
                            Provinsi tidak ditemukan
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* 5. Multi-Select Petugas */}
                <div className="relative" ref={officerPickerRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setIsOfficerPickerOpen(!isOfficerPickerOpen);
                      setIsMonthPickerOpen(false);
                      setIsNewsStatusPickerOpen(false);
                      setIsVideoStatusPickerOpen(false);
                      setIsProvincePickerOpen(false);
                    }}
                    className={`w-full bg-white hover:bg-[#ffffff] border rounded-full px-3 py-1.5 text-xs font-sans font-medium flex items-center justify-between text-left transition-colors cursor-pointer ${
                      selectedOfficers.length > 0 ? 'border-[#e2e8f0] bg-[#f1f5f9] text-[#0f172a] font-bold' : 'border-[#e2e8f0] text-[#0f172a]'
                    }`}
                  >
                    <span className="truncate">
                      {selectedOfficers.length === 0
                        ? 'Petugas: Semua'
                        : selectedOfficers.length === 1
                        ? `Petugas: ${selectedOfficers[0]}`
                        : `Petugas: ${selectedOfficers.length} Terpilih`}
                    </span>
                    <ChevronDown className={`w-3.5 h-3.5 shrink-0 ml-1 transition-transform duration-200 ${
                      selectedOfficers.length > 0 ? 'text-[#0f172a]' : 'text-[#64748b]'
                    } ${isOfficerPickerOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isOfficerPickerOpen && (
                    <div className="absolute right-0 mt-1.5 w-72 bg-white rounded-2xl border border-[#e2e8f0] p-3 z-30 shadow-xs popover-motion origin-top-right">
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#e2e8f0] text-xs font-sans">
                        <div>
                          <span className="font-heading font-bold text-[#0f172a] uppercase tracking-wider block text-[11px]">Filter Personil Tim</span>
                          <span className="text-[10px] text-[#64748b]">Harus bertugas bersama</span>
                        </div>
                        {selectedOfficers.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSelectedOfficers([])}
                            className="text-[#0f172a] hover:underline font-bold text-[11px]"
                          >
                            Reset
                          </button>
                        )}
                      </div>

                      <input
                        type="text"
                        placeholder="Cari nama personil..."
                        value={officerSearch}
                        onChange={(e) => setOfficerSearch(e.target.value)}
                        className="w-full pl-3 pr-2 py-1.5 mb-2 bg-[#ffffff] focus:bg-white border border-[#e2e8f0] rounded-full text-[#0f172a] text-xs font-sans focus:border-[#e2e8f0] focus:outline-none transition-all"
                      />

                      <div className="space-y-0.5 max-h-48 overflow-y-auto pr-1">
                        {officerStats
                          .filter(o => o.name.toLowerCase().includes(officerSearch.toLowerCase()))
                          .map(officer => (
                            <label
                              key={officer.name}
                              className="flex items-center justify-between px-2.5 py-1.5 rounded-2xl hover:bg-[#ffffff] cursor-pointer text-xs font-sans select-none"
                            >
                              <div className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={selectedOfficers.includes(officer.name)}
                                  onChange={() => toggleOfficer(officer.name)}
                                  className="h-3.5 w-3.5 rounded text-[#0f172a] border-[#e2e8f0] accent-[#2563eb]"
                                />
                                <span className={selectedOfficers.includes(officer.name) ? 'font-bold text-[#0f172a]' : 'text-[#0f172a]'}>
                                  {officer.name}
                                </span>
                              </div>
                              <span className="text-[10px] text-[#64748b] font-sans bg-[#ffffff] px-2 py-0.5 rounded-full">
                                {officer.count}
                              </span>
                            </label>
                          ))}
                      </div>
                    </div>
                  )}
                </div>

              </div>

              {/* Active Filter Chips */}
              {(selectedMonths.length > 0 || selectedOfficers.length > 0 || selectedProvince !== 'all' || selectedNewsStatus !== 'all' || selectedVideoStatus !== 'all') && (
                <div className="flex items-center gap-1.5 flex-wrap pt-3 mt-3 border-t border-[#e2e8f0] text-xs font-sans">
                  <span className="text-[#64748b] uppercase tracking-wider text-[11px] font-bold">Filter aktif:</span>

                  {selectedMonths.map(m => (
                    <span key={m} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f1f5f9] text-[#64748b] border border-[#cbd5e1] font-semibold text-xs">
                      Bulan: {m}
                      <button type="button" onClick={() => toggleMonth(m)} className="hover:text-[#2563eb] cursor-pointer">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}

                  {selectedProvince !== 'all' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f1f5f9] text-[#64748b] border border-[#cbd5e1] font-semibold text-xs">
                      Wilayah: {selectedProvince}
                      <button type="button" onClick={() => setSelectedProvince('all')} className="hover:text-[#2563eb] cursor-pointer">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}

                  {selectedNewsStatus !== 'all' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f1f5f9] text-[#64748b] border border-[#cbd5e1] font-semibold text-xs">
                      Berita: {selectedNewsStatus === 'with_news' ? 'Tercantum' : 'Belum Ada'}
                      <button type="button" onClick={() => setSelectedNewsStatus('all')} className="hover:text-[#2563eb] cursor-pointer">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}

                  {selectedVideoStatus !== 'all' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f1f5f9] text-[#64748b] border border-[#cbd5e1] font-semibold text-xs">
                      Video: {selectedVideoStatus === 'with_video' ? 'Tercantum' : 'Belum Ada'}
                      <button type="button" onClick={() => setSelectedVideoStatus('all')} className="hover:text-[#2563eb] cursor-pointer">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}

                  {selectedOfficers.map(name => (
                    <span key={name} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f1f5f9] text-[#0f172a] border border-[#e2e8f0] font-semibold text-xs">
                      {name}
                      <button type="button" onClick={() => toggleOfficer(name)} className="hover:text-[#64748b] cursor-pointer">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}

                  {(rekapSort.field !== DEFAULT_REKAP_SORT.field || rekapSort.direction !== DEFAULT_REKAP_SORT.direction) && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ffffff] text-[#0f172a] border border-[#e2e8f0] font-semibold text-xs">
                      Urutan: {currentSortLabel}
                      <button
                        type="button"
                        onClick={() => setRekapSort(DEFAULT_REKAP_SORT)}
                        className="hover:text-[#0f172a] cursor-pointer"
                        title="Kembalikan urutan default"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={resetRekapFilters}
                    className="text-xs font-sans font-bold text-[#64748b] hover:underline ml-1 cursor-pointer"
                  >
                    Atur Ulang Semua
                  </button>
                </div>
              )}

            </div>

            {/* Results Counter & Sort Selector Above Table */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1 text-xs font-sans text-[#64748b]">
              <p>
                Menampilkan <span className="text-[#0f172a] font-heading font-black">{sortedRekapResults.length}</span> dari {activities.length} kegiatan
              </p>

              <div className="flex items-center gap-2">
                {/* Sort Dropdown Selector */}
                <div className="relative" ref={sortPickerRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSortPickerOpen(!isSortPickerOpen);
                      setIsMonthPickerOpen(false);
                      setIsNewsStatusPickerOpen(false);
                      setIsVideoStatusPickerOpen(false);
                      setIsProvincePickerOpen(false);
                      setIsOfficerPickerOpen(false);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-sans font-semibold border transition-colors cursor-pointer select-none ${
                      rekapSort.field !== DEFAULT_REKAP_SORT.field || rekapSort.direction !== DEFAULT_REKAP_SORT.direction
                        ? 'bg-[#2563eb] border-[#2563eb] text-white shadow-xs'
                        : 'bg-white hover:bg-[#ffffff] border-[#e2e8f0] text-[#0f172a]'
                    }`}
                  >
                    <ArrowUpDown className="w-3.5 h-3.5 shrink-0" />
                    <span>Urutkan: <strong>{currentSortLabel}</strong></span>
                    <ChevronDown className={`w-3 h-3 shrink-0 transition-transform duration-200 ${isSortPickerOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isSortPickerOpen && (
                    <div className="absolute right-0 mt-1.5 w-64 bg-white rounded-2xl border border-[#e2e8f0] p-2 z-30 shadow-xs popover-motion origin-top-right">
                      <div className="px-2.5 py-1.5 font-heading font-bold text-[10px] text-[#64748b] uppercase tracking-wider border-b border-[#e2e8f0] mb-1">
                        Pilihan Urutan Data
                      </div>
                      <div className="space-y-0.5 max-h-64 overflow-y-auto">
                        {SORT_OPTIONS.map(opt => {
                          const isSelected = rekapSort.field === opt.field && rekapSort.direction === opt.direction;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setRekapSort({ field: opt.field, direction: opt.direction });
                                setIsSortPickerOpen(false);
                              }}
                              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-2xl text-xs font-sans transition-colors text-left cursor-pointer border ${
                                isSelected
                                  ? 'bg-[#f1f5f9] text-[#64748b] border-[#64748b] font-bold'
                                  : 'hover:bg-[#ffffff] text-[#0f172a] border-transparent font-medium'
                              }`}
                            >
                              <span>{opt.label}</span>
                              {isSelected && <Check className="w-3.5 h-3.5 text-[#64748b] shrink-0 ml-2" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Table Card (iFraldas Soft Elevation & Rounded Architecture) */}
            <div className="invo-card overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
              <div className="overflow-x-auto max-h-[640px]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 z-10 bg-[#ffffff] border-b border-[#e2e8f0] text-[#0f172a] font-heading font-bold text-xs select-none">
                    <tr>
                      {/* No */}
                      <th
                        role="columnheader"
                        tabIndex={0}
                        aria-sort={rekapSort.field === 'nomor' ? (rekapSort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
                        onClick={() => handleToggleSort('nomor')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleToggleSort('nomor');
                          }
                        }}
                        className="py-3 px-3 w-14 text-center cursor-pointer hover:bg-[#f1f5f9]/50 transition-colors group/th focus-visible:outline-2 focus-visible:outline-[#64748b]"
                        title="Klik untuk mengurutkan nomor (1-N / N-1)"
                      >
                        <div className="inline-flex items-center gap-1 justify-center">
                          <span className={rekapSort.field === 'nomor' ? 'text-[#64748b] font-black' : ''}>No</span>
                          {rekapSort.field === 'nomor' ? (
                            rekapSort.direction === 'asc' ? <ArrowUp className="w-3 h-3 text-[#64748b]" /> : <ArrowDown className="w-3 h-3 text-[#64748b]" />
                          ) : (
                            <ArrowUpDown className="w-2.5 h-2.5 text-[#64748b] opacity-40 group-hover/th:opacity-100 transition-opacity" />
                          )}
                        </div>
                      </th>

                      {/* Tanggal */}
                      <th
                        role="columnheader"
                        tabIndex={0}
                        aria-sort={rekapSort.field === 'tanggal' ? (rekapSort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
                        onClick={() => handleToggleSort('tanggal')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleToggleSort('tanggal');
                          }
                        }}
                        className="py-3 px-3 w-32 whitespace-nowrap cursor-pointer hover:bg-[#f1f5f9]/50 transition-colors group/th focus-visible:outline-2 focus-visible:outline-[#64748b]"
                        title="Klik untuk mengurutkan tanggal (Terbaru / Terlama)"
                      >
                        <div className="flex items-center gap-1">
                          <span className={rekapSort.field === 'tanggal' ? 'text-[#64748b] font-black' : ''}>Tanggal</span>
                          {rekapSort.field === 'tanggal' ? (
                            rekapSort.direction === 'asc' ? <ArrowUp className="w-3 h-3 text-[#64748b]" /> : <ArrowDown className="w-3 h-3 text-[#64748b]" />
                          ) : (
                            <ArrowUpDown className="w-2.5 h-2.5 text-[#64748b] opacity-40 group-hover/th:opacity-100 transition-opacity" />
                          )}
                        </div>
                      </th>

                      {/* Nama Kegiatan */}
                      <th
                        role="columnheader"
                        tabIndex={0}
                        aria-sort={rekapSort.field === 'kegiatan' ? (rekapSort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
                        onClick={() => handleToggleSort('kegiatan')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleToggleSort('kegiatan');
                          }
                        }}
                        className="py-3 px-3 min-w-[240px] cursor-pointer hover:bg-[#f1f5f9]/50 transition-colors group/th focus-visible:outline-2 focus-visible:outline-[#64748b]"
                        title="Klik untuk mengurutkan nama kegiatan (A-Z / Z-A)"
                      >
                        <div className="flex items-center gap-1">
                          <span className={rekapSort.field === 'kegiatan' ? 'text-[#64748b] font-black' : ''}>Nama Kegiatan</span>
                          {rekapSort.field === 'kegiatan' ? (
                            rekapSort.direction === 'asc' ? <ArrowUp className="w-3 h-3 text-[#64748b]" /> : <ArrowDown className="w-3 h-3 text-[#64748b]" />
                          ) : (
                            <ArrowUpDown className="w-2.5 h-2.5 text-[#64748b] opacity-40 group-hover/th:opacity-100 transition-opacity" />
                          )}
                        </div>
                      </th>

                      {/* Lokasi */}
                      <th
                        role="columnheader"
                        tabIndex={0}
                        aria-sort={rekapSort.field === 'lokasi' ? (rekapSort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
                        onClick={() => handleToggleSort('lokasi')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleToggleSort('lokasi');
                          }
                        }}
                        className="py-3 px-3 min-w-[150px] cursor-pointer hover:bg-[#f1f5f9]/50 transition-colors group/th focus-visible:outline-2 focus-visible:outline-[#64748b]"
                        title="Klik untuk mengurutkan lokasi wilayah (A-Z / Z-A)"
                      >
                        <div className="flex items-center gap-1">
                          <span className={rekapSort.field === 'lokasi' ? 'text-[#64748b] font-black' : ''}>Lokasi</span>
                          {rekapSort.field === 'lokasi' ? (
                            rekapSort.direction === 'asc' ? <ArrowUp className="w-3 h-3 text-[#64748b]" /> : <ArrowDown className="w-3 h-3 text-[#64748b]" />
                          ) : (
                            <ArrowUpDown className="w-2.5 h-2.5 text-[#64748b] opacity-40 group-hover/th:opacity-100 transition-opacity" />
                          )}
                        </div>
                      </th>

                      {/* Petugas */}
                      <th
                        role="columnheader"
                        tabIndex={0}
                        aria-sort={rekapSort.field === 'petugas' ? (rekapSort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
                        onClick={() => handleToggleSort('petugas')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleToggleSort('petugas');
                          }
                        }}
                        className="py-3 px-3 min-w-[160px] cursor-pointer hover:bg-[#f1f5f9]/50 transition-colors group/th focus-visible:outline-2 focus-visible:outline-[#64748b]"
                        title="Klik untuk mengurutkan nama petugas (A-Z / Z-A)"
                      >
                        <div className="flex items-center gap-1">
                          <span className={rekapSort.field === 'petugas' ? 'text-[#64748b] font-black' : ''}>Petugas</span>
                          {rekapSort.field === 'petugas' ? (
                            rekapSort.direction === 'asc' ? <ArrowUp className="w-3 h-3 text-[#64748b]" /> : <ArrowDown className="w-3 h-3 text-[#64748b]" />
                          ) : (
                            <ArrowUpDown className="w-2.5 h-2.5 text-[#64748b] opacity-40 group-hover/th:opacity-100 transition-opacity" />
                          )}
                        </div>
                      </th>

                      {/* Berita */}
                      <th
                        role="columnheader"
                        tabIndex={0}
                        aria-sort={rekapSort.field === 'berita' ? (rekapSort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
                        onClick={() => handleToggleSort('berita')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleToggleSort('berita');
                          }
                        }}
                        className="py-3 px-3 w-28 text-center cursor-pointer hover:bg-[#f1f5f9]/50 transition-colors group/th focus-visible:outline-2 focus-visible:outline-[#64748b]"
                        title="Klik untuk mengurutkan status berita (Ada / Tidak Ada)"
                      >
                        <div className="inline-flex items-center gap-1 justify-center">
                          <span className={rekapSort.field === 'berita' ? 'text-[#64748b] font-black' : ''}>Berita</span>
                          {rekapSort.field === 'berita' ? (
                            rekapSort.direction === 'asc' ? <ArrowUp className="w-3 h-3 text-[#64748b]" /> : <ArrowDown className="w-3 h-3 text-[#64748b]" />
                          ) : (
                            <ArrowUpDown className="w-2.5 h-2.5 text-[#64748b] opacity-40 group-hover/th:opacity-100 transition-opacity" />
                          )}
                        </div>
                      </th>

                      {/* Video */}
                      <th
                        role="columnheader"
                        tabIndex={0}
                        aria-sort={rekapSort.field === 'video' ? (rekapSort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
                        onClick={() => handleToggleSort('video')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleToggleSort('video');
                          }
                        }}
                        className="py-3 px-3 w-28 text-center cursor-pointer hover:bg-[#f1f5f9]/50 transition-colors group/th focus-visible:outline-2 focus-visible:outline-[#64748b]"
                        title="Klik untuk mengurutkan status video (Ada / Tidak Ada)"
                      >
                        <div className="inline-flex items-center gap-1 justify-center">
                          <span className={rekapSort.field === 'video' ? 'text-[#64748b] font-black' : ''}>Video</span>
                          {rekapSort.field === 'video' ? (
                            rekapSort.direction === 'asc' ? <ArrowUp className="w-3 h-3 text-[#64748b]" /> : <ArrowDown className="w-3 h-3 text-[#64748b]" />
                          ) : (
                            <ArrowUpDown className="w-2.5 h-2.5 text-[#64748b] opacity-40 group-hover/th:opacity-100 transition-opacity" />
                          )}
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f5f9] bg-white">
                    {sortedRekapResults.slice(0, rekapVisible).map(item => {
                      const hasNews = item.ada_berita && item.link_berita;
                      const hasVideo = item.ada_video && (item.link_video || (item.link_videos && item.link_videos.length > 0));
                      const videoNeedsCheck = item.ada_video && !hasVideo;

                      return (
                        <tr
                          key={item.id}
                          role="button"
                          tabIndex={0}
                          aria-label={`Detail kegiatan nomor ${cleanNomor(item.nomor)}: ${item.kegiatan}`}
                          onClick={() => setSelectedDetailItem(item)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedDetailItem(item);
                            }
                          }}
                          className="hover:bg-[#f1f5f9]/20 cursor-pointer transition-colors group focus-visible:outline-2 focus-visible:outline-[#64748b]"
                        >
                          <td className="py-2.5 px-3 text-center">
                            <span className="px-2 py-0.5 rounded-full bg-[#f1f5f9] text-[#64748b] font-heading font-black text-xs inline-block">
                              #{cleanNomor(item.nomor)}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap font-sans text-xs text-[#64748b]">
                            {item.tanggal_formatted || item.tanggal}
                          </td>
                          <td className="py-2.5 px-3 font-sans font-semibold text-xs text-[#0f172a] leading-snug group-hover:text-[#64748b] transition-colors">
                            {item.kegiatan}
                          </td>
                          <td className="py-2.5 px-3 font-sans text-xs text-[#64748b]">
                            {item.lokasi || '-'}
                          </td>
                          
                          {/* Petugas: Max 2 names + '+N' chip to maintain uniform row height */}
                          <td className="py-2.5 px-3">
                            <div className="flex flex-wrap items-center gap-1">
                              {item.petugas.slice(0, 2).map((o, idx) => (
                                <button
                                  type="button"
                                  key={idx}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleOfficer(o);
                                  }}
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-sans cursor-pointer transition-colors border ${
                                    selectedOfficers.includes(o)
                                      ? 'bg-[#f1f5f9] text-[#0f172a] border-[#e2e8f0] font-bold'
                                      : 'bg-[#ffffff] hover:bg-[#f1f5f9] text-[#0f172a] hover:text-[#64748b] border-[#e2e8f0]'
                                  }`}
                                  title="Klik untuk memfilter personil ini"
                                  aria-label={`Filter kegiatan petugas ${o}`}
                                >
                                  {o}
                                </button>
                              ))}
                              {item.petugas.length > 2 && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedDetailItem(item);
                                  }}
                                  className="px-2 py-0.5 rounded-full text-[10px] font-sans font-bold bg-[#f1f5f9] text-[#64748b] border border-[#cbd5e1] hover:bg-[#f1f5f9] transition-colors cursor-pointer"
                                  title={item.petugas.slice(2).join(', ')}
                                >
                                  +{item.petugas.length - 2}
                                </button>
                              )}
                              {item.petugas.length === 0 && (
                                <span className="text-[#64748b] italic font-sans text-[10px]">-</span>
                              )}
                            </div>
                          </td>

                          {/* Kolom Berita: Hanya Tercantum saja */}
                          <td className="py-2.5 px-3 text-center">
                            {hasNews ? (
                              <a
                                href={item.link_berita}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                title={item.judul_berita || 'Buka rilis resmi pkp.go.id'}
                                className="inline-flex items-center gap-1 font-sans text-[10px] font-bold text-[#216950] bg-[#eff6ff] hover:bg-[#DCFCE7] border border-[#bfdbfe] px-2.5 py-0.5 rounded-full transition-colors"
                              >
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                <span>Tercantum</span>
                              </a>
                            ) : item.ada_berita ? (
                              <span className="inline-flex items-center gap-1 font-sans text-[10px] font-semibold text-[#a65a12] bg-[#fef7ef] border border-[#fcdbb8] px-2 py-0.5 rounded-full">
                                <AlertCircle className="w-3 h-3 text-[#a65a12] shrink-0" />
                                <span>Perlu Cek</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-sans text-[10px] text-[#64748b] px-2 py-0.5">
                                <Minus className="w-3 h-3 text-[#64748b] shrink-0" />
                                <span>Tidak Ada</span>
                              </span>
                            )}
                          </td>

                          {/* Kolom Video: Multi-Video or Single Video */}
                          <td className="py-2.5 px-3 text-center">
                            {hasVideo ? (
                              item.link_videos && item.link_videos.length > 1 ? (
                                <div className="inline-flex items-center gap-1 justify-center flex-wrap" onClick={(e) => e.stopPropagation()}>
                                  {item.link_videos.map((vUrl, idx) => (
                                    <a
                                      key={idx}
                                      href={vUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-0.5 font-sans font-bold text-[10px] text-[#64748b] bg-[#f1f5f9] border border-[#cbd5e1] hover:bg-[#f1f5f9] px-2 py-0.5 rounded-full transition-colors"
                                      title={`Video ${idx + 1}: ${vUrl}`}
                                    >
                                      <Video className="w-2.5 h-2.5" />
                                      <span>V{idx + 1}</span>
                                      <ArrowUpRight className="w-2 h-2 opacity-60" />
                                    </a>
                                  ))}
                                </div>
                              ) : (
                                <a
                                  href={item.link_video || item.link_videos?.[0]}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 font-sans font-bold text-[10px] text-[#64748b] bg-[#f1f5f9] border border-[#cbd5e1] hover:bg-[#f1f5f9] px-2.5 py-0.5 rounded-full transition-colors"
                                  title="Buka tautan video liputan"
                                >
                                  <Video className="w-3 h-3" />
                                  <span>Tercantum</span>
                                  <ArrowUpRight className="w-2.5 h-2.5 opacity-60" />
                                </a>
                              )
                            ) : videoNeedsCheck ? (
                              <span className="inline-flex items-center gap-1 font-sans text-[10px] font-semibold text-[#a65a12] bg-[#fef7ef] border border-[#fcdbb8] px-2 py-0.5 rounded-full">
                                <AlertCircle className="w-3 h-3 text-[#a65a12]" />
                                <span>Perlu Cek</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-sans text-[10px] text-[#64748b] px-2 py-0.5">
                                <Minus className="w-3 h-3 text-[#64748b]" />
                                <span>Tidak Ada</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {rekapVisible < sortedRekapResults.length && (
                  <div ref={rekapSentinelRef} className="py-4 text-center text-xs text-[#94a3b8]">
                    Memuat {Math.min(REKAP_CHUNK * 2, sortedRekapResults.length - rekapVisible)} baris berikutnya…
                  </div>
                )}
              </div>
            </div>

          </div>
        )}

        {/* ======================================================== */}
        {/* ======================================================== */}
        {/* VIEW 4: TIM PELIPUTAN (25 PERSONIL WITH AVATARS & BARS)  */}
        {/* ======================================================== */}
        {currentMenu === 'tim' && (
          <div className="space-y-4 page-transition">
            <div className="invo-card p-4 sm:p-6 rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-[#e2e8f0]">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={goBack}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-sans font-semibold text-[#64748b] bg-[#f1f5f9] hover:bg-[#f1f5f9] rounded-full border border-[#cbd5e1] transition-colors cursor-pointer select-none"
                    title="Kembali"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Kembali</span>
                  </button>
                  <div>
                    <h3 className="text-base sm:text-lg font-heading font-black text-[#0f172a] leading-tight">
                      Tim Peliputan
                    </h3>
                    <p className="text-[11px] font-sans text-[#64748b]">
                      Arsip personil liputan Biro Komunikasi Publik PKP
                    </p>
                  </div>
                </div>
                <div className="font-sans text-xs font-bold bg-[#f1f5f9] text-[#0f172a] border border-[#e2e8f0] px-3.5 py-1.5 rounded-full self-start sm:self-auto shadow-xs">
                  Total {officerStats.length} Personil
                </div>
              </div>

              {/* 25 Personil Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
                {officerStats.map((officer, index) => {
                  const peakM = officerPeakMonths[officer.name] || 'Juli';
                  const palette = [['#2563eb','#dbeafe'],['#334155','#e2e8f0'],['#b45309','#fef3c7']];
                  const [accent, soft] = palette[index % palette.length];
                  const maxCount = officerStats[0]?.count || 1;
                  const medal = ['#fbe1a0', '#e2e7ed', '#f8d3b8'][index];
                  const share = activities.length ? Math.round((officer.count / activities.length) * 100) : 0;

                  return (
                    <button
                      type="button"
                      key={officer.name}
                      onClick={() => {
                        setSelectedOfficers([officer.name]);
                        setCurrentMenu('rekapitulasi');
                      }}
                      className="invo-card invo-card-hover p-4 text-left cursor-pointer group flex flex-col gap-3 motion-card-enter"
                    >
                      <div className="flex items-center justify-between w-full">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-11 h-11 rounded-2xl font-black text-sm flex items-center justify-center shrink-0"
                            style={{ background: soft, color: accent }}
                          >
                            {getInitials(officer.name)}
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-[15px] font-extrabold text-[#0f172a] truncate">{officer.name}</h4>
                            <p className="text-xs text-[#64748b]">Paling aktif: <span className="font-bold" style={{ color: accent }}>{peakM}</span></p>
                          </div>
                        </div>
                        {medal ? (
                          <span className="w-8 h-8 rounded-full flex items-center justify-center text-[#4a3b12] text-xs font-black shrink-0" style={{ background: medal }} title={`Peringkat ${index + 1}`}>
                            {index + 1}
                          </span>
                        ) : (
                          <span className="text-xs font-bold text-[#94a3b8] shrink-0">#{index + 1}</span>
                        )}
                      </div>

                      <div className="w-full">
                        <div className="flex items-baseline justify-between mb-1.5">
                          <span className="text-xl font-black text-[#0f172a]">{officer.count} <span className="text-xs font-bold text-[#64748b]">kegiatan</span></span>
                          <span className="text-xs font-bold" style={{ color: accent }}>{share}%</span>
                        </div>
                        <div className="h-2 w-full rounded-full overflow-hidden" style={{ background: soft }}>
                          <div className="h-full rounded-full" style={{ width: `${Math.max(4, (officer.count / maxCount) * 100)}%`, background: accent, opacity: 0.45 }} />
                        </div>
                      </div>

                      <span className="text-xs font-bold inline-flex items-center gap-0.5 group-hover:underline" style={{ color: accent }}>
                        Lihat kegiatan <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* VIEW 5: LAPORAN (UNDER MAINTENANCE)                      */}
        {/* ======================================================== */}
        {MAINTENANCE_IDS.includes(currentMenu) && (() => {
          const page = MAINTENANCE_PAGES.find(m => m.id === currentMenu);
          const Icon = page.icon;
          return (
            <div className="max-w-2xl mx-auto py-8 page-transition">
              <div className="invo-card p-6 sm:p-10 text-center">
                <div className="w-16 h-16 bg-[#eff6ff] text-[#2563eb] rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Icon className="w-8 h-8" aria-hidden="true" />
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 bg-[#fef3c7] text-[#92400e] rounded-full mb-3">
                  <Wrench className="w-3.5 h-3.5" aria-hidden="true" /> Dalam pengembangan
                </span>
                <h3 className="text-xl sm:text-2xl font-black text-[#0f172a]">{page.heading}</h3>
                <p className="text-sm text-[#64748b] mt-2 max-w-sm mx-auto leading-relaxed">{page.body}</p>
                <button
                  type="button"
                  onClick={goBack}
                  className="mt-6 px-5 py-2.5 rounded-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Kembali</span>
                </button>
              </div>
            </div>
          );
        })()}

        {/* ======================================================== */}
        {/* VIEW 7: MAJALAH GRYA                                      */}
        {/* ======================================================== */}
        {currentMenu === 'grya' && (() => {
          const editions = gryaData.edisi || [];
          return (
            <div className="space-y-4 page-transition">
              <div className="invo-card p-5 sm:p-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={goBack}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#475569] bg-[#f1f5f9] hover:bg-[#e2e8f0] rounded-full border border-[#cbd5e1] transition-colors cursor-pointer select-none shrink-0"
                      title="Kembali"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Kembali</span>
                    </button>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg sm:text-2xl font-black text-[#0f172a] tracking-tight">Majalah GRYA</h2>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#dbeafe] text-[#1e40af] text-xs font-bold">
                          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                          {editions.length} edisi
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-[#64748b] mt-0.5">Majalah resmi Kementerian PKP, dibaca online di pkp.go.id</p>
                    </div>
                  </div>
                  <a
                    href={gryaData.sumber}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="self-start md:self-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#e2e8f0] text-sm font-bold text-[#0f172a] hover:bg-[#f1f5f9] transition-colors"
                  >
                    Buka di pkp.go.id <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </a>
                </div>
              </div>

              {editions.length === 0 ? (
                <div className="invo-card p-10 text-center text-sm text-[#64748b]">Belum ada edisi yang tersinkron.</div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {editions.map(ed => {
                    return (
                      <div key={ed.link} className="invo-card invo-card-hover overflow-hidden flex flex-col">
                        <a
                          href={ed.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block bg-[#f1f5f9] aspect-[3/4] overflow-hidden group"
                          aria-label={`Baca ${ed.judul} di pkp.go.id`}
                        >
                          {ed.sampul ? (
                            <img
                              src={ed.sampul}
                              alt={`Sampul ${ed.judul}`}
                              loading="lazy"
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center"><BookOpen className="w-12 h-12 text-[#cbd5e1]" /></div>
                          )}
                        </a>
                        <div className="p-5 flex flex-col gap-3 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#dbeafe] text-[#1e40af]">Edisi {ed.edisi ? ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][ed.edisi] || ed.edisi : '-'}</span>
                            <span className="text-xs font-semibold text-[#64748b]">{ed.tahun}</span>
                          </div>
                          <h3 className="text-2xl font-black text-[#0f172a] leading-tight">{ed.judul}</h3>
                          <a
                            href={ed.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-auto inline-flex items-center justify-center gap-1.5 h-10 rounded-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-bold transition-colors"
                          >
                            Baca online <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/* ======================================================== */}
        {/* VIEW 6: BERITA (KLIPING & RILIS PERS RESMI)              */}
        {/* ======================================================== */}
        {currentMenu === 'berita' && (
          <div className="space-y-4 page-transition">
            
            {/* Top Card: Filter Bar, Year Selector, Search & Statistics */}
            <div className="invo-card p-4 sm:p-6 rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
              
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-[#e2e8f0]">
                <div className="flex items-center gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg sm:text-2xl font-black text-[#0f172a] tracking-tight">
                        Berita & rilis pers
                      </h2>
                    </div>
                    <p className="text-[11px] font-sans text-[#64748b]">
                      Arsip rilis resmi dari pkp.go.id
                    </p>
                  </div>
                </div>

                {/* Year Switcher Pills */}
                <div className="flex items-center gap-1 bg-[#ffffff] p-1 rounded-full self-start md:self-auto border border-[#e2e8f0]">
                  {['2026', '2025', '2024', 'all'].map(year => {
                    const isSelected = selectedNewsYear === year;
                    const label = year === 'all' ? 'Semua Tahun' : year;

                    return (
                      <button
                        key={year}
                        type="button"
                        onClick={() => {
                          setSelectedNewsYear(year);
                          setNewsLimit(30);
                        }}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-sans transition-all duration-150 cursor-pointer ${
                          isSelected
                            ? 'bg-[#dbeafe] text-[#1e40af] shadow-xs font-bold'
                            : 'text-[#64748b] hover:text-[#0f172a] hover:bg-white/60 font-medium'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Compact stats */}
              <div className="flex flex-wrap items-center gap-2 py-4">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#dbeafe] text-[#1e40af] text-sm font-bold">
                  <Newspaper className="w-4 h-4" aria-hidden="true" />
                  {newsStats.totalCount.toLocaleString('id-ID')} rilis
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#dbeafe] text-[#1d4ed8] text-sm font-bold">
                  <Eye className="w-4 h-4" aria-hidden="true" />
                  {newsStats.totalReaders.toLocaleString('id-ID')} pembaca
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#fef3c7] text-[#92400e] text-sm font-bold">
                  <TrendingUp className="w-4 h-4" aria-hidden="true" />
                  rata-rata {newsStats.avgReaders.toLocaleString('id-ID')} / rilis
                </span>
              </div>

              {/* Search & Sort Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748b] pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Cari rilis berita berdasarkan topik, kata kunci, nama menteri, daerah..."
                    value={newsSearch}
                    onChange={(e) => {
                      setNewsSearch(e.target.value);
                      setNewsLimit(30);
                    }}
                    className="w-full pl-10 pr-9 py-2 bg-[#ffffff] focus:bg-white border border-[#e2e8f0] focus:border-[#64748b] rounded-full text-[#0f172a] text-xs font-sans focus:outline-none transition-all placeholder:text-[#64748b]"
                  />
                  {newsSearch && (
                    <button
                      onClick={() => setNewsSearch('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#64748b] hover:text-[#0f172a]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Custom Sort Popover */}
                <div className="relative shrink-0" ref={newsSortPickerRef}>
                  <div className="flex items-center gap-1.5">
                    <span className="font-sans text-xs text-[#64748b] hidden sm:inline">Urutkan:</span>
                    <button
                      type="button"
                      onClick={() => setIsNewsSortPickerOpen(!isNewsSortPickerOpen)}
                      className="bg-white hover:bg-[#ffffff] border border-[#e2e8f0] rounded-full px-3.5 py-2 text-xs font-sans font-semibold text-[#0f172a] flex items-center justify-between gap-2 shadow-xs transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        {newsSort === 'newest' && <Clock className="w-3.5 h-3.5 text-[#64748b]" />}
                        {newsSort === 'popular' && <Flame className="w-3.5 h-3.5 text-[#ef4444]" />}
                        {newsSort === 'oldest' && <RotateCcw className="w-3.5 h-3.5 text-[#0f172a]" />}
                        <span>
                          {newsSort === 'newest' ? 'Terbaru' : newsSort === 'popular' ? 'Terpopuler' : 'Terlama'}
                        </span>
                      </div>
                      <ChevronDown className={`w-3.5 h-3.5 text-[#64748b] shrink-0 transition-transform duration-200 ${isNewsSortPickerOpen ? 'rotate-180' : ''}`} />
                    </button>
                  </div>

                  {isNewsSortPickerOpen && (
                    <div className="absolute right-0 mt-1.5 w-64 bg-white rounded-2xl border border-[#e2e8f0] p-2 z-30 shadow-xs popover-motion origin-top-right">
                      <div className="px-2.5 py-1.5 font-heading font-bold text-[10px] text-[#64748b] uppercase tracking-wider border-b border-[#e2e8f0] mb-1">
                        Urutan Tampilan Berita
                      </div>
                      <div className="space-y-0.5">
                        {[
                          { id: 'newest', label: 'Terbaru', desc: 'Sesuai tanggal tayang rilis berita', icon: Clock },
                          { id: 'popular', label: 'Terpopuler', desc: 'Jumlah pembaca artikel terbanyak', icon: Flame },
                          { id: 'oldest', label: 'Terlama', desc: 'Mulai dari awal tahun rilis', icon: RotateCcw }
                        ].map(opt => {
                          const isSelected = newsSort === opt.id;
                          const IconComp = opt.icon;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setNewsSort(opt.id);
                                setIsNewsSortPickerOpen(false);
                              }}
                              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-2xl text-xs transition-colors text-left cursor-pointer border ${
                                isSelected
                                  ? 'bg-[#f1f5f9] text-[#64748b] border-[#64748b] font-bold'
                                  : 'hover:bg-[#ffffff] text-[#0f172a] border-transparent font-medium'
                              }`}
                            >
                              <div className="flex items-start gap-2">
                                <IconComp className="w-4 h-4 mt-0.5 shrink-0" />
                                <div>
                                  <div className="font-heading font-bold text-xs">{opt.label}</div>
                                  <div className={`text-[10px] font-sans ${isSelected ? 'text-[#64748b]/80' : 'text-[#64748b]'}`}>{opt.desc}</div>
                                </div>
                              </div>
                              {isSelected && <Check className="w-3.5 h-3.5 text-[#64748b] shrink-0 ml-2" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Popular Topic Chips */}
              <div className="flex items-center gap-2 flex-wrap mt-4 text-xs">
                <span className="text-[#64748b] font-bold text-xs">Topik populer:</span>
                {['Rusun', 'BSPS', 'Maruarar', 'Fahri Hamzah', 'KPP', 'Wisma Atlet', 'BPS', 'Bencana', 'Jakarta'].map((chip, i) => {
                  const c = [['#1e40af','#dbeafe'],['#334155','#f1f5f9'],['#92400e','#fef3c7']][i % 3];
                  const active = newsSearch === chip;
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => { setNewsSearch(active ? '' : chip); setNewsLimit(30); }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-transform cursor-pointer hover:-translate-y-0.5 ${active ? 'ring-2 ring-offset-1' : ''}`}
                      style={{ color: c[0], background: c[1], '--tw-ring-color': c[0] }}
                    >
                      {chip}
                    </button>
                  );
                })}
                {newsSearch && (
                  <button
                    onClick={() => setNewsSearch('')}
                    className="font-sans text-xs text-[#64748b] hover:underline font-bold ml-1 cursor-pointer"
                  >
                    Hapus Filter
                  </button>
                )}
              </div>

            </div>

            {/* News Feed — Majalah layout */}
            {displayedNews.length === 0 ? (
              <div className="invo-card p-10 text-center space-y-2">
                <BookOpen className="w-8 h-8 text-[#94a3b8] mx-auto" aria-hidden="true" />
                <h4 className="font-bold text-base text-[#0f172a]">Tidak ada rilis yang cocok</h4>
                <p className="text-sm text-[#64748b] max-w-sm mx-auto">Coba kata kunci lain atau pilih tahun yang berbeda.</p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => { setNewsSearch(''); setSelectedNewsYear('2026'); }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#dbeafe] text-[#1e40af] text-sm font-bold cursor-pointer"
                  >
                    Reset filter
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {showNewsHero && (
                  <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
                    {/* Sorotan: paling dibaca */}
                    {newsHero.top && (
                      <button
                        type="button"
                        onClick={() => setSelectedNewsDetail(newsHero.top)}
                        className="lg:col-span-3 relative overflow-hidden text-left rounded-[24px] p-6 sm:p-8 flex flex-col justify-between gap-5 cursor-pointer group transition-transform hover:-translate-y-0.5"
                        style={{ backgroundImage: 'linear-gradient(135deg, #1e3a8a, #2563eb)' }}
                      >
                        <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-white/10" aria-hidden="true" />
                        <div className="absolute right-20 -bottom-16 w-36 h-36 rounded-full bg-white/10" aria-hidden="true" />
                        <div className="relative space-y-3">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold bg-white/15 text-white px-3 py-1 rounded-full">
                            <Sparkles className="w-3.5 h-3.5 text-[#fcd34d]" aria-hidden="true" />
                            {newsSort === 'popular' ? 'Paling dibaca' : newsSort === 'oldest' ? 'Rilis pertama' : 'Rilis terbaru'}
                          </span>
                          <h3 className="text-xl sm:text-2xl lg:text-[28px] font-black text-white leading-tight group-hover:underline decoration-2 underline-offset-4">
                            {newsHero.top.judul}
                          </h3>
                          {newsHero.top.ringkasan && (
                            <p className="text-sm sm:text-[15px] text-[#dbeafe] leading-relaxed line-clamp-3">
                              {newsHero.top.ringkasan}
                            </p>
                          )}
                        </div>
                        <div className="relative flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#dbeafe] font-semibold">
                          <span className="inline-flex items-center gap-1.5 text-white font-black text-lg">
                            <Eye className="w-4 h-4" aria-hidden="true" />
                            {(newsHero.top.pembaca || 0).toLocaleString('id-ID')}
                            <span className="text-sm font-semibold">pembaca</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5"><Calendar className="w-4 h-4" aria-hidden="true" />{newsHero.top.tanggal_formatted}</span>
                          {newsHero.top.lokasi && <span className="inline-flex items-center gap-1.5 capitalize"><MapPin className="w-4 h-4" aria-hidden="true" />{newsHero.top.lokasi.toLowerCase()}</span>}
                        </div>
                      </button>
                    )}

                    {/* Terbaru */}
                    <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
                      {newsHero.latest.map((item, i) => {
                        const tone = i === 0
                          ? { bg: 'linear-gradient(135deg, #0f172a, #1e293b)', ink: '#ffffff', sub: '#cbd5e1', chip: '#1e40af' }
                          : { bg: 'linear-gradient(135deg, #fef3c7, #fde68a)', ink: '#78350f', sub: '#92400e', chip: '#b45309' };
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setSelectedNewsDetail(item)}
                            className="text-left rounded-[24px] p-5 flex flex-col justify-between gap-3 cursor-pointer group transition-transform hover:-translate-y-0.5"
                            style={{ backgroundImage: tone.bg }}
                          >
                            <div className="space-y-2">
                              <span className="inline-flex items-center gap-1 text-xs font-extrabold bg-white/70 px-2.5 py-0.5 rounded-full" style={{ color: tone.chip }}>
                                <Clock className="w-3 h-3" aria-hidden="true" /> {item.tanggal_formatted}
                              </span>
                              <h4 className="text-base sm:text-lg font-extrabold leading-snug line-clamp-3 group-hover:underline underline-offset-4" style={{ color: tone.ink }}>
                                {item.judul}
                              </h4>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold" style={{ color: tone.sub }}>
                              {item.lokasi && <span className="capitalize">{item.lokasi.toLowerCase()}</span>}
                              <span className="inline-flex items-center gap-1"><Eye className="w-3.5 h-3.5" aria-hidden="true" />{(item.pembaca || 0).toLocaleString('id-ID')}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Grid semua rilis */}
                <div>
                  <div className="flex items-center justify-between mb-3 px-1">
                    <h3 className="font-extrabold text-base text-[#0f172a]">
                      {newsSearch.trim() ? `Hasil pencarian "${newsSearch.trim()}"` : 'Semua rilis'}
                    </h3>
                    <span className="text-xs text-[#64748b]">{filteredNews.length.toLocaleString('id-ID')} rilis</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {newsGridItems.map((item, i) => {
                      const tones = [['#dbeafe', '#1e40af'], ['#f1f5f9', '#334155'], ['#fef3c7', '#92400e']];
                      const [soft, ink] = tones[i % tones.length];
                      const pct = newsMaxReaders ? Math.max(4, Math.round(((item.pembaca || 0) / newsMaxReaders) * 100)) : 0;
                      return (
                        <div
                          key={item.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedNewsDetail(item)}
                          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedNewsDetail(item); } }}
                          aria-label={`Detail rilis berita: ${item.judul}`}
                          className="invo-card invo-card-hover p-5 flex flex-col gap-3 cursor-pointer group motion-card-enter"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full" style={{ background: soft, color: ink }}>
                              {item.tanggal_formatted}
                            </span>
                            {(item.pembaca || 0) >= 1000 && (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#b45309] bg-[#fef3c7] px-2 py-0.5 rounded-full">
                                <Flame className="w-3 h-3" aria-hidden="true" /> Populer
                              </span>
                            )}
                          </div>
                          <h4 className="text-[15px] font-extrabold text-[#0f172a] leading-snug line-clamp-3 group-hover:underline underline-offset-4">
                            {item.judul}
                          </h4>
                          {item.ringkasan && (
                            <p className="text-[13px] text-[#64748b] leading-relaxed line-clamp-2">{item.ringkasan}</p>
                          )}
                          <div className="mt-auto pt-2 flex items-center gap-3">
                            <div className="flex-1">
                              <div className="flex items-center justify-between text-xs mb-1">
                                <span className="inline-flex items-center gap-1 font-bold" style={{ color: ink }}>
                                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                  {(item.pembaca || 0).toLocaleString('id-ID')} pembaca
                                </span>
                                {item.lokasi && <span className="text-[#94a3b8] capitalize truncate max-w-[45%]">{item.lokasi.toLowerCase()}</span>}
                              </div>
                              <div className="h-1.5 rounded-full overflow-hidden" style={{ background: soft }}>
                                <div className="h-full rounded-full" style={{ width: `${pct}%`, background: ink, opacity: 0.45 }} />
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); copyNewsWA(item); }}
                              className={`w-9 h-9 shrink-0 inline-flex items-center justify-center rounded-full transition-colors cursor-pointer ${
                                newsCopyStatus[item.id] ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#f1f5f9] text-[#64748b] hover:bg-[#dbeafe] hover:text-[#1e40af]'
                              }`}
                              aria-label={`Salin rilis "${item.judul}" untuk WhatsApp`}
                              title="Salin untuk WhatsApp"
                            >
                              {newsCopyStatus[item.id] ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {displayedNews.length < filteredNews.length && (
                  <div className="text-center pt-1 pb-4">
                    <button
                      type="button"
                      onClick={() => setNewsLimit(prev => prev + 30)}
                      className="px-6 py-3 rounded-full bg-[#dbeafe] hover:bg-[#dcfce7] text-[#166534] font-bold text-sm transition-colors cursor-pointer"
                    >
                      Tampilkan lebih banyak ({(filteredNews.length - displayedNews.length).toLocaleString('id-ID')} lagi)
                    </button>
                  </div>
                )}
              </div>
            )}

          </div>
        )}

      </main>

      {/* ======================================================== */}
      {/* DETAIL SLIDE-OVER DRAWER (RIGHT PANEL 480PX)             */}
      {/* ======================================================== */}
      {selectedDetailItem && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <div 
            onClick={() => setSelectedDetailItem(null)}
            className="fixed inset-0 bg-[#0f172a]/30 backdrop-blur-xs drawer-backdrop"
          />

          {/* Drawer Container */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Detail Kegiatan Nomor ${cleanNomor(selectedDetailItem.nomor)}: ${selectedDetailItem.kegiatan}`}
            className="relative w-full max-w-[480px] bg-white h-full shadow-xs border-l border-[#e2e8f0] flex flex-col z-10 drawer-slide-in overflow-hidden rounded-l-2xl"
          >
            
            {/* Header with Back button */}
            <div className="p-4 border-b border-[#e2e8f0] flex items-center justify-between bg-[#ffffff]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDetailItem(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-sans font-semibold text-[#64748b] bg-white hover:bg-[#f1f5f9] border border-[#cbd5e1] transition-colors cursor-pointer select-none"
                  title="Kembali"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali</span>
                </button>
                <span className="px-2.5 py-0.5 rounded-full bg-[#f1f5f9] text-[#64748b] text-xs font-heading font-black">
                  #{cleanNomor(selectedDetailItem.nomor)}
                </span>
                <h3 className="text-sm font-heading font-bold text-[#0f172a] truncate">
                  Detail Kegiatan
                </h3>
              </div>
              <button
                type="button"
                aria-label="Tutup panel detail kegiatan"
                onClick={() => setSelectedDetailItem(null)}
                className="p-1.5 text-[#64748b] hover:text-[#0f172a] hover:bg-white rounded-full transition-colors cursor-pointer"
                title="Tutup (Esc)"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              
              {/* Tanggal & Lokasi */}
              <div className="grid grid-cols-2 gap-3 p-4 bg-[#ffffff] rounded-2xl border border-[#e2e8f0]">
                <div>
                  <span className="text-[11px] font-sans font-bold text-[#64748b] uppercase tracking-wider block mb-0.5">
                    Tanggal Kegiatan
                  </span>
                  <span className="font-sans font-bold text-xs text-[#0f172a]">
                    {selectedDetailItem.tanggal_formatted || selectedDetailItem.tanggal}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] font-sans font-bold text-[#64748b] uppercase tracking-wider block mb-0.5">
                    Wilayah / Provinsi
                  </span>
                  <span className="font-sans font-bold text-xs text-[#0f172a]">
                    {selectedDetailItem.provinsi || '-'}
                  </span>
                </div>
              </div>

              {/* Nama Kegiatan */}
              <div>
                <span className="text-[11px] font-sans font-bold text-[#64748b] uppercase tracking-wider block mb-1">
                  Nama Agenda / Kegiatan
                </span>
                <h4 className="text-sm sm:text-base font-heading font-bold text-[#0f172a] leading-snug">
                  {selectedDetailItem.kegiatan}
                </h4>
                {selectedDetailItem.lokasi && (
                  <p className="font-sans text-xs text-[#64748b] mt-1.5 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
                    <span>{selectedDetailItem.lokasi}</span>
                  </p>
                )}
              </div>

              {/* Status Rilis Berita */}
              <div className="p-4 rounded-2xl border border-[#e2e8f0] bg-white space-y-2 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-heading font-bold text-xs text-[#0f172a]">
                    <Newspaper className="w-4 h-4 text-[#64748b]" />
                    <span>Publikasi Berita</span>
                  </div>
                  {selectedDetailItem.ada_berita && selectedDetailItem.link_berita ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-sans font-bold bg-[#eff6ff] text-[#216950] border border-[#bfdbfe]">
                      <CheckCircle2 className="w-3 h-3 text-[#216950]" />
                      <span>Tercantum</span>
                    </span>
                  ) : selectedDetailItem.ada_berita ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-sans font-semibold bg-[#fef7ef] text-[#a65a12] border border-[#fcdbb8]">
                      <AlertCircle className="w-3 h-3 text-[#a65a12]" />
                      <span>Perlu Cek</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-sans text-[#64748b] bg-transparent">
                      <Minus className="w-3 h-3 text-[#64748b]" />
                      <span>Belum Ada</span>
                    </span>
                  )}
                </div>

                {selectedDetailItem.judul_berita && (
                  <p className="font-sans font-semibold text-xs text-[#0f172a] leading-relaxed bg-[#ffffff] p-3 rounded-2xl border border-[#e2e8f0]">
                    {selectedDetailItem.judul_berita}
                  </p>
                )}

                {selectedDetailItem.link_berita && (
                  <a
                    href={selectedDetailItem.link_berita}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-sans text-xs font-bold text-[#64748b] hover:underline"
                  >
                    <span>Buka Rilis Resmi di pkp.go.id</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              {/* Status Publikasi Video */}
              <div className="p-4 rounded-2xl border border-[#e2e8f0] bg-white space-y-2 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-heading font-bold text-xs text-[#0f172a]">
                    <Video className="w-4 h-4 text-[#64748b]" />
                    <span>Publikasi Video Liputan</span>
                  </div>
                  {selectedDetailItem.ada_video && (selectedDetailItem.link_video || (selectedDetailItem.link_videos && selectedDetailItem.link_videos.length > 0)) ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-sans font-bold bg-[#f1f5f9] text-[#64748b] border border-[#cbd5e1]">
                      <CheckCircle2 className="w-3 h-3 text-[#64748b]" />
                      <span>
                        {selectedDetailItem.link_videos && selectedDetailItem.link_videos.length > 1
                          ? `${selectedDetailItem.link_videos.length} Video`
                          : 'Tercantum'}
                      </span>
                    </span>
                  ) : selectedDetailItem.ada_video ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-sans font-semibold bg-[#fef7ef] text-[#a65a12] border border-[#fcdbb8]">
                      <AlertCircle className="w-3 h-3 text-[#a65a12]" />
                      <span>Perlu Cek</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-sans text-[#64748b] bg-transparent">
                      <Minus className="w-3 h-3 text-[#64748b]" />
                      <span>Belum Ada</span>
                    </span>
                  )}
                </div>

                {selectedDetailItem.link_videos && selectedDetailItem.link_videos.length > 1 ? (
                  <div className="space-y-1.5 pt-1">
                    {selectedDetailItem.link_videos.map((vUrl, idx) => (
                      <a
                        key={idx}
                        href={vUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between p-2.5 rounded-2xl bg-[#ffffff] hover:bg-[#f1f5f9] border border-[#e2e8f0] hover:border-[#cbd5e1] text-[#64748b] font-sans font-semibold text-xs transition-colors"
                      >
                        <span className="flex items-center gap-2 truncate">
                          <Video className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
                          <span>Tautan Video {idx + 1}</span>
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-70" />
                      </a>
                    ))}
                  </div>
                ) : (selectedDetailItem.link_video || (selectedDetailItem.link_videos && selectedDetailItem.link_videos.length > 0)) ? (
                  <a
                    href={selectedDetailItem.link_video || selectedDetailItem.link_videos[0]}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-sans text-xs font-bold text-[#64748b] hover:underline"
                  >
                    <span>Buka Tautan Video</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : null}
              </div>

              {/* Daftar Petugas */}
              <div>
                <span className="text-[11px] font-sans font-bold text-[#64748b] uppercase tracking-wider block mb-2">
                  Petugas Liputan yang Bertugas
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedDetailItem.petugas.length > 0 ? (
                    selectedDetailItem.petugas.map((officer, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-1 rounded-full bg-[#ffffff] border border-[#e2e8f0] text-[#0f172a] font-sans text-xs font-medium"
                      >
                        {officer}
                      </span>
                    ))
                  ) : (
                    <span className="font-sans text-[#64748b] italic text-xs">Petugas belum tercatat</span>
                  )}
                </div>
              </div>

            </div>

            {/* Footer with Salin Format WA & Back Button */}
            <div className="p-4 border-t border-[#e2e8f0] bg-[#ffffff] flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedDetailItem(null)}
                className="px-4 py-2.5 rounded-full text-xs font-sans font-semibold text-[#0f172a] bg-white hover:bg-[#f1f5f9] border border-[#e2e8f0] transition-colors inline-flex items-center gap-1.5 shrink-0 cursor-pointer select-none"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali</span>
              </button>
              <button
                type="button"
                onClick={() => copyReport(selectedDetailItem)}
                className={`flex-1 h-10 rounded-full font-sans text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs ${
                  copyStatus[selectedDetailItem.id]
                    ? 'bg-[#dcfce7] text-[#166534] shadow'
                    : 'bg-[#2563eb] hover:bg-[#1d4ed8] text-white hover:shadow'
                }`}
              >
                {copyStatus[selectedDetailItem.id] ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Format Laporan WA Tersalin!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Salin Format Laporan WA</span>
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* DETAIL NEWS SLIDE-OVER DRAWER (RIGHT PANEL 560PX)        */}
      {/* ======================================================== */}
      {selectedNewsDetail && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <div 
            onClick={() => setSelectedNewsDetail(null)}
            className="fixed inset-0 bg-[#0f172a]/30 backdrop-blur-xs drawer-backdrop"
          />

          {/* Drawer Container */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Detail Rilis Berita: ${selectedNewsDetail.judul}`}
            className="relative w-full max-w-[560px] bg-white h-full shadow-xs border-l border-[#e2e8f0] flex flex-col z-10 drawer-slide-in overflow-hidden rounded-l-2xl"
          >
            
            {/* Header with Back button */}
            <div className="p-4 border-b border-[#e2e8f0] flex items-center justify-between bg-[#ffffff]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedNewsDetail(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-sans font-semibold text-[#64748b] bg-white hover:bg-[#f1f5f9] border border-[#cbd5e1] transition-colors cursor-pointer select-none"
                  title="Kembali"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali</span>
                </button>
                <span className="px-2.5 py-0.5 rounded-full bg-[#f1f5f9] text-[#64748b] text-xs font-heading font-black">
                  {selectedNewsDetail.tahun}
                </span>
                <h3 className="text-sm font-heading font-bold text-[#0f172a] truncate">
                  Rilis Berita Resmi
                </h3>
              </div>
              <button
                type="button"
                aria-label="Tutup panel detail berita"
                onClick={() => setSelectedNewsDetail(null)}
                className="p-1.5 text-[#64748b] hover:text-[#0f172a] hover:bg-white rounded-full transition-colors cursor-pointer"
                title="Tutup (Esc)"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              
              {/* Meta Stats Pill */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 font-sans text-xs text-[#0f172a] bg-[#ffffff] border border-[#e2e8f0] px-3 py-1 rounded-full">
                  <Calendar className="w-3.5 h-3.5 text-[#64748b]" />
                  {selectedNewsDetail.tanggal_formatted}
                </span>
                {selectedNewsDetail.lokasi && (
                  <span className="inline-flex items-center gap-1 font-sans text-xs text-[#0f172a] bg-[#ffffff] border border-[#e2e8f0] px-3 py-1 rounded-full">
                    <MapPin className="w-3.5 h-3.5 text-[#64748b]" />
                    {selectedNewsDetail.lokasi}
                  </span>
                )}
                {selectedNewsDetail.pembaca > 0 && (
                  <span className="inline-flex items-center gap-1 font-sans text-xs font-semibold text-[#0f172a] bg-[#f1f5f9] border border-[#e2e8f0] px-3 py-1 rounded-full">
                    <Eye className="w-3.5 h-3.5 text-[#0f172a]" />
                    {selectedNewsDetail.pembaca.toLocaleString('id-ID')} Pembaca
                  </span>
                )}
              </div>

              {/* Title */}
              <h2 className="text-xl sm:text-2xl font-black text-[#0f172a] leading-tight">
                {selectedNewsDetail.judul}
              </h2>

              {/* Ringkasan / Lead paragraph */}
              {selectedNewsDetail.ringkasan && (
                <div className="p-4 sm:p-5 rounded-2xl bg-[#eff6ff] text-[#1e3a8a] text-[15px] leading-[1.75]">
                  <span className="text-xs font-extrabold text-[#2563eb] block mb-1.5">
                    Ringkasan
                  </span>
                  {selectedNewsDetail.ringkasan}
                </div>
              )}

              {/* Full Body Article */}
              <div className="pt-2 text-[#0f172a]">
                <span className="text-xs font-bold text-[#64748b] block mb-3">
                  Isi rilis lengkap
                </span>
                {toParagraphs(selectedNewsDetail.isi_lengkap || selectedNewsDetail.ringkasan || 'Isi rilis dapat dibaca langsung pada tautan resmi.')
                  .map((para, idx) => (
                    <p key={idx} className="text-[15px] leading-[1.8] mb-5 last:mb-0">
                      {para.trim()}
                    </p>
                  ))}
              </div>

              {/* External Link */}
              {selectedNewsDetail.link && (
                <div className="pt-2">
                  <a
                    href={selectedNewsDetail.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#64748b] font-sans font-bold hover:underline text-xs"
                  >
                    <span>Buka Rilis Resmi di pkp.go.id</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}

            </div>

            {/* Bottom Actions with Back Button */}
            <div className="p-4 border-t border-[#e2e8f0] bg-[#ffffff] flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedNewsDetail(null)}
                className="px-4 py-2.5 rounded-full text-xs font-sans font-semibold text-[#0f172a] bg-white hover:bg-[#f1f5f9] border border-[#e2e8f0] transition-colors inline-flex items-center gap-1.5 shrink-0 cursor-pointer select-none"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali</span>
              </button>

              <button
                type="button"
                onClick={() => copyNewsWA(selectedNewsDetail)}
                className={`flex-1 h-10 rounded-full font-sans text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs ${
                  newsCopyStatus[selectedNewsDetail.id]
                    ? 'bg-[#dcfce7] text-[#166534] shadow'
                    : 'bg-[#2563eb] hover:bg-[#1d4ed8] text-white hover:shadow'
                }`}
              >
                {newsCopyStatus[selectedNewsDetail.id] ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Format Rilis Tersalin!</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" />
                    <span>Salin Format Share WA</span>
                  </>
                )}
              </button>

              {selectedNewsDetail.link && (
                <a
                  href={selectedNewsDetail.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 h-10 rounded-full font-sans text-xs font-semibold bg-white hover:bg-[#f1f5f9] text-[#0f172a] border border-[#e2e8f0] flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                >
                  <span>Portal</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

          </div>
        </div>
      )}

      {/* FOOTER - Uniform branding */}
      <footer className="py-6 mt-auto text-center font-sans text-xs text-[#64748b] border-t border-[#e2e8f0] bg-white">
        <p>© 2026 Tim Peliputan & Publikasi - Biro Komunikasi Publik Kementerian PKP</p>
      </footer>

      {/* Mobile bottom tab bar — floating Liquid Glass */}
      <nav
        aria-label="Navigasi utama"
        className="lg:hidden fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(10px+env(safe-area-inset-bottom))] pointer-events-none"
      >
        <div className="flex justify-center pointer-events-auto">
          <MobileTabBar current={currentMenu} onNavigate={onNavigate} />
        </div>
      </nav>

    </div>
  );
}
