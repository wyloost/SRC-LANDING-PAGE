import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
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
import {
  createWorkOnServer,
  deleteWorkOnServer,
  loginDevCode,
  logoutDevSession,
  reorderWorksOnServer,
  setupDevCode,
  updateVisibilitySettings,
  updateWorkOnServer,
  uploadWorkImage,
  type DevSessionState,
  type ManagedWork,
  type ManagedWorkInput,
  type VisibilitySettings,
  type WorkCategory,
  type WorkStatus,
} from '../lib/worksApi';
import { GlowButton } from './GlowCard';
import { Modal } from './Modal';

interface DeveloperModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: DevSessionState;
  onSessionChange: (next: DevSessionState) => void;
  works: ManagedWork[];
  onWorksUpdated: (nextWorks: ManagedWork[]) => void;
  onRefreshWorks: () => Promise<void>;
  visibility: VisibilitySettings;
  onVisibilityChange: (next: VisibilitySettings) => void;
  onRefreshVisibility?: () => Promise<void>;
  onUploadActivityChange?: (uploading: boolean) => void;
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

const VISIBILITY_ITEMS: Array<{
  key: keyof VisibilitySettings;
  label: string;
  description: string;
}> = [
  {
    key: 'services',
    label: 'Services',
    description:
      'Controls visibility of the Services section, navbar/drawer/footer links, and buttons scrolling to it.',
  },
  {
    key: 'projects',
    label: 'Projects',
    description:
      'Controls visibility of the Projects section, navbar/drawer/footer links, and "Explore My Work" button. Automatically hidden when every work is Hidden.',
  },
  {
    key: 'process',
    label: 'Process',
    description:
      'Controls visibility of the Process section, navbar/drawer/footer links, and buttons scrolling to it.',
  },
  {
    key: 'estimatedBudget',
    label: 'Estimated Budget',
    description:
      'Controls the "Transparent Brand Design Packages" pricing section (Starter, Growth, and Premium cards).',
  },
];

