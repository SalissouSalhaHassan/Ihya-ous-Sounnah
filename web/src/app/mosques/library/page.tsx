"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  BookOpen,
  Library,
  Search,
  Barcode,
  CheckCircle2,
  Bookmark,
  Plus,
  BookMarked,
  Filter,
  Users,
  X,
  Printer,
  RotateCcw,
  FileText,
  Trash2,
  Pencil,
  Upload,
  Download,
  Eye,
  ExternalLink,
  Star,
  LayoutGrid,
  List as ListIcon,
  Image as ImageIcon,
  Copy,
  Check,
  Sparkles,
  Wrench,
  Calendar,
  Phone,
} from "lucide-react";
import { useLocale } from "@/lib/locale-context";
import type { Locale } from "@/lib/i18n";
import {
  compressCoverImage,
  deleteLocalDocumentBlob,
  formatFileSize,
  getLocalDocumentBlob,
  saveLocalDocumentBlob,
} from "@/lib/library-file-store";

interface DigitalBook {
  id: string;
  title: string;
  author: string;
  category: string;
  deweyCode: string;
  language: string;
  publisher: string;
  publishYear: string;
  pages: number;
  volumes: number;
  shelf: string;
  barcode: string;
  totalCopies: number;
  availableCopies: number;
  description: string;
  coverImage: string;
  documentUrl: string;
  documentFileName: string;
  documentType: string;
  documentSizeLabel: string;
  localFileKey: string;
  tags: string[];
  viewsCount: number;
  downloadsCount: number;
  isSeeded?: boolean;
}

interface QuranItem {
  id: string;
  type: string;
  riwayah: string;
  totalCount: number;
  goodCondition: number;
  needsRestoration: number;
  location: string;
}

interface Loan {
  id: string;
  bookId: string;
  bookTitle: string;
  borrower: string;
  phone: string;
  nationalId?: string;
  loanDate: string;
  dueDate: string;
  status: "ACTIVE" | "RETURNED";
  notes?: string;
}

const CATEGORIES = [
  "التفسير وعلوم القرآن",
  "الحديث الشريف وعلومه",
  "الفقه وأصوله",
  "الفقه المالكي",
  "العقيدة والتوحيد",
  "السيرة والتاريخ الإسلامي",
  "اللغة العربية والأدب",
  "الدعوة والتربية",
];

const INITIAL_BOOKS: DigitalBook[] = [
  {
    id: "seed-bk-1",
    title: "صحيح الإمام البخاري (الجامع المسند الصحيح المختصر)",
    author: "الإمام محمد بن إسماعيل البخاري",
    category: "الحديث الشريف وعلومه",
    deweyCode: "213.1",
    language: "AR",
    publisher: "دار ابن كثير — دمشق",
    publishYear: "1423هـ",
    pages: 1940,
    volumes: 4,
    shelf: "الخزانة أ - الرف 2",
    barcode: "978-9953-520-01-2",
    totalCopies: 4,
    availableCopies: 3,
    description:
      "أصح كتاب بعد كتاب الله تعالى، طبعة محققة ومفهرسة بالأطراف لطلبة العلم والباحثين.",
    coverImage: "",
    documentUrl: "",
    documentFileName: "",
    documentType: "",
    documentSizeLabel: "",
    localFileKey: "",
    tags: ["الحديث", "السنة", "البخاري"],
    viewsCount: 124,
    downloadsCount: 48,
    isSeeded: true,
  },
  {
    id: "seed-bk-2",
    title: "بداية المجتهد ونهاية المقتصد في الفقه المقارن",
    author: "أبو الوليد محمد بن رشد القرطبي",
    category: "الفقه وأصوله",
    deweyCode: "217.2",
    language: "AR",
    publisher: "دار الحديث — القاهرة",
    publishYear: "1425هـ",
    pages: 1120,
    volumes: 2,
    shelf: "الخزانة ب - الرف 1",
    barcode: "978-9953-520-45-8",
    totalCopies: 3,
    availableCopies: 2,
    description: "مرجع جامع لأسباب اختلاف الفقهاء وأدلتهم الشرعية المقارنة.",
    coverImage: "",
    documentUrl: "",
    documentFileName: "",
    documentType: "",
    documentSizeLabel: "",
    localFileKey: "",
    tags: ["الفقه المقارن", "ابن رشد", "أصول"],
    viewsCount: 89,
    downloadsCount: 31,
    isSeeded: true,
  },
  {
    id: "seed-bk-3",
    title: "تفسير القرآن العظيم (تفسير ابن كثير)",
    author: "الحافظ عماد الدين إسماعيل بن كثير",
    category: "التفسير وعلوم القرآن",
    deweyCode: "212.4",
    language: "AR",
    publisher: "دار طيبة للنشر والتوزيع",
    publishYear: "1420هـ",
    pages: 3400,
    volumes: 8,
    shelf: "الخزانة ج - الرف 3",
    barcode: "978-9953-520-88-1",
    totalCopies: 5,
    availableCopies: 4,
    description: "أشهر تفاسير أهل السنة بالمأثور مع تخريج الأحاديث والآثار.",
    coverImage: "",
    documentUrl: "",
    documentFileName: "",
    documentType: "",
    documentSizeLabel: "",
    localFileKey: "",
    tags: ["التفسير", "ابن كثير", "القرآن"],
    viewsCount: 165,
    downloadsCount: 72,
    isSeeded: true,
  },
  {
    id: "seed-bk-4",
    title: "موطأ الإمام مالك برواية يحيى بن يحيى الليثي",
    author: "الإمام مالك بن أنس الأصبحي",
    category: "الفقه المالكي",
    deweyCode: "213.4",
    language: "AR",
    publisher: "مؤسسة الرسالة",
    publishYear: "1434هـ",
    pages: 920,
    volumes: 2,
    shelf: "الخزانة أ - الرف 4",
    barcode: "978-9953-520-99-9",
    totalCopies: 6,
    availableCopies: 5,
    description: "العمدة في المذهب المالكي والحديث النبوي الشريف لعلماء وطلبة غرب أفريقيا.",
    coverImage: "",
    documentUrl: "",
    documentFileName: "",
    documentType: "",
    documentSizeLabel: "",
    localFileKey: "",
    tags: ["الموطأ", "المالكي", "الحديث"],
    viewsCount: 142,
    downloadsCount: 64,
    isSeeded: true,
  },
];

const INITIAL_QURAN: QuranItem[] = [
  {
    id: "QR-01",
    type: "مصحف جوامعي كبير (حجم التراويح والمنابر)",
    riwayah: "رواية ورش عن نافع",
    totalCount: 45,
    goodCondition: 42,
    needsRestoration: 3,
    location: "مقصورة الإمام وكراسي المحراب",
  },
  {
    id: "QR-02",
    type: "مصحف ربع / حجم عادي (للمصلين ورواد المسجد)",
    riwayah: "رواية حفص ورواية ورش",
    totalCount: 420,
    goodCondition: 395,
    needsRestoration: 25,
    location: "أرفف وأعمدة صحن المسجد",
  },
  {
    id: "QR-03",
    type: "أجزاء مفردة ومصاحف تعليمية (لحلقات القرآن)",
    riwayah: "رواية ورش وقالون",
    totalCount: 180,
    goodCondition: 160,
    needsRestoration: 20,
    location: "خزائن فصول المدارس القرآنية",
  },
];

const INITIAL_LOANS: Loan[] = [
  {
    id: "seed-loan-1",
    bookId: "seed-bk-2",
    borrower: "طالب العلم: عبد القادر موسى تانكو",
    phone: "+227 91 44 55 66",
    nationalId: "NID-227-9081",
    bookTitle: "بداية المجتهد ونهاية المقتصد في الفقه المقارن",
    loanDate: "05 شوال 1447",
    dueDate: "19 شوال 1447",
    status: "ACTIVE",
    notes: "الجزء الأول - أمانة طالب علم بالمعهد",
  },
];

