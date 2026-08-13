import { NextResponse } from 'next/server';

/**
 * Server-side image upload to IPFS via Pinata's pinning API.
 *
 * The PINATA_JWT secret lives ONLY here (server runtime) — it is never shipped
 * to the browser. The client posts a multipart image; we validate it and relay
 * it to https://api.pinata.cloud/pinning/pinFileToIPFS, then return the CID.
 */
export const runtime = 'nodejs';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/svg+xml',
]);

export async function POST(request: Request): Promise<NextResponse> {
  const jwt = process.env.PINATA_JWT;
  if (!jwt) {
    return NextResponse.json(
      { error: 'Image uploads are not configured (PINATA_JWT is missing).' },
      { status: 500 },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Expected multipart form data.' }, { status: 400 });
  }

  const file = form.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Missing "file" field.' }, { status: 400 });
  }
  if (!ALLOWED_MIME.has(file.type)) {
    return NextResponse.json(
      { error: 'Only PNG, JPEG, GIF, WebP, or SVG images are allowed.' },
      { status: 415 },
    );
  }
  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: 'Image must be between 1 byte and 5 MB.' },
      { status: 413 },
    );
  }

  const pinataForm = new FormData();
  pinataForm.append('file', file, file.name || 'chameleon-skin');
  pinataForm.append(
    'pinataMetadata',
    JSON.stringify({ name: `chameleon-skin-${Date.now()}` }),
  );

  const res = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
    method: 'POST',
    headers: { Authorization: `Bearer ${jwt}` },
    body: pinataForm,
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    console.error('Pinata upload failed:', res.status, detail.slice(0, 500));
    return NextResponse.json(
      { error: `IPFS pinning failed (Pinata HTTP ${res.status}).` },
      { status: 502 },
    );
  }

  const json = (await res.json()) as { IpfsHash?: string };
  if (!json.IpfsHash) {
    return NextResponse.json(
      { error: 'Pinata returned no CID.' },
      { status: 502 },
    );
  }

  return NextResponse.json({ cid: json.IpfsHash, uri: `ipfs://${json.IpfsHash}` });
}
