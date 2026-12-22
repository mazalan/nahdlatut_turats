import { NextResponse } from 'next/server';

/** Allowance for multipart boundaries and text fields around the file part. */
const MULTIPART_OVERHEAD_BYTES = 512 * 1024;

/**
 * Rejects a request whose declared body is larger than the file limit before the body is
 * buffered by `request.formData()`. Requests without Content-Length (chunked) still rely
 * on the per-file check after parsing and on the reverse proxy's body size limit.
 */
export function rejectOversizedBody(request: Request, maxFileBytes: number): NextResponse | null {
  const declared = Number(request.headers.get('content-length'));
  if (!Number.isFinite(declared) || declared <= maxFileBytes + MULTIPART_OVERHEAD_BYTES) {
    return null;
  }
  const limitMb = Math.round(maxFileBytes / (1024 * 1024));
  const message = `Ukuran berkas melebihi batas ${limitMb} MB.`;
  return NextResponse.json({ ok: false, error: message, message }, { status: 413 });
}
