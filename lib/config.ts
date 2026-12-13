const trim = (value: string) => value.replace(/\/+$/, "");

export const API_URL = trim(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8787");

export const WS_URL = trim(
  process.env.NEXT_PUBLIC_WS_URL ?? API_URL.replace(/^http/, "ws"),
);
