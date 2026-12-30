// Signed links for the private R2 bucket (S3 API, AWS Signature V4 in the
// query string). Uses only Web Crypto, so it runs in Deno and in Jest
// (src/services/__tests__/fileFunctions.test.ts checks it against the
// AWS documentation example). The keys come from Edge Function secrets.
import { type EnvGetter, trimmedGetter } from './env.ts';

const encoder = new TextEncoder();

function hex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(text: string): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', encoder.encode(text)));
}

async function hmac(
  key: ArrayBuffer | Uint8Array<ArrayBuffer>,
  text: string,
): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    key,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(text));
}

/** RFC 3986 encoding, as Signature V4 requires. */
export function uriEncode(text: string): string {
  return encodeURIComponent(text).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

export interface SignInput {
  method: 'GET' | 'PUT' | 'HEAD' | 'DELETE';
  /** For example https://<account>.r2.cloudflarestorage.com */
  endpoint: string;
  /** Bucket and key, unencoded: "bucket/branch/logo/id.png". */
  path: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  expiresIn: number;
  now: Date;
  /** Headers the request must send exactly (lower-case names). */
  headers?: Record<string, string>;
  /** Extra query parameters, such as response-content-disposition. */
  query?: Record<string, string>;
}

/** A presigned URL (UNSIGNED-PAYLOAD). */
export async function presignUrl(input: SignInput): Promise<string> {
  const url = new URL(input.endpoint);
  const amzDate = input.now
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
  const day = amzDate.slice(0, 8);
  const scope = `${day}/${input.region}/s3/aws4_request`;

  const headers: Record<string, string> = { host: url.host, ...input.headers };
  const headerNames = Object.keys(headers)
    .map((name) => name.toLowerCase())
    .sort();
  const signedHeaders = headerNames.join(';');
  const lowerHeaders = Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value.trim()]),
  );

  const params: Record<string, string> = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${input.accessKeyId}/${scope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(input.expiresIn),
    'X-Amz-SignedHeaders': signedHeaders,
    ...input.query,
  };
  const query = Object.keys(params)
    .sort()
    .map((key) => `${uriEncode(key)}=${uriEncode(params[key])}`)
    .join('&');

  const path = '/' + input.path.split('/').map(uriEncode).join('/');
  const canonical = [
    input.method,
    path,
    query,
    headerNames.map((name) => `${name}:${lowerHeaders[name]}\n`).join(''),
    signedHeaders,
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, await sha256Hex(canonical)].join('\n');
  let key: ArrayBuffer = await hmac(encoder.encode(`AWS4${input.secretAccessKey}`), day);
  for (const part of [input.region, 's3', 'aws4_request']) key = await hmac(key, part);
  const signature = hex(await hmac(key, toSign));

  return `${url.origin}${path}?${query}&X-Amz-Signature=${signature}`;
}

export interface Bucket {
  sign(
    method: SignInput['method'],
    key: string,
    expiresIn: number,
    extra?: Pick<SignInput, 'headers' | 'query'>,
  ): Promise<string>;
}

/** The client's bucket, from the R2_* secrets. */
export function bucketFromEnv(rawGet: EnvGetter): Bucket {
  const get = trimmedGetter(rawGet);
  const need = (name: string) => {
    const value = get(name);
    if (!value) throw new Error(`${name} is not set`);
    return value;
  };
  const account = need('R2_ACCOUNT_ID');
  const bucket = need('R2_BUCKET');
  const accessKeyId = need('R2_ACCESS_KEY_ID');
  const secretAccessKey = need('R2_SECRET_ACCESS_KEY');
  return {
    sign: (method, key, expiresIn, extra) =>
      presignUrl({
        method,
        endpoint: `https://${account}.r2.cloudflarestorage.com`,
        path: `${bucket}/${key}`,
        region: 'auto',
        accessKeyId,
        secretAccessKey,
        expiresIn,
        now: new Date(),
        ...extra,
      }),
  };
}
