import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { CaptureMetadata } from '@/types/models';

function getDevelopmentApiUrl() {
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    try {
      const host = new URL(hostUri.includes('://') ? hostUri : `http://${hostUri}`).hostname;
      if (host && !['localhost', '127.0.0.1', '::1'].includes(host)) {
        return `http://${host}:3000`;
      }
    } catch {
      // Use the platform default if Expo does not provide a usable development host.
    }
  }

  return Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000';
}

export const API_URL =
  (process.env.EXPO_PUBLIC_API_URL || '').trim().replace(/\/+$/, '') ||
  getDevelopmentApiUrl();

export function getReachableImageUri(uri: string): string {
  try {
    const imageUrl = new URL(uri);
    if (imageUrl.hostname !== 'localhost' && imageUrl.hostname !== '127.0.0.1') return uri;

    imageUrl.hostname = new URL(API_URL).hostname;
    return imageUrl.toString();
  } catch {
    return uri;
  }
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type RequestOptions = {
  method?: string;
  token?: string;
  body?: unknown;
};

async function request<T>(path: string, options: RequestOptions = {}, onUnauthorized?: () => void): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    });
  } catch {
    throw new ApiError(`Could not reach the API at ${API_URL}. Check the server and EXPO_PUBLIC_API_URL.`);
  }

  if (response.status === 401 && options.token) onUnauthorized?.();
  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    try {
      const payload = (await response.json()) as { error?: string; message?: string };
      message = payload.error || payload.message || message;
    } catch {
      // Some successful and error responses intentionally have no body.
    }
    throw new ApiError(message, response.status);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  publicRequest: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body }),
  get: <T>(path: string, token: string, onUnauthorized: () => void) =>
    request<T>(path, { token }, onUnauthorized),
  post: <T>(path: string, token: string, body?: unknown, onUnauthorized?: () => void) =>
    request<T>(path, { method: 'POST', token, body }, onUnauthorized),
  patch: <T>(path: string, token: string, body: unknown, onUnauthorized: () => void) =>
    request<T>(path, { method: 'PATCH', token, body }, onUnauthorized),
  delete: <T>(path: string, token: string, onUnauthorized: () => void) =>
    request<T>(path, { method: 'DELETE', token }, onUnauthorized),
};

export type UploadedImage = {
  imageUri: string;
  imageAssetId: string;
  verifiedMetadata: CaptureMetadata;
};

export async function inspectImage(
  uri: string,
  token: string,
  onUnauthorized: () => void,
): Promise<CaptureMetadata> {
  const form = new FormData();
  if (Platform.OS === 'web') {
    const blob = await fetch(uri).then((response) => response.blob());
    form.append('image', blob, 'image.jpg');
  } else {
    const file = new File(uri);
    form.append('image', file, file.name || 'image.jpg');
  }
  let response: Response;
  try {
    response = await fetch(`${API_URL}/media/images/inspect`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
  } catch {
    throw new ApiError(`Could not inspect the image with ${API_URL}. Check the server and network.`);
  }
  if (response.status === 401) onUnauthorized();
  if (!response.ok) {
    let message = `Image inspection failed (${response.status}).`;
    try {
      message = ((await response.json()) as { error?: string }).error || message;
    } catch {
      // Keep the actionable status fallback.
    }
    throw new ApiError(message, response.status);
  }
  return ((await response.json()) as { verifiedMetadata: CaptureMetadata }).verifiedMetadata;
}

export async function uploadImage(
  uri: string,
  token: string,
  onUnauthorized: () => void,
): Promise<UploadedImage> {
  const form = new FormData();
  if (Platform.OS === 'web') {
    const blob = await fetch(uri).then((response) => response.blob());
    form.append('image', blob, 'image.jpg');
  } else {
    const file = new File(uri);
    form.append('image', file, file.name || 'image.jpg');
  }
  let response: Response;
  try {
    response = await fetch(`${API_URL}/media/images`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
  } catch {
    throw new ApiError(`Could not upload the image to ${API_URL}. Check the server and network.`);
  }
  if (response.status === 401) onUnauthorized();
  if (!response.ok) {
    let message = `Image upload failed (${response.status}).`;
    try {
      message = ((await response.json()) as { error?: string }).error || message;
    } catch {
      // Keep the actionable status fallback.
    }
    throw new ApiError(message, response.status);
  }
  return (await response.json()) as UploadedImage;
}

export async function downloadPostImage(
  postId: string,
  title: string,
  token: string,
  onUnauthorized: () => void,
): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/posts/${encodeURIComponent(postId)}/download`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new ApiError(`Could not download the image from ${API_URL}. Check the server and network.`);
  }

  if (response.status === 401) onUnauthorized();
  if (!response.ok) {
    let message = `Image download failed (${response.status}).`;
    try {
      message = ((await response.json()) as { error?: string }).error || message;
    } catch {
      // Keep the actionable status fallback.
    }
    throw new ApiError(message, response.status);
  }

  const filename = `${title.normalize('NFKD').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'aperture-photo'}.jpg`;
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }

  const file = new File(Paths.cache, `${Date.now()}-${filename}`);
  await file.write(bytes);
  if (Platform.OS === 'ios') {
    const permission = await requestPermissionsAsync(true);
    if (!permission.granted) throw new ApiError('Photo library permission is required to save this image.');
  }
  await Asset.create(file.uri);
}