export function DeveloperModal({
  isOpen,
  onClose,
  session,
  onSessionChange,
  works,
  onWorksUpdated,
  onRefreshWorks,
  visibility,
  onVisibilityChange,
  onRefreshVisibility,
  onUploadActivityChange,
}: DeveloperModalProps) {
  const [activeTab, setActiveTab] = useState<'works' | 'visibility'>('works');
  const [codeInput, setCodeInput] = useState('');
  const [confirmCodeInput, setConfirmCodeInput] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [lockoutSeconds, setLockoutSeconds] = useState<number>(0);

  const [managerError, setManagerError] = useState<string | null>(null);
  const [managerSuccess, setManagerSuccess] = useState<string | null>(null);
  const [reorderingBusy, setReorderingBusy] = useState(false);
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);

  const [savingVisibilityKey, setSavingVisibilityKey] = useState<keyof VisibilitySettings | null>(
    null
  );
  const [visibilityError, setVisibilityError] = useState<string | null>(null);
  const [visibilitySuccess, setVisibilitySuccess] = useState<string | null>(null);

  const [confirmDeleteWork, setConfirmDeleteWork] = useState<ManagedWork | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [editorMode, setEditorMode] = useState<'list' | 'form'>('list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ManagedWorkInput>(EMPTY_FORM);
  const [savingWork, setSavingWork] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const activeUploadIdRef = useRef<string | null>(null);
  const queueEpochRef = useRef<number>(0);
  const initialFormSnapshotRef = useRef<string>(JSON.stringify(EMPTY_FORM));
  const wasAuthenticatedRef = useRef<boolean>(session.authenticated);
  const explicitLogoutRef = useRef<boolean>(false);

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

  // Notify parent when files are queued/uploading so session never expires mid-upload
  const hasActiveUpload = uploadQueue.some(
    (item) => item.status === 'uploading' || item.status === 'queued'
  );
  useEffect(() => {
    onUploadActivityChange?.(hasActiveUpload);
  }, [hasActiveUpload, onUploadActivityChange]);

  const handlePossibleSessionExpiry = useCallback(
    (err: unknown): boolean => {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? (err as { status?: unknown }).status
          : undefined;
      if (status === 401) {
        setAuthError('Session expired. Enter your secret code to continue.');
        onSessionChange({
          ...session,
          authenticated: false,
          expiresAt: null,
        });
        return true;
      }
      return false;
    },
    [onSessionChange, session]
  );

  // Countdown timer for 15-minute lockout feedback
  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const id = window.setInterval(() => {
      setLockoutSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [lockoutSeconds]);

  const hasUnsavedFormChanges =
    session.authenticated &&
    editorMode === 'form' &&
    JSON.stringify(form) !== initialFormSnapshotRef.current;

  const handleRequestClose = useCallback(() => {
    if (session.authenticated && (hasUnsavedFormChanges || hasActiveUpload)) {
      setConfirmDiscardOpen(true);
      return;
    }
    onClose();
  }, [session.authenticated, hasUnsavedFormChanges, hasActiveUpload, onClose]);

  const handleDiscardAndClose = useCallback(() => {
    setConfirmDiscardOpen(false);
    clearUploadQueue();
    setEditorMode('list');
    setEditingId(null);
    setForm(EMPTY_FORM);
    initialFormSnapshotRef.current = JSON.stringify(EMPTY_FORM);
    onClose();
  }, [clearUploadQueue, onClose]);

  // Clear transient modal banners when closing, while preserving any unsaved work form
  useEffect(() => {
    if (!isOpen) {
      setManagerError(null);
      setManagerSuccess(null);
      setVisibilityError(null);
      setVisibilitySuccess(null);
      setConfirmDeleteWork(null);
      setConfirmDiscardOpen(false);
      if (!hasActiveUpload) {
        clearUploadQueue();
      }
    }
  }, [isOpen, hasActiveUpload, clearUploadQueue]);

  // Fetch all works (including drafts) and current visibility settings once authenticated via httpOnly session
  useEffect(() => {
    if (isOpen && session.authenticated) {
      void onRefreshWorks();
      void onRefreshVisibility?.();
    }
  }, [isOpen, session.authenticated, onRefreshWorks, onRefreshVisibility]);

  // Preserve unsaved form on automatic expiry; only show expiry prompt notice when locked unexpectedly
  useEffect(() => {
    if (wasAuthenticatedRef.current && !session.authenticated) {
      setConfirmDeleteWork(null);
      setConfirmDiscardOpen(false);
      if (!explicitLogoutRef.current) {
        setAuthError('Session expired. Enter your secret code to continue.');
      }
      explicitLogoutRef.current = false;
    } else if (!wasAuthenticatedRef.current && session.authenticated) {
      explicitLogoutRef.current = false;
      setAuthError(null);
    }
    wasAuthenticatedRef.current = session.authenticated;
  }, [session.authenticated]);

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
        handlePossibleSessionExpiry(err);
      } finally {
        if (activeUploadIdRef.current === nextItem.id) {
          activeUploadIdRef.current = null;
        }
      }
    })();
  }, [uploadQueue, handlePossibleSessionExpiry]);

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
      await onRefreshWorks();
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
      await onRefreshWorks();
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
    explicitLogoutRef.current = true;
    try {
      await logoutDevSession();
      setConfirmDiscardOpen(false);
      setEditorMode('list');
      setEditingId(null);
      setForm(EMPTY_FORM);
      initialFormSnapshotRef.current = JSON.stringify(EMPTY_FORM);
      setConfirmDeleteWork(null);
      clearUploadQueue();
      setAuthError(null);
      setManagerSuccess(null);
      setVisibilityError(null);
      setVisibilitySuccess(null);
      setActiveTab('works');
      onSessionChange({ ...session, authenticated: false, expiresAt: null });
      await onRefreshWorks();
      onClose();
    } catch (err) {
      explicitLogoutRef.current = false;
      setManagerError(err instanceof Error ? err.message : 'Logout failed.');
    }
  };

  const handleToggleVisibility = async (key: keyof VisibilitySettings) => {
    if (savingVisibilityKey !== null) return;
    setVisibilityError(null);
    setVisibilitySuccess(null);
    setSavingVisibilityKey(key);

    const nextSettings: VisibilitySettings = {
      ...visibility,
      [key]: !visibility[key],
    };
    const itemMeta = VISIBILITY_ITEMS.find((item) => item.key === key);

    try {
      const saved = await updateVisibilitySettings(nextSettings);
      onVisibilityChange(saved);
      setVisibilitySuccess(
        `${itemMeta?.label || 'Setting'} is now ${saved[key] ? 'Shown' : 'Hidden'}.`
      );
    } catch (err) {
      if (!handlePossibleSessionExpiry(err)) {
        setVisibilityError(
          err instanceof Error ? err.message : 'Failed to save visibility setting.'
        );
      }
    } finally {
      setSavingVisibilityKey(null);
    }
  };

  const openAddForm = () => {
    setManagerError(null);
    setManagerSuccess(null);
    setEditingId(null);
    const nextForm: ManagedWorkInput = {
      ...EMPTY_FORM,
      sortOrder: works.length,
    };
    initialFormSnapshotRef.current = JSON.stringify(nextForm);
    setForm(nextForm);
    clearUploadQueue();
    setEditorMode('form');
  };

  const openEditForm = (work: ManagedWork) => {
    setManagerError(null);
    setManagerSuccess(null);
    setEditingId(work.id);
    const nextForm: ManagedWorkInput = {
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
    };
    initialFormSnapshotRef.current = JSON.stringify(nextForm);
    setForm(nextForm);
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
      setForm(EMPTY_FORM);
      initialFormSnapshotRef.current = JSON.stringify(EMPTY_FORM);
      void onRefreshWorks();
    } catch (err) {
      if (!handlePossibleSessionExpiry(err)) {
        setManagerError(err instanceof Error ? err.message : 'Failed to save work.');
      }
    } finally {
      setSavingWork(false);
    }
  };

  const handleToggleStatus = async (work: ManagedWork) => {
    setManagerError(null);
    setStatusBusyId(work.id);
    const nextStatus: WorkStatus = work.status === 'published' ? 'draft' : 'published';
    try {
      const updated = await updateWorkOnServer(work.id, {
        ...work,
        status: nextStatus,
      });
      onWorksUpdated(works.map((w) => (w.id === work.id ? updated : w)));
      void onRefreshWorks();
    } catch (err) {
      if (!handlePossibleSessionExpiry(err)) {
        setManagerError(err instanceof Error ? err.message : 'Failed to update status.');
      }
    } finally {
      setStatusBusyId(null);
    }
  };

  const handleReorder = async (index: number, delta: -1 | 1) => {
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
      void onRefreshWorks();
    } catch (err) {
      onWorksUpdated(prevWorks);
      if (!handlePossibleSessionExpiry(err)) {
        setManagerError(err instanceof Error ? err.message : 'Failed to reorder works.');
      }
    } finally {
      setReorderingBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteWork) return;
    setDeleteBusy(true);
    setManagerError(null);
    try {
      await deleteWorkOnServer(confirmDeleteWork.id);
      const remaining = works
        .filter((w) => w.id !== confirmDeleteWork.id)
        .map((w, idx) => ({ ...w, sortOrder: idx }));
      onWorksUpdated(remaining);
      if (remaining.length > 0) {
        await reorderWorksOnServer(remaining.map((w) => w.id)).catch(() => {});
      }
      setConfirmDeleteWork(null);
      setManagerSuccess('Portfolio work deleted.');
      void onRefreshWorks();
    } catch (err) {
      if (!handlePossibleSessionExpiry(err)) {
        setManagerError(err instanceof Error ? err.message : 'Failed to delete work.');
      }
    } finally {
      setDeleteBusy(false);
    }
  };

  const modalFooter = !session.authenticated ? (
    <div
      className="px-5 py-4 sm:px-7 theme-surface"
      style={{
        backgroundColor: 'var(--bg-section-alt)',
        borderTop: '1px solid var(--border-subtle)',
      }}
    >
      <GlowButton
        type="submit"
        form="dev-auth-form"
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
    </div>
  ) : activeTab === 'visibility' ? undefined : editorMode === 'list' ? (
    <div
      className="px-5 py-4 sm:px-7 flex flex-wrap items-center justify-between gap-3 theme-surface"
      style={{
        backgroundColor: 'var(--bg-section-alt)',
        borderTop: '1px solid var(--border-subtle)',
      }}
    >
      <span className="type-caption" style={{ color: 'var(--text-secondary)' }}>
        {works.length} {works.length === 1 ? 'work' : 'works'} in database
        {reorderingBusy ? ' · saving order…' : ''}
      </span>
      <GlowButton
        type="button"
        onClick={openAddForm}
        className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-full type-button"
        style={{
          backgroundColor: 'var(--accent-bg)',
          color: 'var(--accent-on-bg)',
        }}
      >
        <Plus className="w-4 h-4" />
        <span>Add Work</span>
      </GlowButton>
    </div>
  ) : (
    <div
      className="px-5 py-4 sm:px-7 flex flex-wrap items-center justify-between gap-3 theme-surface"
      style={{
        backgroundColor: 'var(--bg-section-alt)',
        borderTop: '1px solid var(--border-subtle)',
      }}
    >
      <span className="type-caption" style={{ color: 'var(--text-secondary)' }}>
        {uploadQueue.length > 0
          ? uploadQueue.some((q) => q.status === 'error')
            ? 'Retry or remove failed uploads before saving.'
            : 'Uploading images sequentially — save unlocks when complete.'
          : ''}
      </span>
      <div className="flex items-center gap-3 ml-auto">
        <button
          type="button"
          disabled={savingWork}
          onClick={() => {
            clearUploadQueue();
            setEditorMode('list');
            setEditingId(null);
            setForm(EMPTY_FORM);
            initialFormSnapshotRef.current = JSON.stringify(EMPTY_FORM);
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
          form="dev-work-form"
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
    </div>
  );

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleRequestClose}
        size={session.authenticated ? '4xl' : 'md'}
        titleId="dev-modal-title"
        bodyClassName="space-y-5"
        header={
          <div
            className="px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 theme-surface"
            style={{ borderBottom: '1px solid var(--border-subtle)' }}
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
              <div
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0"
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
                    ? activeTab === 'visibility'
                      ? 'Visibility Settings'
                      : editorMode === 'form'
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
                onClick={handleRequestClose}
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
        }
        footer={modalFooter}
      >
        {/* Unauthenticated: Secret Code Prompt or First-Run Setup */}
        {!session.authenticated ? (
          <form
            id="dev-auth-form"
            onSubmit={session.needsSetup ? handleSetupSubmit : handleLoginSubmit}
            className="space-y-5"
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
                  data-autofocus="true"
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
          </form>
        ) : (
          /* Authenticated Developer Workspace */
          <div className="space-y-5">
            {/* Session & Storage Status Strip */}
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
                  <span>Unlocked</span>
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  {session.firestoreEnabled === false
                    ? 'Firestore Admin Unavailable'
                    : 'Firestore Admin Connected'}
                  {' · '}
                  {session.cloudinaryEnabled
                    ? 'Cloudinary Signed Direct WebP'
                    : `Cloudinary Missing (${(session.missingCloudinaryEnv || ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']).join(', ')})`}
                </div>
              </div>
            </div>

            {session.firestoreEnabled === false && (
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
                <span>
                  {session.firestoreError ||
                    'FIREBASE_SERVICE_ACCOUNT environment variable is not configured.'}
                </span>
              </div>
            )}

            {/* Developer Mode Tabs: Portfolio Works | Visibility */}
            <div
              role="tablist"
              aria-label="Developer workspace sections"
              className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl"
              style={{
                backgroundColor: 'var(--bg-section-alt)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <button
                type="button"
                role="tab"
                id="dev-tab-works"
                aria-selected={activeTab === 'works'}
                aria-controls="dev-panel-works"
                onClick={() => {
                  setActiveTab('works');
                  setVisibilityError(null);
                  setVisibilitySuccess(null);
                }}
                className="px-4 min-h-[40px] rounded-xl type-caption font-semibold transition-colors cursor-pointer"
                style={
                  activeTab === 'works'
                    ? {
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent-text)',
                        border: '1px solid var(--accent-border)',
                      }
                    : {
                        backgroundColor: 'transparent',
                        color: 'var(--text-secondary)',
                        border: '1px solid transparent',
                      }
                }
              >
                Portfolio Works
              </button>
              <button
                type="button"
                role="tab"
                id="dev-tab-visibility"
                aria-selected={activeTab === 'visibility'}
                aria-controls="dev-panel-visibility"
                onClick={() => {
                  setActiveTab('visibility');
                  setManagerError(null);
                  setManagerSuccess(null);
                }}
                className="px-4 min-h-[40px] rounded-xl type-caption font-semibold transition-colors cursor-pointer"
                style={
                  activeTab === 'visibility'
                    ? {
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent-text)',
                        border: '1px solid var(--accent-border)',
                      }
                    : {
                        backgroundColor: 'transparent',
                        color: 'var(--text-secondary)',
                        border: '1px solid transparent',
                      }
                }
              >
                Visibility
              </button>
            </div>

            {activeTab === 'visibility' ? (
              <div
                id="dev-panel-visibility"
                role="tabpanel"
                aria-labelledby="dev-tab-visibility"
                className="space-y-4"
              >
                <p className="type-caption" style={{ color: 'var(--text-secondary)' }}>
                  Show or hide page sections across EN and ID on all devices. Hiding a section keeps
                  all content intact and applies immediately without redeploying.
                </p>

                {visibilityError && (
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
                    <span>{visibilityError}</span>
                  </div>
                )}

                {visibilitySuccess && (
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
                    <span>{visibilitySuccess}</span>
                  </div>
                )}

                <div className="space-y-3">
                  {VISIBILITY_ITEMS.map((item) => {
                    const isShown = visibility[item.key];
                    const isSaving = savingVisibilityKey === item.key;
                    const switchDisabled =
                      savingVisibilityKey !== null || session.firestoreEnabled === false;
                    const projectsAutoHidden =
                      item.key === 'projects' &&
                      isShown &&
                      !works.some((w) => w.status === 'published');

                    return (
                      <div
                        key={item.key}
                        className="p-4 sm:p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <div className="space-y-1 min-w-0">
                          <div
                            className="type-body font-bold"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {item.label}
                          </div>
                          <p className="type-caption" style={{ color: 'var(--text-secondary)' }}>
                            {item.description}
                          </p>
                          {projectsAutoHidden && (
                            <p
                              className="type-caption font-medium pt-0.5"
                              style={{ color: 'var(--accent-text)' }}
                            >
                              Currently auto-hidden on the public site because every portfolio work is Hidden.
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                          <span
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide tabular-nums"
                            style={
                              isSaving
                                ? {
                                    backgroundColor: 'var(--bg-section-alt)',
                                    color: 'var(--text-secondary)',
                                    border: '1px solid var(--border-subtle)',
                                  }
                                : isShown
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
                            {isSaving && <Loader2 className="w-3 h-3 animate-spin" />}
                            <span>{isSaving ? 'Saving…' : isShown ? 'Shown' : 'Hidden'}</span>
                          </span>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={isShown}
                            aria-label={`${item.label} — ${isShown ? 'Shown' : 'Hidden'}`}
                            disabled={switchDisabled}
                            onClick={() => void handleToggleVisibility(item.key)}
                            className="relative inline-flex items-center w-[54px] h-[30px] rounded-full p-1 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed shrink-0"
                            style={{
                              backgroundColor: isShown
                                ? 'var(--accent-bg)'
                                : 'var(--bg-section-alt)',
                              border: isShown
                                ? '1px solid var(--accent-border)'
                                : '1px solid var(--border-strong)',
                            }}
                          >
                            <span
                              aria-hidden="true"
                              className="w-[20px] h-[20px] rounded-full transition-transform duration-200 shadow-sm"
                              style={{
                                transform: isShown ? 'translateX(24px)' : 'translateX(0px)',
                                backgroundColor: isShown
                                  ? 'var(--accent-on-bg)'
                                  : 'var(--text-secondary)',
                              }}
                            />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div
                id="dev-panel-works"
                role="tabpanel"
                aria-labelledby="dev-tab-works"
                className="space-y-5"
              >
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

                {editorMode === 'list' ? (
              <div className="space-y-4">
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
                      Click &ldquo;Add Work&rdquo; below to publish your first entry.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {works.map((work, index) => {
                      const isHidden = work.status !== 'published';
                      return (
                        <div
                          key={work.id}
                          className="p-3.5 sm:p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors"
                          style={{
                            backgroundColor: isHidden ? 'var(--bg-section-alt)' : 'var(--bg-surface)',
                            border: '1px solid var(--border-subtle)',
                          }}
                        >
                          <div
                            className={`flex items-center gap-3.5 min-w-0 transition-opacity ${
                              isHidden ? 'opacity-55' : ''
                            }`}
                          >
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
                                          backgroundColor: 'var(--bg-surface)',
                                          color: 'var(--text-secondary)',
                                          border: '1px solid var(--border-subtle)',
                                        }
                                  }
                                >
                                  {work.status === 'published' ? 'Shown' : 'Hidden'}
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
                              disabled={index === 0 || reorderingBusy}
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
                              disabled={index === works.length - 1 || reorderingBusy}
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
                              disabled={statusBusyId === work.id}
                              onClick={() => handleToggleStatus(work)}
                              aria-label={
                                work.status === 'published'
                                  ? `Hide ${work.titleEn}`
                                  : `Show ${work.titleEn}`
                              }
                              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl type-caption font-semibold disabled:opacity-50"
                              style={{
                                backgroundColor: 'var(--bg-section-alt)',
                                color: 'var(--text-primary)',
                                border: '1px solid var(--border-subtle)',
                              }}
                            >
                              {statusBusyId === work.id ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                                  <span>Saving…</span>
                                </>
                              ) : work.status === 'published' ? (
                                <>
                                  <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>Hide</span>
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>Show</span>
                                </>
                              )}
                            </button>
                          <button
                            type="button"
                            onClick={() => openEditForm(work)}
                            aria-label={`Edit ${work.titleEn}`}
                            className="w-9 h-9 rounded-xl inline-flex items-center justify-center"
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
                            onClick={() => setConfirmDeleteWork(work)}
                            aria-label={`Delete ${work.titleEn}`}
                            className="w-9 h-9 rounded-xl inline-flex items-center justify-center"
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
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              /* Add / Edit Form */
              <form id="dev-work-form" onSubmit={handleSaveWork} className="space-y-5">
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
                      <option value="published">Shown</option>
                      <option value="draft">Hidden</option>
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

              </form>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* DELETE CONFIRMATION MODAL (Stacked via Shared Modal) */}
      <Modal
        isOpen={isOpen && Boolean(confirmDeleteWork)}
        onClose={() => {
          if (!deleteBusy) setConfirmDeleteWork(null);
        }}
        size="sm"
        role="alertdialog"
        titleId="dev-delete-confirm-title"
        header={
          <div
            className="px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 theme-surface"
            style={{ borderBottom: '1px solid var(--border-subtle)' }}
          >
            <h3
              id="dev-delete-confirm-title"
              className="type-h4 truncate"
              style={{ color: 'var(--text-primary)' }}
            >
              Delete Portfolio Work
            </h3>
            <GlowButton
              type="button"
              disabled={deleteBusy}
              onClick={() => setConfirmDeleteWork(null)}
              aria-label="Close delete confirmation"
              className="w-10 h-10 rounded-full inline-flex items-center justify-center shrink-0 disabled:opacity-50"
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <X className="w-4 h-4" />
            </GlowButton>
          </div>
        }
        footer={
          <div
            className="px-5 py-4 sm:px-6 flex items-center justify-end gap-2.5 theme-surface"
            style={{
              backgroundColor: 'var(--bg-section-alt)',
              borderTop: '1px solid var(--border-subtle)',
            }}
          >
            <button
              type="button"
              data-autofocus="true"
              disabled={deleteBusy}
              onClick={() => setConfirmDeleteWork(null)}
              className="px-4 min-h-[44px] rounded-full type-caption font-semibold"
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
              className="px-4 min-h-[44px] rounded-full type-caption font-bold inline-flex items-center gap-1.5"
              style={{
                backgroundColor: '#dc2626',
                color: '#ffffff',
              }}
            >
              {deleteBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Confirm Delete</span>
            </button>
          </div>
        }
      >
        {confirmDeleteWork && (
          <p className="type-body" style={{ color: 'var(--text-secondary)' }}>
            Delete <strong style={{ color: 'var(--text-primary)' }}>{confirmDeleteWork.titleEn}</strong>?
            This permanently removes it from the portfolio database.
          </p>
        )}
      </Modal>

      {/* UNSAVED CHANGES / ACTIVE UPLOAD CONFIRMATION MODAL (Stacked via Shared Modal) */}
      <Modal
        isOpen={isOpen && confirmDiscardOpen}
        onClose={() => setConfirmDiscardOpen(false)}
        size="sm"
        role="alertdialog"
        titleId="dev-discard-confirm-title"
        header={
          <div
            className="px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-3 theme-surface"
            style={{ borderBottom: '1px solid var(--border-subtle)' }}
          >
            <h3
              id="dev-discard-confirm-title"
              className="type-h4 truncate"
              style={{ color: 'var(--text-primary)' }}
            >
              {hasActiveUpload ? 'Upload in progress' : 'Discard unsaved changes?'}
            </h3>
            <GlowButton
              type="button"
              onClick={() => setConfirmDiscardOpen(false)}
              aria-label="Keep editing"
              className="w-10 h-10 rounded-full inline-flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <X className="w-4 h-4" />
            </GlowButton>
          </div>
        }
        footer={
          <div
            className="px-5 py-4 sm:px-6 flex items-center justify-end gap-2.5 theme-surface"
            style={{
              backgroundColor: 'var(--bg-section-alt)',
              borderTop: '1px solid var(--border-subtle)',
            }}
          >
            <button
              type="button"
              data-autofocus="true"
              onClick={() => setConfirmDiscardOpen(false)}
              className="px-4 min-h-[44px] rounded-full type-caption font-semibold"
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              Keep Editing
            </button>
            <button
              type="button"
              onClick={handleDiscardAndClose}
              className="px-4 min-h-[44px] rounded-full type-caption font-bold"
              style={{
                backgroundColor: '#dc2626',
                color: '#ffffff',
              }}
            >
              {hasActiveUpload ? 'Cancel Upload & Close' : 'Discard & Close'}
            </button>
          </div>
        }
      >
        <p className="type-body" style={{ color: 'var(--text-secondary)' }}>
          {hasActiveUpload
            ? 'An image upload is still running. Closing now will cancel the active upload.'
            : 'You have unsaved changes in this work form. Closing now will discard them.'}
        </p>
      </Modal>
    </>
  );
}
