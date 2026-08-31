const BASE = import.meta.env.VITE_API_URL ?? '/api';
export class ApiError extends Error { constructor(message:string, public code?:string, public details?:unknown){super(message)} }
export async function api<T>(path:string, options?:RequestInit):Promise<T> {
  const response = await fetch(`${BASE}${path}`, { ...options, headers: { ...(options?.body ? {'Content-Type':'application/json'} : {}), ...options?.headers } });
  if (!response.ok) { const payload = await response.json().catch(() => null) as {error?:{message?:string;code?:string;details?:unknown}}|null; throw new ApiError(payload?.error?.message ?? `Request failed (${response.status}).`, payload?.error?.code, payload?.error?.details); }
  if (response.status === 204) return undefined as T;
  const payload = await response.json() as {data:T}; return payload.data;
}
export const json = (method:string, body:unknown):RequestInit => ({ method, body: JSON.stringify(body) });

