import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Database,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  ADMIN_EMAIL,
  signInDeveloperWithGoogle,
  signOutFirebaseUser,
} from '../lib/firebase';
import {
  buildStarterWorksSeed,
  createWorkOnServer,
  deleteWorkOnServer,
  loginDevCode,
  logoutDevSession,
  reorderWorksOnServer,
  seedStarterWorksOnServer,
  setupDevCode,
  updateWorkOnServer,
  uploadWorkImage,
  type DevSessionState,
  type ManagedWork,
  type ManagedWorkInput,
  type WorkCategory,
  type WorkStatus,
} from '../lib/worksApi';
import { GlowButton } from './GlowCard';

interface DeveloperModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: DevSessionState;
  onSessionChange: (next: DevSessionState) => void;
  firebaseUser: User | null;
  works: ManagedWork[];
  onWorksUpdated: (nextWorks: ManagedWork[]) => void;
  onRefreshWorks: (includeDrafts: boolean) => Promise<void>;
}

interface UploadQueueItem {
  id: string;
  purpose: 'thumbnail' | 'gallery';
  file: File;
  name: string;
  previewUrl: string;
  progress: number;
  status: 'queued' | 'uploading' | 'error';
  error?: string;
}

const CATEGORY_OPTIONS: Array<{ value: WorkCategory; label: string }> = [
  { value: 'Branding', label: 'Branding' },
  { value: 'Packaging', label: 'Packaging' },
  { value: 'Logo Design', label: 'Logo' },
  { value: 'Digital Art', label: 'Digital Art' },
];

const EMPTY_FORM: ManagedWorkInput = {
  titleEn: '',
  titleId: '',
  descriptionEn: '',
  descriptionId: '',
  category: 'Branding',
  year: String(new Date().getFullYear()),
  thumbnail: '',
  images: [],
  deliverables: [],
  deliverablesId: [],
  status: 'published',
  sortOrder: 0,
};

function DropImageZone({
  label,
  hint,
  multiple,
  disabled,
  onFiles,
}: {
  label: string;
  hint: string;
  multiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
}) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) {
      onFiles(multiple ? files : [files[0]!]);
    }
  };

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      onClick={() => !disabled && inputRef.current?.click()}
      onKeyDown={(e) => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`rounded-2xl p-5 text-center transition-colors cursor-pointer ${
        disabled ? 'opacity-60 cursor-not-allowed' : ''
      }`}
      style={{
        backgroundColor: isDragging ? 'var(--accent-soft)' : 'var(--bg-section-alt)',
        border: isDragging
          ? '1.5px dashed var(--accent-text)'
          : '1.5px dashed var(--border-strong)',
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={multiple}
        disabled={disabled}
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length > 0) {
            onFiles(multiple ? files : [files[0]!]);
          }
          e.target.value = '';
        }}
      />
      <UploadCloud
        aria-hidden="true"
        className="w-6 h-6 mx-auto mb-2"
        style={{ color: 'var(--accent-text)' }}
      />
      <div className="type-caption font-semibold" style={{ color: 'var(--text-primary)' }}>
        {label}
      </div>
      <div className="type-caption mt-1" style={{ color: 'var(--text-secondary)' }}>
        {hint}
      </div>
    </div>
  );
}

