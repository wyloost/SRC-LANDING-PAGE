import type { Locale } from '../i18n';
import { PROJECTS, type Project, type ResponsiveImageAsset } from '../portfolioData';
import { PROJECTS_ID } from '../portfolioData.id';
import { getAdminFirebaseIdToken } from './firebase';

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
  cloudinaryEnabled: boolean;
}

export interface UploadResult {
  url: string;
  width: number;
  height: number;
  sizeBytes: number;
  storage: 'cloudinary' | 'local';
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

export function buildStarterWorksSeed(): ManagedWorkInput[] {
  return PROJECTS.map((proj, index) => {
    const idTrans = PROJECTS_ID[proj.id] || {};
    const hiResGallery = proj.image.replace(/\.jpg$/i, '-1200.webp');
    const gallerySrc = hiResGallery !== proj.image ? proj.image : proj.image;
    return {
      id: proj.id,
      titleEn: proj.title,
      titleId: idTrans.title || '',
      descriptionEn: proj.description,
      descriptionId: idTrans.description || '',
      summaryEn: proj.summary,
      summaryId: idTrans.summary || '',
      category: proj.category,
      year: proj.year,
      thumbnail: proj.image,
      images: [gallerySrc],
      deliverables: proj.deliverables,
      deliverablesId: idTrans.deliverables || [],
      clientPlaceholder: proj.clientPlaceholder,
      clientPlaceholderId: idTrans.clientPlaceholder || '',
      status: 'published',
      sortOrder: index,
    };
  });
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

async function apiJson<T>(
  input: string,
  init: RequestInit = {},
  requireAdminBearer = false
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (requireAdminBearer) {
    const idToken = await getAdminFirebaseIdToken();
    if (!idToken) {
      throw new Error('Please connect your Google admin account first.');
    }
    headers.set('Authorization', `Bearer ${idToken}`);
  }

  const response = await fetch(input, {
    ...init,
    credentials: 'include',
    headers,
  });

  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const err = new Error(
      typeof data.error === 'string' ? data.error : `Request failed (${response.status})`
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

export async function fetchWorksFromApi(includeDrafts = false): Promise<{
  works: ManagedWork[];
  adminView: boolean;
}> {
  const headers = new Headers({ 'X-Requested-With': 'XMLHttpRequest' });
  if (includeDrafts) {
    const idToken = await getAdminFirebaseIdToken();
    if (idToken) {
      headers.set('Authorization', `Bearer ${idToken}`);
    }
  }
  const response = await fetch('/api/works', {
    method: 'GET',
    credentials: 'include',
    headers,
  });
  const data = (await response.json().catch(() => ({}))) as {
    works?: ManagedWork[];
    adminView?: boolean;
    error?: string;
  };
  if (!response.ok) {
    throw new Error(data.error || 'Failed to fetch portfolio works');
  }
  return {
    works: Array.isArray(data.works) ? data.works : [],
    adminView: Boolean(data.adminView),
  };
}

export async function createWorkOnServer(payload: ManagedWorkInput): Promise<ManagedWork> {
  const res = await apiJson<{ work: ManagedWork }>(
    '/api/works',
    { method: 'POST', body: JSON.stringify(payload) },
    true
  );
  return res.work;
}

export async function updateWorkOnServer(
  id: string,
  payload: ManagedWorkInput
): Promise<ManagedWork> {
  const res = await apiJson<{ work: ManagedWork }>(
    `/api/works/${encodeURIComponent(id)}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    true
  );
  return res.work;
}

export async function deleteWorkOnServer(id: string): Promise<void> {
  await apiJson(
    `/api/works/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    true
  );
}

export async function reorderWorksOnServer(orderedIds: string[]): Promise<void> {
  await apiJson(
    '/api/works/reorder',
    { method: 'PATCH', body: JSON.stringify({ orderedIds }) },
    true
  );
}

export async function seedStarterWorksOnServer(
  works: ManagedWorkInput[]
): Promise<ManagedWork[]> {
  const res = await apiJson<{ works: ManagedWork[] }>(
    '/api/works/seed',
    { method: 'POST', body: JSON.stringify({ works }) },
    true
  );
  return res.works;
}

export function uploadWorkImage(
  file: File,
  purpose: 'thumbnail' | 'gallery',
  onProgress?: (percent: number) => void
): Promise<UploadResult> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    return Promise.reject(new Error('Only JPG, PNG, and WebP images are supported.'));
  }
  if (file.size > 10 * 1024 * 1024) {
    return Promise.reject(new Error('Image exceeds the 10 MB maximum file size.'));
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/upload?purpose=${purpose}`);
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || '{}') as Record<string, unknown>;
      } catch {
        // ignore parse failure
      }
      if (xhr.status >= 200 && xhr.status < 300 && typeof body.url === 'string') {
        onProgress?.(100);
        resolve(body as unknown as UploadResult);
      } else {
        reject(
          new Error(
            typeof body.error === 'string'
              ? body.error
              : `Upload failed with status ${xhr.status}`
          )
        );
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading image.'));
    };

    const formData = new FormData();
    formData.append('file', file);
    xhr.send(formData);
  });
}
