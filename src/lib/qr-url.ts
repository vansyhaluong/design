export function getPublicQrOrigin(): string {
  const configuredOrigin = (process.env.NEXT_PUBLIC_APP_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const runtimeOrigin =
    typeof window !== "undefined" ? window.location.origin : "";
  const isConfiguredPublic =
    Boolean(configuredOrigin) &&
    !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(configuredOrigin);

  return isConfiguredPublic
    ? configuredOrigin
    : runtimeOrigin || configuredOrigin;
}

export function buildArtworkQrUrl(qrToken: string): string {
  const origin = getPublicQrOrigin();
  return `${origin}/q/${encodeURIComponent(qrToken)}`;
}

export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}
