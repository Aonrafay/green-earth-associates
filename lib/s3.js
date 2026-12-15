/**
 * Amazon S3 storage helper (used on Vercel for admin image uploads).
 *
 * Enabled when these environment variables are present:
 *   AWS_S3_BUCKET, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION
 *
 * The bucket is read via a bucket policy (public s3:GetObject on
 * uploads/*), so objects are stored without ACLs.
 */
const { S3Client, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');

const BUCKET = process.env.AWS_S3_BUCKET || '';
const REGION = process.env.AWS_REGION || 'ap-south-1';

let client = null;

function s3Configured() {
  return Boolean(
    BUCKET &&
      process.env.AWS_ACCESS_KEY_ID &&
      process.env.AWS_SECRET_ACCESS_KEY
  );
}

function getClient() {
  if (!client) {
    client = new S3Client({ region: REGION });
  }
  return client;
}

function publicUrlFor(key) {
  return `https://${BUCKET}.s3.${REGION}.amazonaws.com/${key}`;
}

/** Upload a Buffer/Uint8Array. Returns the public URL. */
async function uploadBuffer(key, body, contentType) {
  await getClient().send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: body,
      ContentType: contentType || 'application/octet-stream'
    })
  );
  return publicUrlFor(key);
}

/** Derive the object key from one of our public URLs (null if not ours). */
function keyFromUrl(url) {
  const s = String(url || '');
  const prefix = `https://${BUCKET}.s3.${REGION}.amazonaws.com/`;
  if (BUCKET && s.startsWith(prefix)) return s.slice(prefix.length);
  return null;
}

/** Best-effort delete; resolves false when the URL is not an S3 object. */
async function removeByUrl(url) {
  const key = keyFromUrl(url);
  if (!key) return false;
  try {
    await getClient().send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
    return true;
  } catch (e) {
    console.warn('[s3] delete failed:', e.message);
    return false;
  }
}

module.exports = { s3Configured, uploadBuffer, removeByUrl, keyFromUrl, BUCKET, REGION };