const UI_DICT: Record<
  Locale,
  {
    title: string;
    badge: string;
    subtitle: string;
    addBookBtn: string;
    exportJson: string;
    tabBooks: string;
    tabQuran: string;
    tabLoans: string;
    kpiBooks: string;
    kpiDigital: string;
    kpiMushafs: string;
    kpiActiveLoans: string;
    kpiInteractions: string;
    searchPlaceholder: string;
    filterAll: string;
    filterDigital: string;
    filterAvailable: string;
    filterFavorites: string;
    sortNewest: string;
    sortPopular: string;
    sortAlpha: string;
    readNow: string;
    downloadDoc: string;
    bookCard: string;
    quickLoan: string;
    editBtn: string;
    deleteBtn: string;
    availableText: string;
    ofCopies: string;
    noDigitalFile: string;
    modalAddTitle: string;
    modalEditTitle: string;
    coverLabel: string;
    uploadCover: string;
    docLabel: string;
    uploadDoc: string;
    docUrlPlaceholder: string;
    saveBook: string;
    cancel: string;
    readerTitle: string;
    openNewTab: string;
    copyCitation: string;
    copied: string;
    printCard: string;
    returnBook: string;
    returnedBadge: string;
    activeBadge: string;
    restoreBtn: string;
    goodCond: string;
    needsRest: string;
  }
> = {
  ar: {
    title: "المكتبة الرقمية العالمية ومخزون المصاحف",
    badge: "نظام OPAC رقمي متقدم",
    subtitle: "فهرسة عالمية للكتب والوثائق (PDF / DOCX)، أغلفة تفاعلية، قارئ رقمي مدمج، وجرد المصاحف والإعارات",
    addBookBtn: "فهرسة كتاب / وثيقة",
    exportJson: "تصدير الفهرس",
    tabBooks: "فهرس الكتب والوثائق",
    tabQuran: "مخزون المصاحف",
    tabLoans: "سجل الإعارات",
    kpiBooks: "إجمالي العناوين",
    kpiDigital: "ملفات رقمية (PDF/Doc)",
    kpiMushafs: "المصاحف الموقوفة",
    kpiActiveLoans: "إعارات نشطة",
    kpiInteractions: "القراءات والتحميلات",
    searchPlaceholder: "ابحث بالعنوان، المؤلف، ISBN، التصنيف العشري، أو الكلمات المفتاحية...",
    filterAll: "الكل",
    filterDigital: "رقمية (PDF / Doc)",
    filterAvailable: "متاحة للإعارة",
    filterFavorites: "المفضلة ★",
    sortNewest: "الأحدث",
    sortPopular: "الأكثر قراءة",
    sortAlpha: "أبجدي",
    readNow: "قراءة",
    downloadDoc: "تحميل",
    bookCard: "البطاقة",
    quickLoan: "إعارة",
    editBtn: "تعديل",
    deleteBtn: "حذف",
    availableText: "متاح",
    ofCopies: "من",
    noDigitalFile: "نسخة ورقية فقط",
    modalAddTitle: "فهرسة كتاب أو وثيقة رقمية جديدة",
    modalEditTitle: "تعديل بطاقة الكتاب والملف الرقمي",
    coverLabel: "صورة غلاف الكتاب",
    uploadCover: "رفع صورة الغلاف",
    docLabel: "ملف الكتاب الرقمي (PDF / Word / EPUB / TXT)",
    uploadDoc: "رفع ملف PDF أو مستند",
    docUrlPlaceholder: "أو الصق رابط ملف PDF / وثيقة خارجي (https://...)",
    saveBook: "حفظ واعتماد في المكتبة",
    cancel: "إلغاء",
    readerTitle: "القارئ الرقمي المدمج",
    openNewTab: "فتح بنافذة مستقلة",
    copyCitation: "نسخ التوثيق العلمي",
    copied: "تم النسخ",
    printCard: "طباعة بطاقة الكتاب",
    returnBook: "تأكيد الإرجاع",
    returnedBadge: "تم الإرجاع",
    activeBadge: "قيد الإعارة",
    restoreBtn: "طلب ترميم / صيانة",
    goodCond: "بحالة ممتازة",
    needsRest: "يحتاج ترميم",
  },
  fr: {
    title: "Bibliothèque Numérique Internationale & Corans",
    badge: "Système OPAC Numérique",
    subtitle: "Catalogage international (PDF / Documents), couvertures, lecteur intégré, inventaire des Mushafs et prêts",
    addBookBtn: "Ajouter livre / PDF",
    exportJson: "Exporter OPAC",
    tabBooks: "Catalogue & Documents",
    tabQuran: "Inventaire Corans",
    tabLoans: "Registre des Prêts",
    kpiBooks: "Titres catalogués",
    kpiDigital: "Fichiers PDF / Docs",
    kpiMushafs: "Mushafs inventoriés",
    kpiActiveLoans: "Prêts en cours",
    kpiInteractions: "Lectures & Téléch.",
    searchPlaceholder: "Rechercher par titre, auteur, ISBN, cote Dewey ou mot-clé...",
    filterAll: "Tous",
    filterDigital: "Numériques (PDF/Doc)",
    filterAvailable: "Disponibles",
    filterFavorites: "Favoris ★",
    sortNewest: "Plus récents",
    sortPopular: "Plus lus",
    sortAlpha: "A → Z",
    readNow: "Lire",
    downloadDoc: "Télécharger",
    bookCard: "Fiche",
    quickLoan: "Prêter",
    editBtn: "Modifier",
    deleteBtn: "Supprimer",
    availableText: "Disponible",
    ofCopies: "sur",
    noDigitalFile: "Exemplaire papier",
    modalAddTitle: "Cataloguer un nouveau livre ou document",
    modalEditTitle: "Modifier la fiche bibliographique",
    coverLabel: "Image de couverture",
    uploadCover: "Importer couverture",
    docLabel: "Fichier numérique (PDF / DOCX / EPUB / TXT)",
    uploadDoc: "Importer PDF ou Document",
    docUrlPlaceholder: "Ou collez un lien externe PDF / Document (https://...)",
    saveBook: "Enregistrer dans le catalogue",
    cancel: "Annuler",
    readerTitle: "Lecteur Numérique Intégré",
    openNewTab: "Ouvrir dans un onglet",
    copyCitation: "Copier la citation",
    copied: "Copié",
    printCard: "Imprimer la fiche",
    returnBook: "Valider le retour",
    returnedBadge: "Retourné",
    activeBadge: "En prêt",
    restoreBtn: "Demande restauration",
    goodCond: "Bon état",
    needsRest: "À restaurer",
  },
  ha: {
    title: "Babban Laburaren Zamani da Alkur'ani",
    badge: "Tsarin OPAC na Zamani",
    subtitle: "Ajiye littattafai da fayilolin PDF/Document, hotunan bango, mai karatu na kai-tsaye, da rance",
    addBookBtn: "Ƙara Littafi / PDF",
    exportJson: "Fitar da Jerin",
    tabBooks: "Littattafai da PDF",
    tabQuran: "Adadin Alkur'ani",
    tabLoans: "Rijistar Rance",
    kpiBooks: "Jimillar Littattafai",
    kpiDigital: "Fayilolin PDF / Doc",
    kpiMushafs: "Alkur'ani",
    kpiActiveLoans: "Rance masu aiki",
    kpiInteractions: "Karatu da Saukewa",
    searchPlaceholder: "Nemo da sunan littafi, marubuci, ISBN ko lambar ajiya...",
    filterAll: "Duka",
    filterDigital: "Na PDF / Document",
    filterAvailable: "Akwai su",
    filterFavorites: "Waɗanda aka fi so ★",
    sortNewest: "Sababbi",
    sortPopular: "Mafi karatu",
    sortAlpha: "A → Z",
    readNow: "Karanta",
    downloadDoc: "Sauke",
    bookCard: "Kati",
    quickLoan: "Rance",
    editBtn: "Gyara",
    deleteBtn: "Goge",
    availableText: "Akwai",
    ofCopies: "cikin",
    noDigitalFile: "Na takarda kawai",
    modalAddTitle: "Saka sabon littafi ko fayil na PDF",
    modalEditTitle: "Gyara bayanan littafi",
    coverLabel: "Hoton bangon littafi",
    uploadCover: "Sanya hoton bango",
    docLabel: "Fayil na PDF ko Document (DOCX / EPUB / TXT)",
    uploadDoc: "Sanya PDF ko Document",
    docUrlPlaceholder: "Ko liƙa hanyar yanar gizo ta PDF (https://...)",
    saveBook: "Ajiye a Laburare",
    cancel: "Soke",
    readerTitle: "Mai Karatun Littafin Zamani",
    openNewTab: "Buɗe a sabon shafi",
    copyCitation: "Kwafi bayanin littafi",
    copied: "An kwafi",
    printCard: "Buga katin littafi",
    returnBook: "Tabbatar da dawowa",
    returnedBadge: "Ya dawo",
    activeBadge: "Ana karatu",
    restoreBtn: "Nemi gyara",
    goodCond: "Lafiya lau",
    needsRest: "Yana buƙatar gyara",
  },
};

