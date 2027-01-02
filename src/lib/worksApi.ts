import type { Locale } from '../i18n';
import { PROJECTS, type Project, type ResponsiveImageAsset } from '../portfolioData';

export type WorkCategory = 'Branding' | 'Logo Design' | 'Packaging' | 'Digital Art';
export type WorkStatus = 'published' | 'draft';

export interface ManagedWork {
  id: string;
  titleEn: string;
  titleId: string;
  descriptionEn: string;
  descriptionId: string;
  summaryEn: string;
  summaryId: string;
  category: WorkCategory;
  year: string;
  thumbnail: string;
  images: string[];
  deliverables: string[];
  deliverablesId: string[];
  clientPlaceholder: string;
  clientPlaceholderId: string;
  status: WorkStatus;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ManagedWorkInput {
  id?: string;
  titleEn: string;
  titleId: string;
  descriptionEn: string;
  descriptionId: string;
  summaryEn?: string;
  summaryId?: string;
  category: WorkCategory;
  year: string;
  thumbnail: string;
  images: string[];
  deliverables?: string[];
  deliverablesId?: string[];
  clientPlaceholder?: string;
  clientPlaceholderId?: string;
  status: WorkStatus;
  sortOrder: number;
}

export interface DevSessionState {
  authenticated: boolean;
  expiresAt: number | null;
  needsSetup: boolean;
  isVercel?: boolean;
  cloudinaryEnabled: boolean;
  missingCloudinaryEnv?: string[];
  firestoreEnabled?: boolean;
  firestoreError?: string | null;
}

export interface VisibilitySettings {
  services: boolean;
  process: boolean;
  projects: boolean;
  estimatedBudget: boolean;
}

export const DEFAULT_VISIBILITY_SETTINGS: VisibilitySettings = {
  services: true,
  process: true,
  projects: true,
  estimatedBudget: true,
};

export interface UploadResult {
  url: string;
  width: number;
  height: number;
  sizeBytes: number;
  storage: 'cloudinary';
}

interface CloudinarySignatureResponse {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  format: string;
  transformation: string;
  signature: string;
}

export const WORK_CATEGORIES: WorkCategory[] = [
  'Branding',
  'Packaging',
  'Logo Design',
  'Digital Art',
];

const STATIC_PROJECT_MAP = new Map(PROJECTS.map((p) => [p.id, p]));

function makeImageAsset(src: string, fallbackWidth = 1200, fallbackHeight = 896): ResponsiveImageAsset {
  const matchedStatic = PROJECTS.find((p) => p.image === src);
  if (matchedStatic) return matchedStatic.imageAsset;
  return {
    fallback: src,
    webpSrcSet: '',
    avifSrcSet: '',
    width: fallbackWidth,
    height: fallbackHeight,
  };
}

export function workToLocalizedProject(
  work: ManagedWork,
  locale: Locale
): Project & { images: string[]; status: WorkStatus; sortOrder: number } {
  const isId = locale === 'id';
  const staticFallback = STATIC_PROJECT_MAP.get(work.id);

  const title = isId && work.titleId.trim() ? work.titleId : work.titleEn;
  const description =
    isId && work.descriptionId.trim() ? work.descriptionId : work.descriptionEn;
  const summary =
    isId && work.summaryId.trim()
      ? work.summaryId
      : work.summaryEn.trim() || description;
  const deliverables =
    isId && work.deliverablesId.length > 0 ? work.deliverablesId : work.deliverables;
  const clientPlaceholder =
    isId && work.clientPlaceholderId.trim()
      ? work.clientPlaceholderId
      : work.clientPlaceholder || staticFallback?.clientPlaceholder || '';

  return {
    id: work.id,
    title,
    category: work.category,
    year: work.year,
    clientPlaceholder,
    summary,
    description,
    deliverables,
    image: work.thumbnail,
    imageAsset: makeImageAsset(work.thumbnail),
    images: work.images.length > 0 ? work.images : [work.thumbnail],
    status: work.status,
    sortOrder: work.sortOrder,
  };
}

async function apiJson<T>(input: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(input, {
    ...init,
    cache: 'no-store',
    credentials: 'include',
    headers,
  });

  const rawText = await response.text();
  let data: Record<string, unknown> = {};
  try {
    data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
  } catch {
    data = {};
  }

  if (!response.ok) {
    const err = new Error(
      typeof data.error === 'string'
        ? data.error
        : `Server request failed (${response.status} ${response.statusText || 'Error'})`
    ) as Error & {
      status?: number;
      retryAfterSeconds?: number;
      remainingAttempts?: number;
      needsSetup?: boolean;
    };
    err.status = response.status;
    if (typeof data.retryAfterSeconds === 'number') err.retryAfterSeconds = data.retryAfterSeconds;
    if (typeof data.remainingAttempts === 'number') err.remainingAttempts = data.remainingAttempts;
    if (typeof data.needsSetup === 'boolean') err.needsSetup = data.needsSetup;
    throw err;
  }

  return data as T;
}

export async function fetchDevSession(): Promise<DevSessionState> {
  return apiJson<DevSessionState>('/api/dev/session', { method: 'GET' });
}

export async function setupDevCode(code: string): Promise<{ authenticated: boolean; expiresAt: number }> {
  return apiJson('/api/dev/setup', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export async function loginDevCode(code: string): Promise<{ authenticated: boolean; expiresAt: number }> {
  return apiJson('/api/dev/login', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export async function logoutDevSession(): Promise<void> {
  await apiJson('/api/dev/logout', { method: 'POST' });
}

export async function heartbeatDevSession(): Promise<{
  authenticated: boolean;
  expiresAt: number;
}> {
  return apiJson('/api/dev/heartbeat', { method: 'POST' });
}

export function sendDevLeaveBeacon(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    const queued = navigator.sendBeacon(
      '/api/dev/leave',
      new Blob(['{}'], { type: 'application/json' })
    );
    if (queued) return;
  }
  if (typeof fetch === 'function') {
    void fetch('/api/dev/leave', {
      method: 'POST',
      credentials: 'include',
      keepalive: true,
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        'Content-Type': 'application/json',
      },
      body: '{}',
    }).catch(() => {});
  }
}

export async function fetchWorksFromApi(): Promise<{
  works: ManagedWork[];
  adminView: boolean;
}> {
  const data = await apiJson<{
    works?: ManagedWork[];
    adminView?: boolean;
  }>('/api/works', { method: 'GET' });

  return {
    works: Array.isArray(data.works) ? data.works : [],
    adminView: Boolean(data.adminView),
  };
}

export async function createWorkOnServer(payload: ManagedWorkInput): Promise<ManagedWork> {
  const res = await apiJson<{ work: ManagedWork }>('/api/works', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.work;
}

export async function updateWorkOnServer(
  id: string,
  payload: ManagedWorkInput
): Promise<ManagedWork> {
  const res = await apiJson<{ work: ManagedWork }>(
    `/api/works/${encodeURIComponent(id)}`,
    { method: 'PUT', body: JSON.stringify(payload) }
  );
  return res.work;
}

export async function deleteWorkOnServer(id: string): Promise<void> {
  await apiJson(`/api/works/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function reorderWorksOnServer(orderedIds: string[]): Promise<void> {
  await apiJson('/api/works/reorder', {
    method: 'PATCH',
    body: JSON.stringify({ orderedIds }),
  });
}

function normalizeVisibilityResponse(raw: unknown): VisibilitySettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_VISIBILITY_SETTINGS };
  }
  const v = raw as Record<string, unknown>;
  return {
    services: typeof v.services === 'boolean' ? v.services : true,
    process: typeof v.process === 'boolean' ? v.process : true,
    projects: typeof v.projects === 'boolean' ? v.projects : true,
    estimatedBudget: typeof v.estimatedBudget === 'boolean' ? v.estimatedBudget : true,
  };
}

export async function fetchVisibilitySettings(timeoutMs = 5000): Promise<VisibilitySettings> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && typeof window !== 'undefined'
      ? window.setTimeout(() => controller.abort(), timeoutMs)
      : null;

  try {
    const data = await apiJson<{ visibility?: unknown }>('/api/settings/visibility', {
      method: 'GET',
      signal: controller?.signal,
    });
    return normalizeVisibilityResponse(data.visibility);
  } finally {
    if (timer !== null && typeof window !== 'undefined') {
      window.clearTimeout(timer);
    }
  }
}

export async function updateVisibilitySettings(
  next: VisibilitySettings
): Promise<VisibilitySettings> {
  const data = await apiJson<{ visibility?: unknown }>('/api/settings/visibility', {
    method: 'PUT',
    body: JSON.stringify(next),
  });
  return normalizeVisibilityResponse(data.visibility);
}

async function optimizeImageInBrowser(
  file: File,
  purpose: 'thumbnail' | 'gallery'
): Promise<File> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return file;
  }
  const maxWidth = purpose === 'thumbnail' ? 960 : 1800;

  try {
    const bitmap = await createImageBitmap(file);
    try {
      const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
      const targetWidth = Math.max(1, Math.round(bitmap.width * scale));
      const targetHeight = Math.max(1, Math.round(bitmap.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;

      ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/webp', 0.86)
      );
      if (!blob) return file;

      if (file.type === 'image/webp' && scale === 1 && blob.size >= file.size) {
        return file;
      }

      const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
      return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
    } finally {
      bitmap.close();
    }
  } catch {
    return file;
  }
}

export async function uploadWorkImage(
  file: File,
  purpose: 'thumbnail' | 'gallery',
  onProgress?: (percent: number) => void
): Promise<UploadResult> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Only JPG, PNG, and WebP images are supported.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image exceeds the 10 MB maximum file size.');
  }

  onProgress?.(5);
  const sig = await apiJson<CloudinarySignatureResponse>('/api/upload/signature', {
    method: 'POST',
    body: JSON.stringify({ purpose }),
  });

  onProgress?.(12);
  const optimizedFile = await optimizeImageInBrowser(file, purpose);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(sig.cloudName)}/image/upload`;
    xhr.open('POST', endpoint);
    xhr.withCredentials = false;
    xhr.timeout = 45000;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const pct = 12 + Math.round((event.loaded / event.total) * 83);
        onProgress(Math.min(95, pct));
      }
    };

    xhr.onload = () => {
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || '{}') as Record<string, unknown>;
      } catch {
        // Non-JSON response
      }

      if (xhr.status >= 200 && xhr.status < 300 && typeof body.secure_url === 'string') {
        onProgress?.(100);
        resolve({
          url: body.secure_url,
          width: typeof body.width === 'number' ? body.width : 0,
          height: typeof body.height === 'number' ? body.height : 0,
          sizeBytes: typeof body.bytes === 'number' ? body.bytes : optimizedFile.size,
          storage: 'cloudinary',
        });
        return;
      }

      const cloudErr =
        body.error &&
        typeof body.error === 'object' &&
        typeof (body.error as { message?: unknown }).message === 'string'
          ? (body.error as { message: string }).message
          : null;

      reject(
        new Error(
          cloudErr
            ? `Cloudinary error: ${cloudErr}`
            : `Cloudinary upload failed (HTTP ${xhr.status}).`
        )
      );
    };

    xhr.ontimeout = () => {
      reject(new Error('Upload timed out after 45 seconds. Please retry.'));
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading to Cloudinary. Check connection and retry.'));
    };

    xhr.onabort = () => {
      reject(new Error('Upload was cancelled.'));
    };

    const formData = new FormData();
    formData.append('file', optimizedFile);
    formData.append('api_key', sig.apiKey);
    formData.append('timestamp', String(sig.timestamp));
    formData.append('folder', sig.folder);
    formData.append('format', sig.format);
    formData.append('transformation', sig.transformation);
    formData.append('signature', sig.signature);
    xhr.send(formData);
  });
}