export function DeveloperModal({
  isOpen,
  onClose,
  session,
  onSessionChange,
  firebaseUser,
  works,
  onWorksUpdated,
  onRefreshWorks,
}: DeveloperModalProps) {
  const [codeInput, setCodeInput] = useState('');
  const [confirmCodeInput, setConfirmCodeInput] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [lockoutSeconds, setLockoutSeconds] = useState<number>(0);

  const [googleBusy, setGoogleBusy] = useState(false);
  const [managerError, setManagerError] = useState<string | null>(null);
  const [managerSuccess, setManagerSuccess] = useState<string | null>(null);
  const [seedingBusy, setSeedingBusy] = useState(false);
  const [reorderingBusy, setReorderingBusy] = useState(false);
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);

  const [confirmDeleteWork, setConfirmDeleteWork] = useState<ManagedWork | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [editorMode, setEditorMode] = useState<'list' | 'form'>('list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ManagedWorkInput>(EMPTY_FORM);
  const [savingWork, setSavingWork] = useState(false);

  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const activeUploadIdRef = useRef<string | null>(null);
  const queueEpochRef = useRef<number>(0);

  const isFirebaseAuthorized =
    Boolean(firebaseUser) && firebaseUser?.email === ADMIN_EMAIL;

  const clearUploadQueue = useCallback(() => {
    queueEpochRef.current += 1;
    activeUploadIdRef.current = null;
    setUploadQueue((prev) => {
      prev.forEach((item) => {
        if (item.previewUrl.startsWith('blob:')) URL.revokeObjectURL(item.previewUrl);
      });
      return [];
    });
  }, []);

  // Countdown timer for 15-minute lockout feedback
  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const id = window.setInterval(() => {
      setLockoutSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [lockoutSeconds]);

  // Clear transient alerts and revoke pending preview URLs on modal toggle
  useEffect(() => {
    if (!isOpen) {
      setAuthError(null);
      setManagerError(null);
      setManagerSuccess(null);
      setConfirmDeleteWork(null);
      clearUploadQueue();
    }
  }, [isOpen, clearUploadQueue]);

  // Automatically fetch admin works list once both cookie session and Google auth are active
  useEffect(() => {
    if (isOpen && session.authenticated && isFirebaseAuthorized) {
      void onRefreshWorks(true);
    }
  }, [isOpen, session.authenticated, isFirebaseAuthorized, onRefreshWorks]);

  // Reset to list view when session locks
  useEffect(() => {
    if (!session.authenticated) {
      setEditorMode('list');
      setEditingId(null);
      setConfirmDeleteWork(null);
      clearUploadQueue();
    }
  }, [session.authenticated, clearUploadQueue]);

  // Sequential one-by-one Cloudinary upload worker (never runs concurrent uploads)
  useEffect(() => {
    if (activeUploadIdRef.current) return;
    const nextItem = uploadQueue.find((item) => item.status === 'queued');
    if (!nextItem) return;

    const currentEpoch = queueEpochRef.current;
    activeUploadIdRef.current = nextItem.id;
    setUploadQueue((prev) =>
      prev.map((q) =>
        q.id === nextItem.id ? { ...q, status: 'uploading', progress: 0, error: undefined } : q
      )
    );

    void (async () => {
      try {
        const res = await uploadWorkImage(nextItem.file, nextItem.purpose, (pct) => {
          if (queueEpochRef.current !== currentEpoch) return;
          setUploadQueue((prev) =>
            prev.map((q) => (q.id === nextItem.id ? { ...q, progress: pct } : q))
          );
        });
        if (queueEpochRef.current !== currentEpoch) return;

        if (nextItem.purpose === 'thumbnail') {
          setForm((prev) => ({ ...prev, thumbnail: res.url }));
        } else {
          setForm((prev) => ({
            ...prev,
            images: prev.images.length < 12 ? [...prev.images, res.url] : prev.images,
          }));
        }

        if (nextItem.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(nextItem.previewUrl);
        }
        setUploadQueue((prev) => prev.filter((q) => q.id !== nextItem.id));
      } catch (err) {
        if (queueEpochRef.current !== currentEpoch) return;
        const msg = err instanceof Error ? err.message : 'Upload failed. Please retry.';
        setUploadQueue((prev) =>
          prev.map((q) =>
            q.id === nextItem.id
              ? { ...q, status: 'error', progress: 0, error: msg }
              : q
          )
        );
      } finally {
        if (activeUploadIdRef.current === nextItem.id) {
          activeUploadIdRef.current = null;
        }
      }
    })();
  }, [uploadQueue]);

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (codeInput.trim().length < 6) {
      setAuthError('Secret code must be at least 6 characters.');
      return;
    }
    if (codeInput.trim() !== confirmCodeInput.trim()) {
      setAuthError('Confirmation code does not match.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await setupDevCode(codeInput.trim());
      setCodeInput('');
      setConfirmCodeInput('');
      onSessionChange({
        ...session,
        authenticated: true,
        expiresAt: res.expiresAt,
        needsSetup: false,
      });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to save secret code.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!codeInput.trim()) {
      setAuthError('Please enter your secret code.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await loginDevCode(codeInput.trim());
      setCodeInput('');
      onSessionChange({
        ...session,
        authenticated: true,
        expiresAt: res.expiresAt,
        needsSetup: false,
      });
    } catch (err) {
      const typed = err as Error & { retryAfterSeconds?: number; needsSetup?: boolean };
      if (typed.needsSetup) {
        onSessionChange({ ...session, needsSetup: true });
      }
      if (typeof typed.retryAfterSeconds === 'number') {
        setLockoutSeconds(typed.retryAfterSeconds);
      }
      setAuthError(typed.message || 'Verification failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    setManagerError(null);
    try {
      await logoutDevSession();
      if (firebaseUser) {
        await signOutFirebaseUser().catch(() => {});
      }
      onSessionChange({ ...session, authenticated: false, expiresAt: null });
      await onRefreshWorks(false);
      onClose();
    } catch (err) {
      setManagerError(err instanceof Error ? err.message : 'Logout failed.');
    }
  };

  const handleConnectGoogle = async () => {
    setManagerError(null);
    setGoogleBusy(true);
    try {
      await signInDeveloperWithGoogle();
      await onRefreshWorks(true);
    } catch (err) {
      setManagerError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleSeedStarterWorks = async () => {
    setManagerError(null);
    setManagerSuccess(null);
    setSeedingBusy(true);
    try {
      const seeded = await seedStarterWorksOnServer(buildStarterWorksSeed());
      onWorksUpdated(seeded);
      setManagerSuccess('Existing portfolio works migrated to database.');
    } catch (err) {
      setManagerError(err instanceof Error ? err.message : 'Migration failed.');
    } finally {
      setSeedingBusy(false);
    }
  };

  const openAddForm = () => {
    setManagerError(null);
    setManagerSuccess(null);
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      sortOrder: works.length,
    });
    clearUploadQueue();
    setEditorMode('form');
  };

  const openEditForm = (work: ManagedWork) => {
    setManagerError(null);
    setManagerSuccess(null);
    setEditingId(work.id);
    setForm({
      id: work.id,
      titleEn: work.titleEn,
      titleId: work.titleId,
      descriptionEn: work.descriptionEn,
      descriptionId: work.descriptionId,
      summaryEn: work.summaryEn,
      summaryId: work.summaryId,
      category: work.category,
      year: work.year,
      thumbnail: work.thumbnail,
      images: [...work.images],
      deliverables: [...work.deliverables],
      deliverablesId: [...work.deliverablesId],
      clientPlaceholder: work.clientPlaceholder,
      clientPlaceholderId: work.clientPlaceholderId,
      status: work.status,
      sortOrder: work.sortOrder,
    });
    clearUploadQueue();
    setEditorMode('form');
  };

  const handleThumbnailFiles = useCallback((files: File[]) => {
    const file = files[0];
    if (!file) return;
    setManagerError(null);

    const previewUrl = URL.createObjectURL(file);
    const itemId = `thumb-${Date.now()}-${Math.random()}`;
    setUploadQueue((prev) => {
      // Cancel/remove any unstarted/errored previous thumbnail queue item cleanly
      const filtered = prev.filter((q) => {
        if (q.purpose === 'thumbnail' && q.status !== 'uploading') {
          if (q.previewUrl.startsWith('blob:')) URL.revokeObjectURL(q.previewUrl);
          return false;
        }
        return true;
      });
      return [
        ...filtered,
        {
          id: itemId,
          purpose: 'thumbnail',
          file,
          name: file.name,
          previewUrl,
          progress: 0,
          status: 'queued',
        },
      ];
    });
  }, []);

  const handleGalleryFiles = useCallback(
    (files: File[]) => {
      setManagerError(null);
      const pendingGalleryCount = uploadQueue.filter((q) => q.purpose === 'gallery').length;
      const remainingSlots = Math.max(0, 12 - (form.images.length + pendingGalleryCount));
      const batch = files.slice(0, remainingSlots);
      if (batch.length < files.length) {
        setManagerError('Maximum 12 full-width images per work.');
      }
      if (batch.length === 0) return;

      const queuedItems: UploadQueueItem[] = batch.map((file, idx) => ({
        id: `gallery-${Date.now()}-${idx}-${Math.random()}`,
        purpose: 'gallery',
        file,
        name: file.name,
        previewUrl: URL.createObjectURL(file),
        progress: 0,
        status: 'queued',
      }));
      setUploadQueue((prev) => [...prev, ...queuedItems]);
    },
    [form.images.length, uploadQueue]
  );

  const handleRetryUpload = (itemId: string) => {
    setManagerError(null);
    setUploadQueue((prev) =>
      prev.map((q) =>
        q.id === itemId ? { ...q, status: 'queued', progress: 0, error: undefined } : q
      )
    );
  };

  const handleDismissUpload = (itemId: string) => {
    setUploadQueue((prev) => {
      const target = prev.find((q) => q.id === itemId);
      if (target?.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((q) => q.id !== itemId);
    });
  };

  const handleMoveGalleryImage = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= form.images.length) return;
    setForm((prev) => {
      const next = [...prev.images];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item!);
      return { ...prev, images: next };
    });
  };

  const handleRemoveGalleryImage = (index: number) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  const handleSaveWork = async (e: React.FormEvent) => {
    e.preventDefault();
    setManagerError(null);
    setManagerSuccess(null);

    if (!form.titleEn.trim()) {
      setManagerError('English title is required.');
      return;
    }
    if (!form.descriptionEn.trim()) {
      setManagerError('English description is required.');
      return;
    }
    if (!/^\d{4}$/.test(form.year.trim())) {
      setManagerError('Year must be a 4-digit year (e.g. 2026).');
      return;
    }
    if (!form.thumbnail.trim()) {
      setManagerError('Please upload a thumbnail image.');
      return;
    }
    if (!isFirebaseAuthorized) {
      setManagerError('Please authorize Google database access above before saving.');
      return;
    }

    setSavingWork(true);
    try {
      const payload: ManagedWorkInput = {
        ...form,
        titleEn: form.titleEn.trim(),
        titleId: form.titleId.trim(),
        descriptionEn: form.descriptionEn.trim(),
        descriptionId: form.descriptionId.trim(),
        summaryEn: form.descriptionEn.trim().slice(0, 500),
        summaryId: form.descriptionId.trim().slice(0, 500),
        year: form.year.trim(),
        images: form.images.length > 0 ? form.images : [form.thumbnail],
      };

      if (editingId) {
        const updated = await updateWorkOnServer(editingId, payload);
        onWorksUpdated(works.map((w) => (w.id === editingId ? updated : w)));
        setManagerSuccess('Portfolio work updated.');
      } else {
        const created = await createWorkOnServer(payload);
        onWorksUpdated([...works, created]);
        setManagerSuccess('New portfolio work created.');
      }
      setEditorMode('list');
      setEditingId(null);
    } catch (err) {
      setManagerError(err instanceof Error ? err.message : 'Failed to save work.');
    } finally {
      setSavingWork(false);
    }
  };

  const handleToggleStatus = async (work: ManagedWork) => {
    if (!isFirebaseAuthorized) {
      setManagerError('Please connect your Google admin account first.');
      return;
    }
    setManagerError(null);
    setStatusBusyId(work.id);
    const nextStatus: WorkStatus = work.status === 'published' ? 'draft' : 'published';
    try {
      const updated = await updateWorkOnServer(work.id, {
        ...work,
        status: nextStatus,
      });
      onWorksUpdated(works.map((w) => (w.id === work.id ? updated : w)));
    } catch (err) {
      setManagerError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setStatusBusyId(null);
    }
  };

  const handleReorder = async (index: number, delta: -1 | 1) => {
    if (!isFirebaseAuthorized) {
      setManagerError('Please connect your Google admin account first.');
      return;
    }
    const target = index + delta;
    if (target < 0 || target >= works.length) return;
    const reordered = [...works];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved!);
    const withOrder = reordered.map((w, i) => ({ ...w, sortOrder: i }));

    const prevWorks = works;
    onWorksUpdated(withOrder);
    setReorderingBusy(true);
    setManagerError(null);
    try {
      await reorderWorksOnServer(withOrder.map((w) => w.id));
    } catch (err) {
      onWorksUpdated(prevWorks);
      setManagerError(err instanceof Error ? err.message : 'Failed to reorder works.');
    } finally {
      setReorderingBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteWork) return;
    if (!isFirebaseAuthorized) {
      setManagerError('Please connect your Google admin account first.');
      return;
    }
    setDeleteBusy(true);
    setManagerError(null);
    try {
      await deleteWorkOnServer(confirmDeleteWork.id);
      const remaining = works
        .filter((w) => w.id !== confirmDeleteWork.id)
        .map((w, idx) => ({ ...w, sortOrder: idx }));
      onWorksUpdated(remaining);
      if (remaining.length > 0) {
        void reorderWorksOnServer(remaining.map((w) => w.id)).catch(() => {});
      }
      setConfirmDeleteWork(null);
      setManagerSuccess('Portfolio work deleted.');
    } catch (err) {
      setManagerError(err instanceof Error ? err.message : 'Failed to delete work.');
    } finally {
      setDeleteBusy(false);
    }
  };

  if (!isOpen) return null;

  const expiresLabel = session.expiresAt
    ? new Date(session.expiresAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dev-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 backdrop-blur-md"
      style={{ backgroundColor: 'var(--backdrop-scrim)' }}
    >
      <div
        className={`rounded-[28px] w-full ${
          session.authenticated ? 'max-w-4xl max-h-[92vh]' : 'max-w-md'
        } flex flex-col shadow-2xl overflow-hidden theme-surface`}
        style={{
          backgroundColor: 'var(--bg-page)',
          color: 'var(--text-primary)',
          border: '1px solid var(--accent-border)',
        }}
      >
        {/* Modal Header */}
        <div
          className="px-5 py-4 sm:px-7 flex items-center justify-between gap-3 shrink-0"
          style={{ borderBottom: '1px solid var(--border-subtle)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-text)',
                border: '1px solid var(--accent-border)',
              }}
            >
              <Lock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div
                className="type-label uppercase tracking-[0.1em]"
                style={{ color: 'var(--accent-text)' }}
              >
                {session.authenticated ? 'Developer Mode Active' : 'Restricted Access'}
              </div>
              <h3
                id="dev-modal-title"
                className="type-h4 truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                {session.authenticated
                  ? editorMode === 'form'
                    ? editingId
                      ? 'Edit Portfolio Work'
                      : 'Add Portfolio Work'
                    : 'Manage Portfolio Works'
                  : session.needsSetup
                    ? 'Set Developer Secret Code'
                    : 'Enter Secret Code'}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {session.authenticated && (
              <GlowButton
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-full type-caption font-semibold"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </GlowButton>
            )}
            <GlowButton
              type="button"
              onClick={onClose}
              aria-label="Close developer dialog"
              className="w-10 h-10 rounded-full inline-flex items-center justify-center"
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <X className="w-5 h-5" />
            </GlowButton>
          </div>
        </div>

        {/* Unauthenticated: Secret Code Prompt or First-Run Setup */}
        {!session.authenticated ? (
          <form
            onSubmit={session.needsSetup ? handleSetupSubmit : handleLoginSubmit}
            className="p-5 sm:p-7 space-y-5"
          >
            <p className="type-caption" style={{ color: 'var(--text-secondary)' }}>
              {session.needsSetup
                ? 'No DEV_ACCESS_CODE environment secret is set yet. Create a developer passcode (min 6 characters) to lock this workspace.'
                : 'Enter the server-configured secret code to unlock portfolio management. Limited to 5 attempts per 15 minutes.'}
            </p>

            {authError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl flex items-start gap-2.5 type-caption"
                style={{
                  backgroundColor: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.4)',
                  color: '#fca5a5',
                }}
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <div>{authError}</div>
                  {lockoutSeconds > 0 && (
                    <div className="mt-1 font-semibold tabular-nums">
                      Retry available in {Math.floor(lockoutSeconds / 60)}m{' '}
                      {String(lockoutSeconds % 60).padStart(2, '0')}s
                    </div>
                  )}
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="dev-secret-input"
                className="block type-caption font-semibold mb-2"
                style={{ color: 'var(--text-primary)' }}
              >
                {session.needsSetup ? 'New Secret Code' : 'Secret Code'}
              </label>
              <div className="relative">
                <input
                  id="dev-secret-input"
                  type={showCode ? 'text' : 'password'}
                  autoComplete="current-password"
                  autoFocus
                  value={codeInput}
                  disabled={authLoading || lockoutSeconds > 0}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 pr-12 rounded-xl type-input"
                  style={{
                    backgroundColor: 'var(--bg-section-alt)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border-subtle)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowCode((s) => !s)}
                  aria-label={showCode ? 'Hide code' : 'Show code'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg inline-flex items-center justify-center"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {session.needsSetup && (
              <div>
                <label
                  htmlFor="dev-secret-confirm"
                  className="block type-caption font-semibold mb-2"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Confirm Secret Code
                </label>
                <input
                  id="dev-secret-confirm"
                  type={showCode ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmCodeInput}
                  disabled={authLoading}
                  onChange={(e) => setConfirmCodeInput(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 rounded-xl type-input"
                  style={{
                    backgroundColor: 'var(--bg-section-alt)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border-subtle)',
                  }}
                />
              </div>
            )}

            <GlowButton
              type="submit"
              disabled={authLoading || lockoutSeconds > 0}
              className="w-full min-h-[48px] rounded-full type-button inline-flex items-center justify-center gap-2 disabled:opacity-60"
              style={{
                backgroundColor: 'var(--accent-bg)',
                color: 'var(--accent-on-bg)',
              }}
            >
              {authLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{session.needsSetup ? 'Save & Unlock' : 'Unlock Developer Mode'}</span>
            </GlowButton>
          </form>
        ) : (
          /* Authenticated Developer Workspace */
          <div className="p-5 sm:p-7 overflow-y-auto space-y-5 flex-1">
            {/* Session & Database Authorization Strip */}
            <div
              className="p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3"
              style={{
                backgroundColor: 'var(--bg-section-alt)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div className="space-y-0.5 type-caption">
                <div className="flex items-center gap-2 font-semibold" style={{ color: 'var(--text-primary)' }}>
                  <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                  <span>
                    httpOnly Session{expiresLabel ? ` · expires ${expiresLabel}` : ''}
                  </span>
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  {isFirebaseAuthorized
                    ? `Database authorized (${firebaseUser?.email})`
                    : `Connect ${ADMIN_EMAIL} to enable database writes`}
                  {' · '}
                  {session.cloudinaryEnabled
                    ? 'Cloudinary Signed Direct WebP'
                    : `Cloudinary Missing (${(session.missingCloudinaryEnv || ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']).join(', ')})`}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!isFirebaseAuthorized && (
                  <GlowButton
                    type="button"
                    disabled={googleBusy}
                    onClick={handleConnectGoogle}
                    className="inline-flex items-center gap-2 px-4 min-h-[40px] rounded-full type-caption font-bold"
                    style={{
                      backgroundColor: 'var(--accent-bg)',
                      color: 'var(--accent-on-bg)',
                    }}
                  >
                    {googleBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Database className="w-4 h-4" />
                    )}
                    <span>Connect Admin Google</span>
                  </GlowButton>
                )}

                {isFirebaseAuthorized && works.length === 0 && (
                  <GlowButton
                    type="button"
                    disabled={seedingBusy}
                    onClick={handleSeedStarterWorks}
                    className="inline-flex items-center gap-2 px-4 min-h-[40px] rounded-full type-caption font-bold"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--accent-text)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    {seedingBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Migrate 6 Existing Works</span>
                  </GlowButton>
                )}
              </div>
            </div>

            {managerError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl flex items-center gap-2.5 type-caption"
                style={{
                  backgroundColor: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.4)',
                  color: '#fca5a5',
                }}
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{managerError}</span>
              </div>
            )}

            {managerSuccess && (
              <div
                role="status"
                className="p-3.5 rounded-xl flex items-center gap-2.5 type-caption"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  border: '1px solid var(--accent-border)',
                  color: 'var(--accent-text)',
                }}
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>{managerSuccess}</span>
              </div>
            )}

            {/* Delete Confirmation Prompt */}
            {confirmDeleteWork && (
              <div
                className="p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{
                  backgroundColor: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.45)',
                }}
              >
                <div className="type-caption" style={{ color: 'var(--text-primary)' }}>
                  Delete <strong>{confirmDeleteWork.titleEn}</strong>? This permanently removes it from the portfolio database.
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={deleteBusy}
                    onClick={() => setConfirmDeleteWork(null)}
                    className="px-4 min-h-[40px] rounded-full type-caption font-semibold"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={deleteBusy}
                    onClick={handleConfirmDelete}
                    className="px-4 min-h-[40px] rounded-full type-caption font-bold inline-flex items-center gap-1.5"
                    style={{
                      backgroundColor: '#dc2626',
                      color: '#ffffff',
                    }}
                  >
                    {deleteBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Confirm Delete</span>
                  </button>
                </div>
              </div>
            )}

            {editorMode === 'list' ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="type-caption" style={{ color: 'var(--text-secondary)' }}>
                    {works.length} {works.length === 1 ? 'work' : 'works'} in database
                    {reorderingBusy ? ' · saving order…' : ''}
                  </span>
                  <GlowButton
                    type="button"
                    disabled={!isFirebaseAuthorized}
                    onClick={openAddForm}
                    className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-full type-button disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--accent-bg)',
                      color: 'var(--accent-on-bg)',
                    }}
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Work</span>
                  </GlowButton>
                </div>

                {works.length === 0 ? (
                  <div
                    className="p-8 rounded-2xl text-center space-y-2"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <ImagePlus
                      className="w-8 h-8 mx-auto"
                      style={{ color: 'var(--accent-text)' }}
                    />
                    <p className="type-body font-semibold">No portfolio works in database yet.</p>
                    <p className="type-caption" style={{ color: 'var(--text-secondary)' }}>
                      Click &ldquo;Migrate 6 Existing Works&rdquo; above or &ldquo;Add Work&rdquo; to publish your first entry.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {works.map((work, index) => (
                      <div
                        key={work.id}
                        className="p-3.5 sm:p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <img
                            src={work.thumbnail}
                            alt={work.titleEn}
                            className="w-16 h-12 rounded-xl object-cover shrink-0"
                            style={{ backgroundColor: 'var(--bg-section-alt)' }}
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="type-body font-bold truncate"
                                style={{ color: 'var(--text-primary)' }}
                              >
                                {work.titleEn}
                              </span>
                              <span
                                className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide"
                                style={
                                  work.status === 'published'
                                    ? {
                                        backgroundColor: 'var(--accent-soft)',
                                        color: 'var(--accent-text)',
                                        border: '1px solid var(--accent-border)',
                                      }
                                    : {
                                        backgroundColor: 'var(--bg-section-alt)',
                                        color: 'var(--text-secondary)',
                                        border: '1px solid var(--border-subtle)',
                                      }
                                }
                              >
                                {work.status}
                              </span>
                            </div>
                            <div
                              className="type-caption mt-0.5"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              {work.category === 'Logo Design' ? 'Logo' : work.category} ·{' '}
                              {work.year} · {work.images.length} full-width{' '}
                              {work.images.length === 1 ? 'image' : 'images'}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={index === 0 || reorderingBusy || !isFirebaseAuthorized}
                            onClick={() => handleReorder(index, -1)}
                            aria-label={`Move ${work.titleEn} up`}
                            className="w-9 h-9 rounded-xl inline-flex items-center justify-center disabled:opacity-35"
                            style={{
                              backgroundColor: 'var(--bg-section-alt)',
                              border: '1px solid var(--border-subtle)',
                            }}
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={
                              index === works.length - 1 ||
                              reorderingBusy ||
                              !isFirebaseAuthorized
                            }
                            onClick={() => handleReorder(index, 1)}
                            aria-label={`Move ${work.titleEn} down`}
                            className="w-9 h-9 rounded-xl inline-flex items-center justify-center disabled:opacity-35"
                            style={{
                              backgroundColor: 'var(--bg-section-alt)',
                              border: '1px solid var(--border-subtle)',
                            }}
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={statusBusyId === work.id || !isFirebaseAuthorized}
                            onClick={() => handleToggleStatus(work)}
                            className="px-3 h-9 rounded-xl type-caption font-semibold disabled:opacity-50"
                            style={{
                              backgroundColor: 'var(--bg-section-alt)',
                              color: 'var(--text-primary)',
                              border: '1px solid var(--border-subtle)',
                            }}
                          >
                            {statusBusyId === work.id
                              ? 'Saving…'
                              : work.status === 'published'
                                ? 'Set Draft'
                                : 'Publish'}
                          </button>
                          <button
                            type="button"
                            disabled={!isFirebaseAuthorized}
                            onClick={() => openEditForm(work)}
                            aria-label={`Edit ${work.titleEn}`}
                            className="w-9 h-9 rounded-xl inline-flex items-center justify-center disabled:opacity-40"
                            style={{
                              backgroundColor: 'var(--bg-section-alt)',
                              color: 'var(--accent-text)',
                              border: '1px solid var(--border-subtle)',
                            }}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={!isFirebaseAuthorized}
                            onClick={() => setConfirmDeleteWork(work)}
                            aria-label={`Delete ${work.titleEn}`}
                            className="w-9 h-9 rounded-xl inline-flex items-center justify-center disabled:opacity-40"
                            style={{
                              backgroundColor: 'rgba(239, 68, 68, 0.1)',
                              color: '#fca5a5',
                              border: '1px solid rgba(239, 68, 68, 0.35)',
                            }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* Add / Edit Form */
              <form onSubmit={handleSaveWork} className="space-y-5">
                <button
                  type="button"
                  onClick={() => setEditorMode('list')}
                  className="inline-flex items-center gap-1.5 type-caption font-semibold"
                  style={{ color: 'var(--accent-text)' }}
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to works list</span>
                </button>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block type-caption font-semibold mb-1.5">
                      Title (EN) *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={140}
                      value={form.titleEn}
                      onChange={(e) => setForm({ ...form, titleEn: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl type-input"
                      style={{
                        backgroundColor: 'var(--bg-section-alt)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    />
                  </div>
                  <div>
                    <label className="block type-caption font-semibold mb-1.5">
                      Title (ID — optional, falls back to EN)
                    </label>
                    <input
                      type="text"
                      maxLength={140}
                      value={form.titleId}
                      onChange={(e) => setForm({ ...form, titleId: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl type-input"
                      style={{
                        backgroundColor: 'var(--bg-section-alt)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block type-caption font-semibold mb-1.5">
                      Description (EN) *
                    </label>
                    <textarea
                      required
                      rows={4}
                      maxLength={4000}
                      value={form.descriptionEn}
                      onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl type-input"
                      style={{
                        backgroundColor: 'var(--bg-section-alt)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    />
                  </div>
                  <div>
                    <label className="block type-caption font-semibold mb-1.5">
                      Description (ID — optional, falls back to EN)
                    </label>
                    <textarea
                      rows={4}
                      maxLength={4000}
                      value={form.descriptionId}
                      onChange={(e) => setForm({ ...form, descriptionId: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl type-input"
                      style={{
                        backgroundColor: 'var(--bg-section-alt)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block type-caption font-semibold mb-1.5">Category</label>
                    <select
                      value={form.category}
                      onChange={(e) =>
                        setForm({ ...form, category: e.target.value as WorkCategory })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl type-input"
                      style={{
                        backgroundColor: 'var(--bg-section-alt)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      {CATEGORY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block type-caption font-semibold mb-1.5">Year</label>
                    <input
                      type="text"
                      required
                      maxLength={4}
                      pattern="\d{4}"
                      value={form.year}
                      onChange={(e) => setForm({ ...form, year: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl type-input tabular-nums"
                      style={{
                        backgroundColor: 'var(--bg-section-alt)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    />
                  </div>

                  <div>
                    <label className="block type-caption font-semibold mb-1.5">Visibility</label>
                    <select
                      value={form.status}
                      onChange={(e) =>
                        setForm({ ...form, status: e.target.value as WorkStatus })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl type-input"
                      style={{
                        backgroundColor: 'var(--bg-section-alt)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                    </select>
                  </div>
                </div>

                {/* Thumbnail Drag & Drop Upload */}
                <div className="space-y-2.5">
                  <label className="block type-caption font-semibold">
                    Thumbnail Image * (direct signed Cloudinary WebP)
                  </label>
                  <DropImageZone
                    label="Drop thumbnail here or click to browse"
                    hint="JPG, PNG, or WebP · Max 10 MB"
                    onFiles={handleThumbnailFiles}
                  />

                  {uploadQueue
                    .filter((item) => item.purpose === 'thumbnail')
                    .map((item) => (
                      <div
                        key={item.id}
                        className="p-3 rounded-xl space-y-2"
                        style={{
                          backgroundColor: 'var(--bg-section-alt)',
                          border: item.error
                            ? '1px solid rgba(239, 68, 68, 0.45)'
                            : '1px solid var(--border-subtle)',
                        }}
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={item.previewUrl}
                            alt="Thumbnail upload preview"
                            className="w-12 h-12 rounded-lg object-cover shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="type-caption truncate">{item.name}</div>
                            <div className="mt-1.5 h-2 rounded-full overflow-hidden bg-black/25">
                              <div
                                className="h-full transition-all"
                                style={{
                                  width: item.error ? '100%' : `${item.progress}%`,
                                  backgroundColor: item.error ? '#ef4444' : 'var(--accent-bg)',
                                }}
                              />
                            </div>
                          </div>
                          <span className="type-caption tabular-nums font-bold shrink-0">
                            {item.error
                              ? 'Failed'
                              : item.status === 'queued'
                                ? 'Queued'
                                : `${item.progress}%`}
                          </span>
                        </div>
                        {item.error && (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <span className="type-caption text-red-300">{item.error}</span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleRetryUpload(item.id)}
                                className="inline-flex items-center gap-1 px-3 h-8 rounded-lg type-caption font-semibold"
                                style={{
                                  backgroundColor: 'var(--accent-soft)',
                                  color: 'var(--accent-text)',
                                  border: '1px solid var(--accent-border)',
                                }}
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Retry</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDismissUpload(item.id)}
                                className="px-2.5 h-8 rounded-lg type-caption"
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}

                  {form.thumbnail &&
                    !uploadQueue.some((q) => q.purpose === 'thumbnail') && (
                      <div
                        className="p-2.5 rounded-xl flex items-center justify-between gap-3"
                        style={{
                          backgroundColor: 'var(--bg-section-alt)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={form.thumbnail}
                            alt="Current thumbnail"
                            className="w-16 h-12 rounded-lg object-cover shrink-0"
                          />
                          <span
                            className="type-caption truncate"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {form.thumbnail}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, thumbnail: '' })}
                          className="px-3 h-8 rounded-lg type-caption"
                          style={{ color: '#fca5a5' }}
                        >
                          Remove
                        </button>
                      </div>
                    )}
                </div>

                {/* Full-Width Portfolio Images (Several) */}
                <div className="space-y-2.5">
                  <label className="block type-caption font-semibold">
                    Full-Width Portfolio Images ({form.images.length}/12 · direct signed Cloudinary WebP)
                  </label>
                  <DropImageZone
                    multiple
                    disabled={
                      form.images.length +
                        uploadQueue.filter((q) => q.purpose === 'gallery').length >=
                      12
                    }
                    label="Drop one or several portfolio images here"
                    hint="JPG, PNG, or WebP · Max 10 MB each · Uploaded one by one"
                    onFiles={handleGalleryFiles}
                  />

                  {uploadQueue
                    .filter((item) => item.purpose === 'gallery')
                    .map((item) => (
                      <div
                        key={item.id}
                        className="p-3 rounded-xl space-y-2"
                        style={{
                          backgroundColor: 'var(--bg-section-alt)',
                          border: item.error
                            ? '1px solid rgba(239, 68, 68, 0.45)'
                            : '1px solid var(--border-subtle)',
                        }}
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={item.previewUrl}
                            alt={item.name}
                            className="w-14 h-10 rounded-lg object-cover shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="type-caption truncate">{item.name}</div>
                            <div className="mt-1 h-2 rounded-full overflow-hidden bg-black/25">
                              <div
                                className="h-full transition-all"
                                style={{
                                  width: item.error ? '100%' : `${item.progress}%`,
                                  backgroundColor: item.error ? '#ef4444' : 'var(--accent-bg)',
                                }}
                              />
                            </div>
                          </div>
                          <span className="type-caption tabular-nums font-bold shrink-0">
                            {item.error
                              ? 'Failed'
                              : item.status === 'queued'
                                ? 'Queued'
                                : `${item.progress}%`}
                          </span>
                        </div>
                        {item.error && (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <span className="type-caption text-red-300">{item.error}</span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleRetryUpload(item.id)}
                                className="inline-flex items-center gap-1 px-3 h-8 rounded-lg type-caption font-semibold"
                                style={{
                                  backgroundColor: 'var(--accent-soft)',
                                  color: 'var(--accent-text)',
                                  border: '1px solid var(--accent-border)',
                                }}
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Retry</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDismissUpload(item.id)}
                                className="px-2.5 h-8 rounded-lg type-caption"
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}

                  {form.images.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {form.images.map((imgUrl, idx) => (
                        <div
                          key={`${imgUrl}-${idx}`}
                          className="p-2.5 rounded-xl flex items-center justify-between gap-2.5"
                          style={{
                            backgroundColor: 'var(--bg-section-alt)',
                            border: '1px solid var(--border-subtle)',
                          }}
                        >
                          <img
                            src={imgUrl}
                            alt={`Portfolio slide ${idx + 1}`}
                            className="w-20 h-12 rounded-lg object-cover shrink-0"
                          />
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveGalleryImage(idx, -1)}
                              aria-label="Move image earlier"
                              className="w-8 h-8 rounded-lg inline-flex items-center justify-center disabled:opacity-35"
                              style={{ backgroundColor: 'var(--bg-surface)' }}
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === form.images.length - 1}
                              onClick={() => handleMoveGalleryImage(idx, 1)}
                              aria-label="Move image later"
                              className="w-8 h-8 rounded-lg inline-flex items-center justify-center disabled:opacity-35"
                              style={{ backgroundColor: 'var(--bg-surface)' }}
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveGalleryImage(idx)}
                              aria-label="Remove image"
                              className="w-8 h-8 rounded-lg inline-flex items-center justify-center"
                              style={{ color: '#fca5a5' }}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {uploadQueue.length > 0 && (
                  <p className="type-caption text-right" style={{ color: 'var(--text-secondary)' }}>
                    {uploadQueue.some((q) => q.status === 'error')
                      ? 'Retry or remove failed uploads before saving.'
                      : 'Uploading images sequentially — save unlocks when complete.'}
                  </p>
                )}

                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    disabled={savingWork}
                    onClick={() => {
                      clearUploadQueue();
                      setEditorMode('list');
                    }}
                    className="px-5 min-h-[44px] rounded-full type-button"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    Cancel
                  </button>
                  <GlowButton
                    type="submit"
                    disabled={savingWork || uploadQueue.length > 0 || !form.thumbnail.trim()}
                    className="px-6 min-h-[44px] rounded-full type-button inline-flex items-center gap-2 disabled:opacity-60"
                    style={{
                      backgroundColor: 'var(--accent-bg)',
                      color: 'var(--accent-on-bg)',
                    }}
                  >
                    {savingWork && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{editingId ? 'Save Changes' : 'Create Work'}</span>
                  </GlowButton>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