function coverGradientForCategory(category: string): string {
  if (category.includes("تفسير") || category.includes("القرآن")) {
    return "from-emerald-800 via-teal-900 to-slate-950";
  }
  if (category.includes("الحديث")) {
    return "from-indigo-800 via-purple-900 to-slate-950";
  }
  if (category.includes("الفقه")) {
    return "from-amber-800 via-orange-950 to-slate-950";
  }
  if (category.includes("العقيدة")) {
    return "from-sky-800 via-blue-950 to-slate-950";
  }
  return "from-rose-900 via-slate-900 to-slate-950";
}

export default function MosqueLibraryPage() {
  const { currentLocale, isRtl } = useLocale();
  const d = UI_DICT[currentLocale] || UI_DICT.ar;

  const [activeTab, setActiveTab] = useState<"books" | "quran_copies" | "loans">("books");
  const [viewLayout, setViewLayout] = useState<"grid" | "list">("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [quickFilter, setQuickFilter] = useState<"ALL" | "DIGITAL" | "AVAILABLE" | "FAV">("ALL");
  const [langFilter, setLangFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"newest" | "popular" | "alpha">("newest");

  const [books, setBooks] = useState<DigitalBook[]>(INITIAL_BOOKS);
  const [quranInventory, setQuranInventory] = useState<QuranItem[]>(INITIAL_QURAN);
  const [loans, setLoans] = useState<Loan[]>(INITIAL_LOANS);
  const [favorites, setFavorites] = useState<string[]>([]);

  // Add / Edit Book Modal State
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [savingBook, setSavingBook] = useState(false);

  const [fTitle, setFTitle] = useState("");
  const [fAuthor, setFAuthor] = useState("");
  const [fCategory, setFCategory] = useState(CATEGORIES[0]);
  const [fDewey, setFDewey] = useState("213.1");
  const [fLang, setFLang] = useState("AR");
  const [fPublisher, setFPublisher] = useState("");
  const [fYear, setFYear] = useState("");
  const [fPages, setFPages] = useState("320");
  const [fVolumes, setFVolumes] = useState("1");
  const [fShelf, setFShelf] = useState("الخزانة أ - الرف 1");
  const [fBarcode, setFBarcode] = useState("");
  const [fCopies, setFCopies] = useState("3");
  const [fTags, setFTags] = useState("");
  const [fDesc, setFDesc] = useState("");
  const [fCover, setFCover] = useState("");
  const [fDocUrl, setFDocUrl] = useState("");
  const [fDocName, setFDocName] = useState("");
  const [fDocType, setFDocType] = useState("");
  const [fDocSize, setFDocSize] = useState("");
  const [fLocalFileKey, setFLocalFileKey] = useState("");
  const [pendingBlobFile, setPendingBlobFile] = useState<File | null>(null);

  // Built-in Digital Reader Modal
  const [readerBook, setReaderBook] = useState<DigitalBook | null>(null);
  const [readerSrc, setReaderSrc] = useState<string | null>(null);
  const [readerText, setReaderText] = useState<string | null>(null);
  const [readerLoading, setReaderLoading] = useState(false);
  const readerObjectUrlRef = useRef<string | null>(null);

  // Bibliographic Card Modal
  const [cardBook, setCardBook] = useState<DigitalBook | null>(null);
  const [copiedCitation, setCopiedCitation] = useState(false);

  // Loan Modal
  const [loanBook, setLoanBook] = useState<DigitalBook | null>(null);
  const [borrowerName, setBorrowerName] = useState("");
  const [borrowerPhone, setBorrowerPhone] = useState("");
  const [borrowerId, setBorrowerId] = useState("");
  const [loanDurationDays, setLoanDurationDays] = useState("14");

  // Restoration Modal
  const [restorationQuran, setRestorationQuran] = useState<QuranItem | null>(null);
  const [restorationCount, setRestorationCount] = useState("5");
  const [restorationNotes, setRestorationNotes] = useState("");
  const [restorationSuccess, setRestorationSuccess] = useState(false);

  const loadLibrary = useCallback(async () => {
    // 1. Load favorites & local cache first
    try {
      const fav = localStorage.getItem("manara_library_favs_v2");
      if (fav) setFavorites(JSON.parse(fav));
      const q = localStorage.getItem("manara_library_quran");
      if (q) setQuranInventory(JSON.parse(q));
      const localBooksRaw = localStorage.getItem("manara_library_books_v2");
      if (localBooksRaw) {
        const parsed = JSON.parse(localBooksRaw);
        if (Array.isArray(parsed) && parsed.length > 0) setBooks(parsed);
      }
      const localLoansRaw = localStorage.getItem("manara_library_loans_v2");
      if (localLoansRaw) {
        const parsed = JSON.parse(localLoansRaw);
        if (Array.isArray(parsed) && parsed.length > 0) setLoans(parsed);
      }
    } catch {
      // ignore storage errors
    }

    // 2. Fetch live records from Supabase /api/library
    try {
      const res = await fetch("/api/library");
      if (res.ok) {
        const data = await res.json();
        const serverBooks = Array.isArray(data.books) ? (data.books as DigitalBook[]) : [];
        const serverLoans = Array.isArray(data.loans) ? (data.loans as Loan[]) : [];
        if (serverBooks.length > 0) {
          const merged = [
            ...serverBooks,
            ...INITIAL_BOOKS.filter(
              (seed) => !serverBooks.some((sb) => sb.title === seed.title)
            ),
          ];
          setBooks(merged);
          try {
            localStorage.setItem("manara_library_books_v2", JSON.stringify(merged));
          } catch {
            // ignore quota
          }
        }
        if (serverLoans.length > 0) {
          setLoans(serverLoans);
          try {
            localStorage.setItem("manara_library_loans_v2", JSON.stringify(serverLoans));
          } catch {
            // ignore quota
          }
        }
      }
    } catch {
      // keep local cache
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadLibrary();
    }, 0);
    return () => clearTimeout(t);
  }, [loadLibrary]);

  const persistBooksLocal = (list: DigitalBook[]) => {
    setBooks(list);
    try {
      localStorage.setItem("manara_library_books_v2", JSON.stringify(list));
    } catch {
      // ignore quota
    }
  };

  const toggleFavorite = (bookId: string) => {
    const next = favorites.includes(bookId)
      ? favorites.filter((id) => id !== bookId)
      : [...favorites, bookId];
    setFavorites(next);
    try {
      localStorage.setItem("manara_library_favs_v2", JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const resetBookForm = () => {
    setEditingBookId(null);
    setFTitle("");
    setFAuthor("");
    setFCategory(CATEGORIES[0]);
    setFDewey("213.1");
    setFLang("AR");
    setFPublisher("");
    setFYear("");
    setFPages("320");
    setFVolumes("1");
    setFShelf("الخزانة أ - الرف 1");
    setFBarcode("");
    setFCopies("3");
    setFTags("");
    setFDesc("");
    setFCover("");
    setFDocUrl("");
    setFDocName("");
    setFDocType("");
    setFDocSize("");
    setFLocalFileKey("");
    setPendingBlobFile(null);
  };

  const openAddBook = () => {
    resetBookForm();
    setIsBookModalOpen(true);
  };

  const openEditBook = (b: DigitalBook) => {
    setEditingBookId(b.id);
    setFTitle(b.title);
    setFAuthor(b.author);
    setFCategory(b.category);
    setFDewey(b.deweyCode || "210");
    setFLang(b.language || "AR");
    setFPublisher(b.publisher || "");
    setFYear(b.publishYear || "");
    setFPages(String(b.pages || 0));
    setFVolumes(String(b.volumes || 1));
    setFShelf(b.shelf || "");
    setFBarcode(b.barcode || "");
    setFCopies(String(b.totalCopies || 1));
    setFTags((b.tags || []).join(", "));
    setFDesc(b.description || "");
    setFCover(b.coverImage || "");
    setFDocUrl(b.documentUrl || "");
    setFDocName(b.documentFileName || "");
    setFDocType(b.documentType || "");
    setFDocSize(b.documentSizeLabel || "");
    setFLocalFileKey(b.localFileKey || "");
    setPendingBlobFile(null);
    setIsBookModalOpen(true);
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressCoverImage(file);
      setFCover(compressed);
    } catch {
      alert("تعذر قراءة الصورة");
    }
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split(".").pop()?.toUpperCase() || "DOC";
    setFDocName(file.name);
    setFDocType(ext);
    setFDocSize(formatFileSize(file.size));
    setPendingBlobFile(file);

    // إذا كان الملف ≤ 2.5MB يُحوّل لـ Data URL ليُرفع مباشرة لقاعدة البيانات السحابية
    if (file.size <= 2_500_000) {
      const reader = new FileReader();
      reader.onload = () => {
        setFDocUrl(String(reader.result || ""));
      };
      reader.readAsDataURL(file);
    } else {
      // الملفات الكبيرة (> 2.5MB) تُخزّن محلياً في IndexedDB بدون حدود localStorage
      setFDocUrl("");
    }
  };

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fTitle.trim() || !fAuthor.trim()) return;

    setSavingBook(true);
    try {
      let localKey = fLocalFileKey;
      if (pendingBlobFile) {
        localKey = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        await saveLocalDocumentBlob(localKey, pendingBlobFile);
      }

      const copies = Math.max(1, parseInt(fCopies, 10) || 1);
      const barcode =
        fBarcode.trim() ||
        `978-9953-${Math.floor(100 + Math.random() * 900)}-${Math.floor(10 + Math.random() * 90)}`;
      const detectedType =
        fDocType ||
        (fDocUrl.toLowerCase().includes(".pdf")
          ? "PDF"
          : fDocUrl.toLowerCase().includes(".doc")
            ? "DOCX"
            : fDocUrl
              ? "DOC"
              : "");

      const existing = editingBookId ? books.find((b) => b.id === editingBookId) : null;
      const isUuid =
        Boolean(editingBookId) &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          editingBookId || ""
        );

      const payload: Omit<DigitalBook, "id"> = {
        title: fTitle.trim(),
        author: fAuthor.trim(),
        category: fCategory,
        deweyCode: fDewey.trim() || "210",
        language: fLang,
        publisher: fPublisher.trim(),
        publishYear: fYear.trim(),
        pages: Math.max(0, parseInt(fPages, 10) || 0),
        volumes: Math.max(1, parseInt(fVolumes, 10) || 1),
        shelf: fShelf.trim() || "الخزانة أ - الرف 1",
        barcode,
        totalCopies: copies,
        availableCopies: existing ? Math.min(copies, existing.availableCopies) : copies,
        description: fDesc.trim(),
        coverImage: fCover,
        documentUrl: fDocUrl.trim(),
        documentFileName: fDocName.trim() || (fDocUrl ? `${fTitle.trim()}.${detectedType.toLowerCase() || "pdf"}` : ""),
        documentType: detectedType,
        documentSizeLabel: fDocSize,
        localFileKey: localKey,
        tags: fTags
          .split(/[,،]/)
          .map((t) => t.trim())
          .filter(Boolean),
        viewsCount: existing?.viewsCount || 0,
        downloadsCount: existing?.downloadsCount || 0,
      };

      let savedBook: DigitalBook | null = null;
      try {
        const res = await fetch("/api/library", {
          method: isUuid ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "BOOK",
            ...(isUuid ? { id: editingBookId } : {}),
            ...payload,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.book) savedBook = data.book as DigitalBook;
        }
      } catch {
        // Fallback local save
      }

      const finalBook: DigitalBook = savedBook || {
        id: editingBookId || `BK-${Date.now()}`,
        ...payload,
      };

      const nextList = editingBookId
        ? books.map((b) => (b.id === editingBookId ? finalBook : b))
        : [finalBook, ...books];
      persistBooksLocal(nextList);

      setIsBookModalOpen(false);
      resetBookForm();
    } finally {
      setSavingBook(false);
    }
  };

  const handleDeleteBook = async (b: DigitalBook) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        currentLocale === "ar"
          ? `هل أنت متأكد من حذف كتاب "${b.title}"؟`
          : `Supprimer définitivement « ${b.title} » ?`
      )
    ) {
      return;
    }

    if (b.localFileKey) {
      await deleteLocalDocumentBlob(b.localFileKey);
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      b.id
    );
    if (isUuid) {
      try {
        await fetch(`/api/library?id=${encodeURIComponent(b.id)}`, {
          method: "DELETE",
        });
      } catch {
        // ignore
      }
    }

    persistBooksLocal(books.filter((x) => x.id !== b.id));
  };

  const resolveDocumentSource = async (
    book: DigitalBook
  ): Promise<{ url: string; isObjectUrl: boolean; blob?: Blob } | null> => {
    if (book.localFileKey) {
      const blob = await getLocalDocumentBlob(book.localFileKey);
      if (blob) {
        return { url: URL.createObjectURL(blob), isObjectUrl: true, blob };
      }
    }
    if (book.documentUrl) {
      return { url: book.documentUrl, isObjectUrl: false };
    }
    return null;
  };

  const bumpCounter = (bookId: string, field: "viewsCount" | "downloadsCount") => {
    const next = books.map((b) =>
      b.id === bookId ? { ...b, [field]: (b[field] || 0) + 1 } : b
    );
    persistBooksLocal(next);
  };

  const openReader = async (book: DigitalBook) => {
    setReaderBook(book);
    setReaderLoading(true);
    setReaderSrc(null);
    setReaderText(null);
    bumpCounter(book.id, "viewsCount");

    if (readerObjectUrlRef.current) {
      URL.revokeObjectURL(readerObjectUrlRef.current);
      readerObjectUrlRef.current = null;
    }

    const resolved = await resolveDocumentSource(book);
    if (resolved) {
      if (resolved.isObjectUrl) readerObjectUrlRef.current = resolved.url;
      setReaderSrc(resolved.url);
      if (book.documentType === "TXT" && resolved.blob) {
        setReaderText(await resolved.blob.text());
      }
    }
    setReaderLoading(false);
  };

  const closeReader = () => {
    if (readerObjectUrlRef.current) {
      URL.revokeObjectURL(readerObjectUrlRef.current);
      readerObjectUrlRef.current = null;
    }
    setReaderBook(null);
    setReaderSrc(null);
    setReaderText(null);
  };

  const handleDownloadDocument = async (book: DigitalBook) => {
    const resolved = await resolveDocumentSource(book);
    if (!resolved) {
      alert(d.noDigitalFile);
      return;
    }
    bumpCounter(book.id, "downloadsCount");
    const a = document.createElement("a");
    a.href = resolved.url;
    a.download =
      book.documentFileName ||
      `${book.title}.${(book.documentType || "pdf").toLowerCase()}`;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.click();
    if (resolved.isObjectUrl) {
      setTimeout(() => URL.revokeObjectURL(resolved.url), 5000);
    }
  };

  const handleCreateLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loanBook || !borrowerName.trim()) return;

    const updatedBooks = books.map((b) =>
      b.id === loanBook.id
        ? { ...b, availableCopies: Math.max(0, b.availableCopies - 1) }
        : b
    );
    persistBooksLocal(updatedBooks);

    const now = new Date();
    const due = new Date();
    due.setDate(now.getDate() + (parseInt(loanDurationDays, 10) || 14));
    const loanDateStr = now.toISOString().split("T")[0];
    const dueDateStr = due.toISOString().split("T")[0];

    const loanData = {
      bookId: loanBook.id,
      bookTitle: loanBook.title,
      borrower: borrowerName.trim(),
      phone: borrowerPhone.trim() || "+227 --",
      nationalId: borrowerId.trim(),
      loanDate: loanDateStr,
      dueDate: dueDateStr,
      status: "ACTIVE" as const,
      notes: `${loanDurationDays} jours`,
    };

    let createdLoan: Loan = { id: `LOAN-${Date.now()}`, ...loanData };
    try {
      const res = await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "LOAN", ...loanData }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.loan) createdLoan = data.loan as Loan;
      }
    } catch {
      // keep local
    }

    const nextLoans = [createdLoan, ...loans];
    setLoans(nextLoans);
    try {
      localStorage.setItem("manara_library_loans_v2", JSON.stringify(nextLoans));
    } catch {
      // ignore
    }

    setLoanBook(null);
    setBorrowerName("");
    setBorrowerPhone("");
    setBorrowerId("");
  };

  const handleReturnLoan = async (loan: Loan) => {
    if (loan.status === "RETURNED") return;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      loan.id
    );
    if (isUuid) {
      try {
        await fetch("/api/library", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "LOAN", id: loan.id, status: "RETURNED" }),
        });
      } catch {
        // ignore
      }
    }
    const nextLoans = loans.map((l) =>
      l.id === loan.id ? { ...l, status: "RETURNED" as const } : l
    );
    setLoans(nextLoans);
    try {
      localStorage.setItem("manara_library_loans_v2", JSON.stringify(nextLoans));
    } catch {
      // ignore
    }

    const nextBooks = books.map((b) =>
      b.id === loan.bookId
        ? { ...b, availableCopies: Math.min(b.totalCopies, b.availableCopies + 1) }
        : b
    );
    persistBooksLocal(nextBooks);
  };

  const handleRestorationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!restorationQuran) return;
    const count = parseInt(restorationCount, 10) || 1;
    const updated = quranInventory.map((q) =>
      q.id === restorationQuran.id
        ? {
            ...q,
            needsRestoration: Math.max(0, q.needsRestoration - count),
            goodCondition: q.goodCondition + count,
          }
        : q
    );
    setRestorationSuccess(true);
    setTimeout(() => {
      setQuranInventory(updated);
      try {
        localStorage.setItem("manara_library_quran", JSON.stringify(updated));
      } catch {
        // ignore
      }
      setRestorationSuccess(false);
      setRestorationQuran(null);
      setRestorationNotes("");
    }, 1000);
  };

  const handleExportCatalog = () => {
    const clean = books.map((b) => ({
      ...b,
      coverImage: b.coverImage ? "[EMBEDDED_IMAGE]" : "",
      documentUrl: b.documentUrl.startsWith("data:") ? "[EMBEDDED_DOCUMENT]" : b.documentUrl,
    }));
    const blob = new Blob([JSON.stringify(clean, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ihyaous-sounnah-digital-library-opac.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyBookCitation = (b: DigitalBook) => {
    const citation = `${b.author}. ${b.title}. ${b.publisher || "Ihya'ous Sounnah"}${b.publishYear ? `, ${b.publishYear}` : ""}. ISBN: ${b.barcode} | Dewey: ${b.deweyCode}.`;
    navigator.clipboard?.writeText(citation);
    setCopiedCitation(true);
    setTimeout(() => setCopiedCitation(false), 1800);
  };

  // Filtered & sorted books
  const q = searchQuery.trim().toLowerCase();
  const filteredBooks = books
    .filter((b) => {
      if (categoryFilter !== "ALL" && b.category !== categoryFilter) return false;
      if (langFilter !== "ALL" && b.language !== langFilter) return false;
      const hasDigital = Boolean(b.documentUrl || b.localFileKey);
      if (quickFilter === "DIGITAL" && !hasDigital) return false;
      if (quickFilter === "AVAILABLE" && b.availableCopies <= 0) return false;
      if (quickFilter === "FAV" && !favorites.includes(b.id)) return false;
      if (!q) return true;
      const hay = `${b.title} ${b.author} ${b.category} ${b.barcode} ${b.deweyCode} ${b.publisher} ${b.shelf} ${(b.tags || []).join(" ")} ${b.description}`.toLowerCase();
      return hay.includes(q);
    })
    .sort((a, b) => {
      if (sortBy === "popular") {
        return b.viewsCount + b.downloadsCount - (a.viewsCount + a.downloadsCount);
      }
      if (sortBy === "alpha") {
        return a.title.localeCompare(b.title);
      }
      return 0;
    });

  const digitalBooksCount = books.filter((b) => b.documentUrl || b.localFileKey).length;
  const totalMushafs = quranInventory.reduce((a, x) => a + x.totalCount, 0);
  const activeLoansCount = loans.filter((l) => l.status === "ACTIVE").length;
  const totalInteractions = books.reduce(
    (a, b) => a + (b.viewsCount || 0) + (b.downloadsCount || 0),
    0
  );

  return (
    <div
      className={`min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-8 ${isRtl ? "rtl font-sans" : "ltr"}`}
      dir={isRtl ? "rtl" : "ltr"}
    >
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Global Digital Library Header */}
        <div className="bg-gradient-to-r from-indigo-950/70 via-slate-900 to-purple-950/40 border border-indigo-800/40 rounded-3xl p-6 shadow-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-indigo-950/60 shrink-0">
              <Library className="w-7 h-7 text-white stroke-[2.3]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h1 className="text-xl sm:text-2xl font-black text-white">{d.title}</h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> {d.badge}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-400">{d.subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportCatalog}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs rounded-xl transition flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{d.exportJson}</span>
            </button>
            <button
              type="button"
              onClick={openAddBook}
              className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-black text-xs rounded-xl shadow-lg shadow-indigo-950/50 transition flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>{d.addBookBtn}</span>
            </button>
          </div>
        </div>

        {/* Digital Library KPI Analytics Strip */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div className="bg-slate-900/80 border border-indigo-900/40 rounded-2xl p-4">
            <span className="text-[11px] text-slate-400">{d.kpiBooks}</span>
            <div className="text-2xl font-black text-indigo-400 mt-1">{books.length}</div>
          </div>
          <div className="bg-slate-900/80 border border-emerald-900/40 rounded-2xl p-4">
            <span className="text-[11px] text-slate-400">{d.kpiDigital}</span>
            <div className="text-2xl font-black text-emerald-400 mt-1">{digitalBooksCount}</div>
          </div>
          <div className="bg-slate-900/80 border border-teal-900/40 rounded-2xl p-4">
            <span className="text-[11px] text-slate-400">{d.kpiMushafs}</span>
            <div className="text-2xl font-black text-teal-400 mt-1">{totalMushafs}</div>
          </div>
          <div className="bg-slate-900/80 border border-amber-900/40 rounded-2xl p-4">
            <span className="text-[11px] text-slate-400">{d.kpiActiveLoans}</span>
            <div className="text-2xl font-black text-amber-400 mt-1">{activeLoansCount}</div>
          </div>
          <div className="bg-slate-900/80 border border-purple-900/40 rounded-2xl p-4 col-span-2 md:col-span-1">
            <span className="text-[11px] text-slate-400">{d.kpiInteractions}</span>
            <div className="text-2xl font-black text-purple-400 mt-1">{totalInteractions}</div>
          </div>
        </div>

        {/* Main 3 Tabs */}
        <div className="flex gap-2 p-1.5 bg-slate-900 rounded-2xl border border-slate-800">
          {[
            { id: "books", label: d.tabBooks, icon: BookOpen, count: books.length },
            { id: "quran_copies", label: d.tabQuran, icon: BookMarked, count: totalMushafs },
            { id: "loans", label: d.tabLoans, icon: Users, count: activeLoansCount },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as "books" | "quran_copies" | "loans")}
              className={`flex-1 py-3 px-3 rounded-xl font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === tab.id
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-900/40"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/60"
              }`}
            >
              <tab.icon className="w-4 h-4" />
              <span className="truncate">{tab.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                  activeTab === tab.id ? "bg-white/20 text-white" : "bg-slate-800 text-indigo-400"
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* ============================================================== */}
        {/* TAB 1: GLOBAL OPAC DIGITAL CATALOG                             */}
        {/* ============================================================== */}
        {activeTab === "books" && (
          <div className="space-y-5">
            {/* Search + Faceted OPAC Controls */}
            <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex flex-col lg:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute top-3 start-3.5 text-slate-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={d.searchPlaceholder}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl ps-10 pe-4 py-2.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={langFilter}
                    onChange={(e) => setLangFilter(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="ALL">🌐 All Languages</option>
                    <option value="AR">العربية (AR)</option>
                    <option value="FR">Français (FR)</option>
                    <option value="HA">Hausa (HA)</option>
                    <option value="AR_FR">AR / FR</option>
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as "newest" | "popular" | "alpha")}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="newest">{d.sortNewest}</option>
                    <option value="popular">{d.sortPopular}</option>
                    <option value="alpha">{d.sortAlpha}</option>
                  </select>

                  <div className="flex items-center bg-slate-950 border border-slate-800 rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => setViewLayout("grid")}
                      className={`p-1.5 rounded-lg cursor-pointer ${
                        viewLayout === "grid" ? "bg-indigo-600 text-white" : "text-slate-400"
                      }`}
                    >
                      <LayoutGrid className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewLayout("list")}
                      className={`p-1.5 rounded-lg cursor-pointer ${
                        viewLayout === "list" ? "bg-indigo-600 text-white" : "text-slate-400"
                      }`}
                    >
                      <ListIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Quick Format & Category Pills */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {(["ALL", "DIGITAL", "AVAILABLE", "FAV"] as const).map((qf) => (
                  <button
                    key={qf}
                    type="button"
                    onClick={() => setQuickFilter(qf)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                      quickFilter === qf
                        ? "bg-emerald-500 text-slate-950 border-emerald-400"
                        : "bg-slate-950 text-slate-300 border-slate-800 hover:border-emerald-500/40"
                    }`}
                  >
                    {qf === "ALL"
                      ? d.filterAll
                      : qf === "DIGITAL"
                        ? d.filterDigital
                        : qf === "AVAILABLE"
                          ? d.filterAvailable
                          : d.filterFavorites}
                  </button>
                ))}
                <span className="text-slate-700">|</span>
                <Filter className="w-3.5 h-3.5 text-slate-500" />
                <button
                  type="button"
                  onClick={() => setCategoryFilter("ALL")}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    categoryFilter === "ALL"
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-950 text-slate-400 hover:text-white"
                  }`}
                >
                  {d.filterAll}
                </button>
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      categoryFilter === cat
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-950 text-slate-400 hover:text-white"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Books Grid or List View */}
            {viewLayout === "grid" ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {filteredBooks.map((book) => {
                  const hasDigital = Boolean(book.documentUrl || book.localFileKey);
                  const isFav = favorites.includes(book.id);
                  const pct =
                    book.totalCopies > 0
                      ? Math.round((book.availableCopies / book.totalCopies) * 100)
                      : 0;

                  return (
                    <div
                      key={book.id}
                      className="bg-slate-900/85 border border-slate-800 hover:border-indigo-500/50 rounded-3xl overflow-hidden shadow-lg transition flex flex-col justify-between group"
                    >
                      {/* Top Book Cover + Metadata Split */}
                      <div className="p-4 flex gap-4">
                        {/* Book Cover Jacket */}
                        <div className="w-28 h-40 rounded-2xl overflow-hidden shrink-0 relative border border-white/10 shadow-xl">
                          {book.coverImage ? (
                            <img
                              src={book.coverImage}
                              alt={book.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div
                              className={`w-full h-full bg-gradient-to-br ${coverGradientForCategory(book.category)} p-2.5 flex flex-col justify-between relative`}
                            >
                              <div className="absolute inset-y-0 start-0 w-2 bg-black/30" />
                              <div className="text-[9px] font-mono text-white/70 border border-white/20 rounded px-1 py-0.5 self-end">
                                {book.deweyCode}
                              </div>
                              <div>
                                <div className="text-[11px] font-black text-white leading-tight line-clamp-3">
                                  {book.title}
                                </div>
                                <div className="text-[9px] text-white/70 truncate mt-1">
                                  {book.author}
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Digital Format Badge on Cover */}
                          {hasDigital && (
                            <span className="absolute top-1.5 start-1.5 px-1.5 py-0.5 rounded-md text-[9px] font-black bg-emerald-500 text-slate-950 shadow">
                              {book.documentType || "PDF"}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleFavorite(book.id)}
                            className="absolute bottom-1.5 end-1.5 p-1 rounded-lg bg-slate-950/75 hover:bg-slate-900 cursor-pointer"
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${
                                isFav ? "text-amber-400 fill-amber-400" : "text-slate-300"
                              }`}
                            />
                          </button>
                        </div>

                        {/* Metadata Column */}
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-center justify-between gap-1">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-500/15 text-indigo-300 truncate">
                              {book.category}
                            </span>
                            <span className="px-1.5 py-0.5 rounded text-[9.5px] font-mono bg-slate-800 text-slate-300 shrink-0">
                              {book.language}
                            </span>
                          </div>

                          <h3 className="font-black text-white text-sm leading-snug line-clamp-2 group-hover:text-indigo-300 transition">
                            {book.title}
                          </h3>
                          <p className="text-xs text-slate-300 truncate">{book.author}</p>

                          <div className="text-[11px] text-slate-400 space-y-0.5 pt-1">
                            {book.publisher && (
                              <div className="truncate">
                                {book.publisher} {book.publishYear ? `(${book.publishYear})` : ""}
                              </div>
                            )}
                            <div className="flex items-center gap-2 flex-wrap">
                              <span>{book.shelf}</span>
                              {book.pages > 0 && <span>• {book.pages} ص</span>}
                              {book.volumes > 1 && <span>• {book.volumes} مج</span>}
                            </div>
                            <div className="flex items-center gap-3 text-[10.5px] text-slate-500 pt-0.5">
                              <span className="inline-flex items-center gap-1">
                                <Eye className="w-3 h-3 text-indigo-400" /> {book.viewsCount || 0}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Download className="w-3 h-3 text-emerald-400" />{" "}
                                {book.downloadsCount || 0}
                              </span>
                              {book.documentSizeLabel && (
                                <span className="text-emerald-400 font-mono">
                                  {book.documentSizeLabel}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Description & Availability */}
                      <div className="px-4 pb-3 space-y-2">
                        {book.description && (
                          <p className="text-[11px] text-slate-400 line-clamp-2">
                            {book.description}
                          </p>
                        )}
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-emerald-400 font-bold">
                            {d.availableText}: {book.availableCopies} {d.ofCopies}{" "}
                            {book.totalCopies}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500">
                            {book.barcode}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-emerald-500 to-indigo-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      {/* Card Footer Action Buttons */}
                      <div className="px-4 py-3 bg-slate-950/70 border-t border-slate-800/80 flex flex-wrap items-center gap-1.5">
                        {hasDigital ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openReader(book)}
                              className="flex-1 py-2 px-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] flex items-center justify-center gap-1 transition cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>{d.readNow}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadDocument(book)}
                              className="py-2 px-2.5 rounded-xl bg-indigo-600/25 hover:bg-indigo-600/40 text-indigo-300 border border-indigo-500/30 font-bold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>{d.downloadDoc}</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setCardBook(book)}
                            className="flex-1 py-2 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer"
                          >
                            <Barcode className="w-3.5 h-3.5 text-indigo-400" />
                            <span>{d.bookCard}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setCardBook(book)}
                          title={d.bookCard}
                          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={book.availableCopies === 0}
                          onClick={() => setLoanBook(book)}
                          title={d.quickLoan}
                          className="p-2 rounded-xl bg-purple-600/20 hover:bg-purple-600/35 text-purple-300 disabled:opacity-40 cursor-pointer"
                        >
                          <Bookmark className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditBook(book)}
                          title={d.editBtn}
                          className="p-2 rounded-xl bg-slate-800 hover:bg-indigo-500/25 text-indigo-400 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBook(book)}
                          title={d.deleteBtn}
                          className="p-2 rounded-xl bg-rose-950/40 hover:bg-rose-500/25 text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Table / List OPAC View */
              <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-950/80 text-slate-400 border-b border-slate-800">
                      <th className="py-3 px-4 text-start">Dewey</th>
                      <th className="py-3 px-4 text-start">Title / Author</th>
                      <th className="py-3 px-3 text-center">Format</th>
                      <th className="py-3 px-3 text-center">Copies</th>
                      <th className="py-3 px-4 text-end">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredBooks.map((book) => {
                      const hasDigital = Boolean(book.documentUrl || book.localFileKey);
                      return (
                        <tr key={book.id} className="hover:bg-slate-800/40">
                          <td className="py-3 px-4 font-mono text-indigo-400">{book.deweyCode}</td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-white">{book.title}</div>
                            <div className="text-[11px] text-slate-400">
                              {book.author} • {book.shelf}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center">
                            {hasDigital ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold text-[10px]">
                                {book.documentType || "PDF"}
                              </span>
                            ) : (
                              <span className="text-slate-500 text-[10px]">{d.noDigitalFile}</span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-center font-mono text-emerald-400">
                            {book.availableCopies}/{book.totalCopies}
                          </td>
                          <td className="py-3 px-4 text-end">
                            <div className="inline-flex items-center gap-1.5">
                              {hasDigital && (
                                <button
                                  type="button"
                                  onClick={() => openReader(book)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold cursor-pointer"
                                >
                                  {d.readNow}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditBook(book)}
                                className="p-1.5 rounded-lg bg-slate-800 text-indigo-400 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteBook(book)}
                                className="p-1.5 rounded-lg bg-rose-950/40 text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 2: MUSHAF INVENTORY                                        */}
        {/* ============================================================== */}
        {activeTab === "quran_copies" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {quranInventory.map((qItem) => (
              <div
                key={qItem.id}
                className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-teal-500/15 text-teal-400">
                    {qItem.riwayah}
                  </span>
                  <span className="text-xl font-black text-white">{qItem.totalCount}</span>
                </div>
                <h3 className="font-bold text-white text-sm">{qItem.type}</h3>
                <p className="text-xs text-slate-400">{qItem.location}</p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-emerald-950/40 border border-emerald-800/40 rounded-xl p-2.5">
                    <span className="text-[10px] text-emerald-400 block">{d.goodCond}</span>
                    <strong className="text-base text-white">{qItem.goodCondition}</strong>
                  </div>
                  <div className="bg-amber-950/40 border border-amber-800/40 rounded-xl p-2.5">
                    <span className="text-[10px] text-amber-400 block">{d.needsRest}</span>
                    <strong className="text-base text-white">{qItem.needsRestoration}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRestorationQuran(qItem)}
                  className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-teal-500/20 text-teal-300 border border-teal-500/30 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>{d.restoreBtn}</span>
                </button>
              </div>
            ))}
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 3: LOANS REGISTER                                          */}
        {/* ============================================================== */}
        {activeTab === "loans" && (
          <div className="space-y-4">
            {loans.map((loan) => (
              <div
                key={loan.id}
                className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                        loan.status === "ACTIVE"
                          ? "bg-amber-500/20 text-amber-400"
                          : "bg-emerald-500/20 text-emerald-400"
                      }`}
                    >
                      {loan.status === "ACTIVE" ? d.activeBadge : d.returnedBadge}
                    </span>
                    <h4 className="font-bold text-white text-sm">{loan.bookTitle}</h4>
                  </div>
                  <div className="text-xs text-slate-300 flex flex-wrap items-center gap-3">
                    <span>{loan.borrower}</span>
                    <span className="inline-flex items-center gap-1 text-sky-400">
                      <Phone className="w-3 h-3" /> {loan.phone}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Calendar className="w-3 h-3" /> {loan.loanDate} → {loan.dueDate}
                    </span>
                  </div>
                </div>
                {loan.status === "ACTIVE" && (
                  <button
                    type="button"
                    onClick={() => handleReturnLoan(loan)}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{d.returnBook}</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* MODAL 1: ADD / EDIT BOOK WITH COVER IMAGE & PDF/DOC UPLOADER   */}
      {/* ============================================================== */}
      {isBookModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="bg-slate-900 border border-indigo-800/50 rounded-3xl max-w-2xl w-full p-6 shadow-2xl max-h-[92vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <Library className="w-5 h-5 text-indigo-400" />
                {editingBookId ? d.modalEditTitle : d.modalAddTitle}
              </h3>
              <button
                type="button"
                onClick={() => setIsBookModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBook} className="space-y-4 text-xs">
              {/* Cover Image + Digital File Uploaders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
                  <label className="text-indigo-400 font-bold flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4" /> {d.coverLabel}
                  </label>
                  <div className="flex items-center gap-3">
                    <div className="w-16 h-22 rounded-xl bg-slate-900 border border-slate-700 overflow-hidden flex items-center justify-center shrink-0">
                      {fCover ? (
                        <img src={fCover} alt="Cover" className="w-full h-full object-cover" />
                      ) : (
                        <BookOpen className="w-6 h-6 text-slate-600" />
                      )}
                    </div>
                    <div className="flex-1 space-y-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{d.uploadCover}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleCoverUpload}
                          className="hidden"
                        />
                      </label>
                      <input
                        type="url"
                        value={fCover.startsWith("data:") ? "" : fCover}
                        onChange={(e) => setFCover(e.target.value)}
                        placeholder="https://... (رابط صورة)"
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] text-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-slate-950/80 border border-emerald-900/40 rounded-2xl p-3.5 space-y-2.5">
                  <label className="text-emerald-400 font-bold flex items-center gap-1.5">
                    <FileText className="w-4 h-4" /> {d.docLabel}
                  </label>
                  <label className="w-full py-2.5 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-dashed border-emerald-500/50 text-emerald-300 font-bold flex items-center justify-center gap-2 cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span className="truncate">{fDocName || d.uploadDoc}</span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.epub,.txt"
                      onChange={handleDocumentUpload}
                      className="hidden"
                    />
                  </label>
                  {fDocSize && (
                    <div className="text-[10.5px] text-emerald-400 font-mono">
                      {fDocType} • {fDocSize}
                    </div>
                  )}
                  <input
                    type="url"
                    value={fDocUrl.startsWith("data:") ? "" : fDocUrl}
                    onChange={(e) => {
                      setFDocUrl(e.target.value);
                      if (e.target.value.toLowerCase().includes(".pdf")) setFDocType("PDF");
                    }}
                    placeholder={d.docUrlPlaceholder}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] text-white"
                  />
                </div>
              </div>

              {/* Core Bibliographic Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-slate-300 font-bold block mb-1">عنوان الكتاب / الوثيقة *</label>
                  <input
                    type="text"
                    required
                    value={fTitle}
                    onChange={(e) => setFTitle(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">المؤلف / المحقق *</label>
                  <input
                    type="text"
                    required
                    value={fAuthor}
                    onChange={(e) => setFAuthor(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">التصنيف العلمي</label>
                  <select
                    value={fCategory}
                    onChange={(e) => setFCategory(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">تصنيف ديوي (Dewey)</label>
                  <input
                    type="text"
                    value={fDewey}
                    onChange={(e) => setFDewey(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">اللغة</label>
                  <select
                    value={fLang}
                    onChange={(e) => setFLang(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  >
                    <option value="AR">العربية (AR)</option>
                    <option value="FR">Français (FR)</option>
                    <option value="HA">Hausa (HA)</option>
                    <option value="AR_FR">AR / FR</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">عدد الصفحات</label>
                  <input
                    type="number"
                    min={0}
                    value={fPages}
                    onChange={(e) => setFPages(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">عدد المجلدات</label>
                  <input
                    type="number"
                    min={1}
                    value={fVolumes}
                    onChange={(e) => setFVolumes(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">دار النشر</label>
                  <input
                    type="text"
                    value={fPublisher}
                    onChange={(e) => setFPublisher(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">سنة النشر</label>
                  <input
                    type="text"
                    value={fYear}
                    onChange={(e) => setFYear(e.target.value)}
                    placeholder="1445هـ / 2024"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">ISBN / الباركود</label>
                  <input
                    type="text"
                    value={fBarcode}
                    onChange={(e) => setFBarcode(e.target.value)}
                    placeholder="توليد تلقائي"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">مكان الحفظ (الرف)</label>
                  <input
                    type="text"
                    value={fShelf}
                    onChange={(e) => setFShelf(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">عدد النسخ الورقية</label>
                  <input
                    type="number"
                    min={1}
                    value={fCopies}
                    onChange={(e) => setFCopies(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-slate-300 font-bold block mb-1">الكلمات المفتاحية</label>
                  <input
                    type="text"
                    value={fTags}
                    onChange={(e) => setFTags(e.target.value)}
                    placeholder="فقه، تفسير، ورش..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">نبذة وتعريف بالكتاب</label>
                <textarea
                  rows={3}
                  value={fDesc}
                  onChange={(e) => setFDesc(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsBookModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl cursor-pointer"
                >
                  {d.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingBook}
                  className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-xl cursor-pointer"
                >
                  {savingBook ? "..." : d.saveBook}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 2: BUILT-IN DIGITAL PDF & DOCUMENT READER                */}
      {/* ============================================================== */}
      {readerBook && (
        <div className="fixed inset-0 z-50 bg-slate-950/95 flex flex-col">
          <div className="px-5 py-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-black text-white truncate">{readerBook.title}</div>
              <div className="text-[11px] text-slate-400 truncate">
                {readerBook.author} • {readerBook.documentFileName || readerBook.documentType}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {readerSrc && (
                <>
                  <button
                    type="button"
                    onClick={() => handleDownloadDocument(readerBook)}
                    className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>{d.downloadDoc}</span>
                  </button>
                  <a
                    href={readerSrc}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span className="hidden sm:inline">{d.openNewTab}</span>
                  </a>
                </>
              )}
              <button
                type="button"
                onClick={closeReader}
                className="p-2 rounded-xl bg-slate-800 hover:bg-rose-600 text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-hidden bg-slate-950 flex items-center justify-center p-3">
            {readerLoading ? (
              <div className="text-slate-400 text-sm">Loading document...</div>
            ) : readerText !== null ? (
              <div className="max-w-3xl w-full h-full overflow-y-auto bg-slate-900 border border-slate-800 rounded-2xl p-6 text-sm text-slate-100 whitespace-pre-wrap leading-loose">
                {readerText}
              </div>
            ) : readerSrc &&
              (readerBook.documentType === "PDF" ||
                readerSrc.startsWith("data:application/pdf") ||
                readerSrc.toLowerCase().includes(".pdf")) ? (
              <iframe
                src={readerSrc}
                title={readerBook.title}
                className="w-full h-full rounded-2xl border border-slate-800 bg-white"
              />
            ) : readerSrc ? (
              <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-4">
                <FileText className="w-14 h-14 text-indigo-400 mx-auto" />
                <h4 className="font-black text-white text-base">{readerBook.documentFileName}</h4>
                <p className="text-xs text-slate-400">
                  {readerBook.documentType} • {readerBook.documentSizeLabel}
                </p>
                <button
                  type="button"
                  onClick={() => handleDownloadDocument(readerBook)}
                  className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{d.downloadDoc}</span>
                </button>
              </div>
            ) : (
              <div className="text-slate-400 text-sm">{d.noDigitalFile}</div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 3: INTERNATIONAL BIBLIOGRAPHIC CARD & CITATION           */}
      {/* ============================================================== */}
      {cardBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="bg-slate-900 border border-indigo-800/50 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-14 h-20 rounded-xl overflow-hidden border border-white/10 shrink-0">
                  {cardBook.coverImage ? (
                    <img
                      src={cardBook.coverImage}
                      alt={cardBook.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div
                      className={`w-full h-full bg-gradient-to-br ${coverGradientForCategory(cardBook.category)} flex items-center justify-center`}
                    >
                      <BookOpen className="w-6 h-6 text-white/80" />
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="font-black text-white text-base leading-snug">{cardBook.title}</h3>
                  <p className="text-xs text-indigo-300 mt-0.5">{cardBook.author}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCardBook(null)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 block">ISBN / Barcode</span>
                <span className="font-mono font-bold text-indigo-300">{cardBook.barcode}</span>
              </div>
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Dewey / Lang</span>
                <span className="font-mono font-bold text-emerald-400">
                  {cardBook.deweyCode} • {cardBook.language}
                </span>
              </div>
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Publisher / Year</span>
                <span className="font-bold text-white">
                  {cardBook.publisher || "—"} {cardBook.publishYear}
                </span>
              </div>
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Shelf / Specs</span>
                <span className="font-bold text-white">
                  {cardBook.shelf} • {cardBook.pages}p / {cardBook.volumes}v
                </span>
              </div>
            </div>

            {cardBook.description && (
              <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/70 p-3.5 rounded-xl border border-slate-800">
                {cardBook.description}
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => copyBookCitation(cardBook)}
                className="flex-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedCitation ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4 text-indigo-400" />
                )}
                <span>{copiedCitation ? d.copied : d.copyCitation}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>{d.printCard}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 4: QUICK LOAN                                            */}
      {/* ============================================================== */}
      {loanBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="bg-slate-900 border border-purple-800/50 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-black text-white text-base">{d.quickLoan}</h3>
              <button
                type="button"
                onClick={() => setLoanBook(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-purple-300 font-bold">{loanBook.title}</p>
            <form onSubmit={handleCreateLoan} className="space-y-3 text-xs">
              <input
                type="text"
                required
                value={borrowerName}
                onChange={(e) => setBorrowerName(e.target.value)}
                placeholder="اسم المستعير *"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
              />
              <input
                type="text"
                value={borrowerPhone}
                onChange={(e) => setBorrowerPhone(e.target.value)}
                placeholder="رقم الهاتف"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={borrowerId}
                  onChange={(e) => setBorrowerId(e.target.value)}
                  placeholder="رقم الهوية"
                  className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                />
                <input
                  type="number"
                  min={1}
                  value={loanDurationDays}
                  onChange={(e) => setLoanDurationDays(e.target.value)}
                  placeholder="المدة (أيام)"
                  className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setLoanBook(null)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl cursor-pointer"
                >
                  {d.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-xl cursor-pointer"
                >
                  {d.quickLoan}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 5: MUSHAF RESTORATION                                    */}
      {/* ============================================================== */}
      {restorationQuran && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="bg-slate-900 border border-teal-800/50 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-black text-white text-base">{d.restoreBtn}</h3>
              <button
                type="button"
                onClick={() => setRestorationQuran(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {restorationSuccess ? (
              <div className="py-6 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                <p className="text-sm font-bold text-white">OK</p>
              </div>
            ) : (
              <form onSubmit={handleRestorationSubmit} className="space-y-3 text-xs">
                <p className="text-teal-300 font-bold">{restorationQuran.type}</p>
                <input
                  type="number"
                  min={1}
                  value={restorationCount}
                  onChange={(e) => setRestorationCount(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                />
                <textarea
                  rows={2}
                  value={restorationNotes}
                  onChange={(e) => setRestorationNotes(e.target.value)}
                  placeholder="ملاحظات الترميم..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setRestorationQuran(null)}
                    className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl cursor-pointer"
                  >
                    {d.cancel}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-teal-500 hover:bg-teal-400 text-slate-950 font-black rounded-xl cursor-pointer"
                  >
                    {d.restoreBtn}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
