import React, { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { deleteObject, ref } from 'firebase/storage';
import {
  Check,
  Copy,
  CopyPlus,
  ExternalLink,
  LogOut,
  Music,
  Pencil,
  Plus,
  Power,
  Search,
  Trash2,
} from 'lucide-react';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { GoldDivider } from '../components/GoldOrnaments';
import { auth, db, handleFirestoreError, OperationType, storage } from '../firebase/config';
import { PLATFORM_NAME, type WeddingRecord } from '../types/wedding';
import {
  buildAdminShareWhatsappUrl,
  formatCairoArabicDate,
  getWeddingShareUrl,
} from '../utils/wedding';
import { WeddingFormModal } from './WeddingFormModal';

function AdminDashboardContent() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState<boolean | null>(null);

  // Login form state (zero hardcoded credentials)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Weddings list state
  const [weddings, setWeddings] = useState<WeddingRecord[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [uidCopied, setUidCopied] = useState(false);

  // Modal & delete confirmation state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'duplicate'>('create');
  const [activeWedding, setActiveWedding] = useState<WeddingRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WeddingRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingSlug, setTogglingSlug] = useState<string | null>(null);

  useEffect(() => {
    document.title = `${PLATFORM_NAME} — لوحة الإدارة`;
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setWeddings([]);
      setListError('');

      if (!nextUser) {
        setIsAuthorizedAdmin(null);
        setAuthReady(true);
        return;
      }

      setIsAuthorizedAdmin(null);
      setAuthReady(true);
      try {
        const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
        const ok = adminSnap.exists();
        setIsAuthorizedAdmin(ok);
        if (ok) {
          await loadWeddings();
        }
      } catch {
        setIsAuthorizedAdmin(false);
      }
    });

    return unsubscribe;
  }, []);

  async function loadWeddings() {
    setLoadingList(true);
    setListError('');
    try {
      const q = query(collection(db, 'weddings'), limit(200));
      const snap = await getDocs(q);
      const items: WeddingRecord[] = [];
      snap.forEach((docSnap) => {
        items.push(docSnap.data() as WeddingRecord);
      });
      items.sort((a, b) => {
        const tA = a.updatedAt?.toMillis?.() ?? 0;
        const tB = b.updatedAt?.toMillis?.() ?? 0;
        return tB - tA;
      });
      setWeddings(items);
    } catch (err) {
      setListError('تعذر تحميل قائمة الأفراح. تأكد من صلاحيات الحساب وقواعد Firestore.');
      handleFirestoreError(err, OperationType.LIST, 'weddings');
    } finally {
      setLoadingList(false);
    }
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword('');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setAuthError('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError('طريقة الدخول Email/Password غير مفعّلة في Firebase Console بعد.');
      } else if (code === 'auth/too-many-requests') {
        setAuthError('تمت محاولات كثيرة، يرجى الانتظار قليلاً ثم المحاولة.');
      } else {
        setAuthError('تعذر تسجيل الدخول، يرجى التحقق من البيانات والمحاولة مرة أخرى.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  const handleToggleActive = async (wedding: WeddingRecord) => {
    setTogglingSlug(wedding.slug);
    try {
      const nextActive = !wedding.isActive;
      await updateDoc(doc(db, 'weddings', wedding.slug), {
        isActive: nextActive,
        updatedAt: serverTimestamp(),
      });
      setWeddings((prev) =>
        prev.map((item) => (item.slug === wedding.slug ? { ...item, isActive: nextActive } : item))
      );
    } catch (err) {
      setListError('تعذر تغيير حالة الفرح.');
      handleFirestoreError(err, OperationType.UPDATE, `weddings/${wedding.slug}`);
    } finally {
      setTogglingSlug(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, 'weddings', deleteTarget.slug));
      if (deleteTarget.musicPath) {
        void deleteObject(ref(storage, deleteTarget.musicPath)).catch(() => {});
      }
      setWeddings((prev) => prev.filter((item) => item.slug !== deleteTarget.slug));
      setDeleteTarget(null);
    } catch (err) {
      setListError('تعذر حذف الفرح.');
      handleFirestoreError(err, OperationType.DELETE, `weddings/${deleteTarget.slug}`);
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyLink = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(getWeddingShareUrl(slug));
      setCopiedSlug(slug);
      window.setTimeout(() => setCopiedSlug((cur) => (cur === slug ? null : cur)), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleCopyUid = async (uid: string) => {
    try {
      await navigator.clipboard.writeText(uid);
      setUidCopied(true);
      window.setTimeout(() => setUidCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  const filteredWeddings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return weddings;
    return weddings.filter(
      (w) =>
        w.brideName.toLowerCase().includes(q) ||
        w.groomName.toLowerCase().includes(q) ||
        w.slug.toLowerCase().includes(q) ||
        w.venueName.toLowerCase().includes(q)
    );
  }, [weddings, searchQuery]);

  // 1. Auth booting state
  if (!authReady) {
    return (
      <div dir="rtl" className="min-h-dvh paper-canvas flex items-center justify-center p-6">
        <div
          className="w-8 h-8 rounded-full border-2 border-[#D4AF37]/30 border-t-[#D4AF37] animate-spin"
          aria-label="جاري التحميل"
        />
      </div>
    );
  }

  // 2. Logged-out Login Gate (NO data visible before sign-in, NO signup option)
  if (!user) {
    return (
      <div dir="rtl" className="min-h-dvh paper-canvas flex items-center justify-center p-5">
        <div className="w-full max-w-md letter-stock border border-[#D4AF37]/42 rounded-xl p-7 sm:p-9 shadow-[0_24px_56px_rgba(16,1,5,0.65)] space-y-6">
          <div className="text-center space-y-2">
            <p className="font-brand text-xl tracking-[0.2em] text-[#D4AF37] uppercase">
              {PLATFORM_NAME}
            </p>
            <h1 className="font-ruqaa text-3xl text-[#F5E7B5]">دخول الإدارة</h1>
            <GoldDivider className="max-w-[160px] pt-1" />
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {authError ? (
              <div className="rounded-lg border border-red-400/50 bg-red-950/60 px-4 py-3 text-red-100 font-amiri text-sm">
                {authError}
              </div>
            ) : null}

            <div>
              <label htmlFor="admin-email" className="block font-amiri text-sm text-[#EEDB9A] mb-1.5">
                البريد الإلكتروني (Gmail)
              </label>
              <input
                id="admin-email"
                type="email"
                dir="ltr"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[46px] rounded-lg border border-[#D4AF37]/38 bg-[#3E0613]/85 px-3.5 py-2.5 text-[#F6E8BA] focus:outline-none focus:border-[#D4AF37] font-mono text-sm"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block font-amiri text-sm text-[#EEDB9A] mb-1.5">
                كلمة المرور
              </label>
              <input
                id="admin-password"
                type="password"
                dir="ltr"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[46px] rounded-lg border border-[#D4AF37]/38 bg-[#3E0613]/85 px-3.5 py-2.5 text-[#F6E8BA] focus:outline-none focus:border-[#D4AF37] font-mono text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={authBusy}
              className="w-full min-h-[48px] rounded-lg bg-[#D4AF37] text-[#4A0817] hover:bg-[#E7C95B] font-amiri font-bold text-lg transition-colors cursor-pointer disabled:opacity-60 mt-2"
            >
              {authBusy ? 'جاري التحقق...' : 'تسجيل الدخول'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // 3. Checking admin UID authorization
  if (isAuthorizedAdmin === null) {
    return (
      <div dir="rtl" className="min-h-dvh paper-canvas flex items-center justify-center p-6">
        <div
          className="w-8 h-8 rounded-full border-2 border-[#D4AF37]/30 border-t-[#D4AF37] animate-spin"
          aria-label="جاري التحقق من الصلاحية"
        />
      </div>
    );
  }

  // 4. Signed-in user whose UID is not yet added to admins/{uid}
  if (!isAuthorizedAdmin) {
    return (
      <div dir="rtl" className="min-h-dvh paper-canvas flex items-center justify-center p-5 text-center">
        <div className="w-full max-w-md letter-stock border border-[#D4AF37]/42 rounded-xl p-8 space-y-5 shadow-2xl">
          <h1 className="font-ruqaa text-3xl text-[#D4AF37]">الحساب غير مصرّح له</h1>
          <p className="font-amiri text-base text-[#F2DF9F]/90 leading-relaxed">
            لتفعيل لوحة التحكم، أضف هذا الـ UID كمستند داخل مجموعة{' '}
            <span dir="ltr" className="font-mono text-[#D4AF37]">admins</span> في Firestore مع حقل{' '}
            <span dir="ltr" className="font-mono text-[#D4AF37]">role: &quot;admin&quot;</span>.
          </p>
          <div className="rounded-lg border border-[#D4AF37]/35 bg-[#3A0512] p-3 flex items-center justify-between gap-2" dir="ltr">
            <code className="font-mono text-xs text-[#F3E19E] break-all text-left">{user.uid}</code>
            <button
              type="button"
              onClick={() => void handleCopyUid(user.uid)}
              className="min-h-[36px] px-3 rounded border border-[#D4AF37]/45 text-[#D4AF37] text-xs font-mono hover:bg-[#D4AF37]/15 cursor-pointer shrink-0"
            >
              {uidCopied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 rounded-lg bg-[#D4AF37] text-[#4A0817] font-amiri font-bold text-base cursor-pointer"
            >
              تحقق مجدداً
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-[44px] px-5 rounded-lg border border-[#D4AF37]/45 text-[#EEDB9A] font-amiri text-base cursor-pointer"
            >
              خروج
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 5. Authorized Admin Dashboard
  return (
    <div dir="rtl" className="min-h-dvh bg-[#4E0919] text-[#F2DF9F]">
      {/* Compact Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#D4AF37]/25 bg-[#3F0613]/95 backdrop-blur-sm">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <span className="font-brand text-xl tracking-[0.18em] text-[#D4AF37] whitespace-nowrap shrink-0">
            {PLATFORM_NAME}
          </span>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setModalMode('create');
                setActiveWedding(null);
                setModalOpen(true);
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-lg bg-[#D4AF37] text-[#4A0817] hover:bg-[#E7C95B] font-amiri font-bold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>فرح جديد</span>
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="خروج"
              title="خروج"
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-[#D4AF37]/38 text-[#EEDB9A] hover:bg-[#D4AF37]/15 font-amiri text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">خروج</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-7 space-y-6">
        {/* Heading + Search Row */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-ruqaa text-3xl text-[#D4AF37]">الأفراح</h1>
            <p className="font-amiri text-sm text-[#EEDB9A]/75 mt-1 tabular-nums">
              {weddings.length} دعوة مسجّلة
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-[#D4AF37]/65 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث بالاسم أو القاعة أو الرابط..."
              className="w-full min-h-[44px] rounded-lg border border-[#D4AF37]/32 bg-[#3A0512] pr-10 pl-3.5 py-2 text-[#F5E7B5] placeholder:text-[#D4AF37]/45 focus:outline-none focus:border-[#D4AF37] font-amiri text-base"
            />
          </div>
        </div>

        {listError ? (
          <div className="rounded-lg border border-red-400/50 bg-red-950/60 px-4 py-3 text-red-100 font-amiri text-base">
            {listError}
          </div>
        ) : null}

        {/* Loading Skeleton */}
        {loadingList ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-28 rounded-xl border border-[#D4AF37]/20 bg-[#3F0613]/60 animate-pulse"
              />
            ))}
          </div>
        ) : filteredWeddings.length === 0 ? (
          <div className="rounded-xl border border-[#D4AF37]/28 bg-[#3F0613]/55 px-6 py-16 text-center space-y-4">
            <p className="font-ruqaa text-2xl text-[#D4AF37]">
              {searchQuery ? 'لا توجد نتائج مطابقة' : 'لم تتم إضافة أي فرح بعد'}
            </p>
            <p className="font-amiri text-base text-[#EEDB9A]/80">
              {searchQuery
                ? 'جرّب البحث باسم آخر أو امسح كلمة البحث.'
                : 'ابدأ بإضافة أول فرح لإنشاء رابط دعوة فريد ومشاركته مع الضيوف.'}
            </p>
            {!searchQuery ? (
              <button
                type="button"
                onClick={() => {
                  setModalMode('create');
                  setActiveWedding(null);
                  setModalOpen(true);
                }}
                className="min-h-[44px] inline-flex items-center gap-2 px-6 rounded-lg bg-[#D4AF37] text-[#4A0817] font-amiri font-bold text-base cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة أول فرح</span>
              </button>
            ) : null}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredWeddings.map((wedding) => {
              const dateInfo = formatCairoArabicDate(wedding.eventDateTime);
              const shareUrl = getWeddingShareUrl(wedding.slug);
              const isCopied = copiedSlug === wedding.slug;
              return (
                <article
                  key={wedding.slug}
                  className="rounded-xl border border-[#D4AF37]/30 bg-[#400714] p-4 sm:p-5 space-y-4"
                >
                  {/* Top Info Row */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <h2 className="font-ruqaa text-2xl sm:text-[1.75rem] text-[#F5E7B5] leading-snug">
                        {wedding.brideName}{' '}
                        <span className="font-brand text-xl text-[#D4AF37] mx-1">&amp;</span>{' '}
                        {wedding.groomName}
                      </h2>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-amiri text-sm text-[#EEDB9A]/82">
                        <span className={wedding.isActive ? 'text-[#E7C95B]' : 'text-red-300'}>
                          {wedding.isActive ? 'مفعّل' : 'متوقف'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{dateInfo.dateLabel}</span>
                        {wedding.venueName ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{wedding.venueName}</span>
                          </>
                        ) : null}
                        {wedding.musicUrl ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-[#D4AF37]">
                              <Music className="w-3.5 h-3.5" />
                              <span>بأغنية</span>
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>

                    {/* Direct Link Display */}
                    <div
                      dir="ltr"
                      className="rounded-lg border border-[#D4AF37]/25 bg-[#31040F] px-3 py-2 font-mono text-xs text-[#EEDB9A]/90 break-all md:max-w-xs"
                    >
                      {shareUrl}
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#D4AF37]/16">
                    <button
                      type="button"
                      onClick={() => {
                        setModalMode('edit');
                        setActiveWedding(wedding);
                        setModalOpen(true);
                      }}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-lg border border-[#D4AF37]/38 text-[#F4E4AE] hover:bg-[#D4AF37]/15 font-amiri text-sm transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>تعديل</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setModalMode('duplicate');
                        setActiveWedding(wedding);
                        setModalOpen(true);
                      }}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-lg border border-[#D4AF37]/38 text-[#F4E4AE] hover:bg-[#D4AF37]/15 font-amiri text-sm transition-colors cursor-pointer"
                    >
                      <CopyPlus className="w-3.5 h-3.5" />
                      <span>نسخ الفرح</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyLink(wedding.slug)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-lg border border-[#D4AF37]/38 text-[#F4E4AE] hover:bg-[#D4AF37]/15 font-amiri text-sm transition-colors cursor-pointer"
                    >
                      {isCopied ? <Check className="w-3.5 h-3.5 text-[#E7C95B]" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{isCopied ? 'تم النسخ' : 'نسخ اللينك'}</span>
                    </button>

                    <a
                      href={buildAdminShareWhatsappUrl(wedding)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-lg border border-[#D4AF37]/38 text-[#F4E4AE] hover:bg-[#D4AF37]/15 font-amiri text-sm transition-colors"
                    >
                      <span>إرسال على واتساب</span>
                    </a>

                    <a
                      href={shareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-lg border border-[#D4AF37]/38 text-[#F4E4AE] hover:bg-[#D4AF37]/15 font-amiri text-sm transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>معاينة</span>
                    </a>

                    <button
                      type="button"
                      disabled={togglingSlug === wedding.slug}
                      onClick={() => void handleToggleActive(wedding)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-lg border border-[#D4AF37]/38 text-[#F4E4AE] hover:bg-[#D4AF37]/15 font-amiri text-sm transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{wedding.isActive ? 'إيقاف' : 'تشغيل'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(wedding)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-lg border border-red-400/35 text-red-200 hover:bg-red-950/60 font-amiri text-sm transition-colors cursor-pointer mr-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Create / Edit / Duplicate Modal */}
      <WeddingFormModal
        open={modalOpen}
        mode={modalMode}
        initialWedding={activeWedding}
        adminUid={user.uid}
        onClose={() => setModalOpen(false)}
        onSaved={() => {
          void loadWeddings();
        }}
      />

      {/* Custom Delete Confirmation Modal */}
      {deleteTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            dir="rtl"
            className="w-full max-w-sm rounded-xl border border-[#D4AF37]/42 bg-[#520A1A] p-6 space-y-5 text-center shadow-2xl"
          >
            <h3 className="font-ruqaa text-2xl text-[#D4AF37]">تأكيد الحذف</h3>
            <p className="font-amiri text-base text-[#F2DF9F]/90 leading-relaxed">
              هل أنت متأكد من حذف دعوة{' '}
              <strong>
                {deleteTarget.brideName} &amp; {deleteTarget.groomName}
              </strong>
              ؟ سيتم حذف البيانات والأغنية نهائياً.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="min-h-[44px] px-6 rounded-lg bg-red-700 hover:bg-red-600 text-white font-amiri font-bold text-base cursor-pointer disabled:opacity-60"
              >
                {deleting ? 'جاري الحذف...' : 'نعم، احذف'}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] px-6 rounded-lg border border-[#D4AF37]/40 text-[#EEDB9A] font-amiri text-base cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function AdminApp() {
  return (
    <ErrorBoundary>
      <AdminDashboardContent />
    </ErrorBoundary>
  );
}
