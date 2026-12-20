import { Platform } from 'react-native';

export const API_URL =
  (process.env.EXPO_PUBLIC_API_URL || '').trim().replace(/\/+$/, '') ||
  (Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000');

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

export async function uploadImage(uri: string, token: string, onUnauthorized: () => void): Promise<string> {
  const form = new FormData();
  if (Platform.OS === 'web') {
    const blob = await fetch(uri).then((response) => response.blob());
    form.append('image', blob, 'image.jpg');
  } else {
    form.append('image', { uri, name: 'image.jpg', type: 'image/jpeg' } as unknown as Blob);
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
  const payload = (await response.json()) as { imageUri: string };
  return payload.imageUri;
}
