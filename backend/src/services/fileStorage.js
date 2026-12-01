// src/services/fileStorage.js
//
// Private object storage for uploaded documents. Any S3-compatible service
// (Cloudflare R2, Backblaze B2, AWS S3), set with:
//   STORAGE_ENDPOINT           e.g. https://<account>.r2.cloudflarestorage.com
//   STORAGE_BUCKET             e.g. motolend-files (public access OFF)
//   STORAGE_ACCESS_KEY_ID
//   STORAGE_SECRET_ACCESS_KEY
//   STORAGE_REGION             optional (R2: "auto", the default)
// Without them uploads answer "not set up" and everything else works as
// before. Files are read only through links that expire after 5 minutes.

import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const LINK_SECONDS = 300;

const settings = () => ({
  endpoint: process.env.STORAGE_ENDPOINT,
  bucket: process.env.STORAGE_BUCKET,
  accessKeyId: process.env.STORAGE_ACCESS_KEY_ID,
  secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY,
  region: process.env.STORAGE_REGION || "auto",
});

export const storageReady = () => {
  const s = settings();
  return Boolean(s.endpoint && s.bucket && s.accessKeyId && s.secretAccessKey);
};

let client = null;
const s3 = () => {
  if (!storageReady()) {
    throw Object.assign(new Error("Document storage is not set up yet."), { statusCode: 409, code: "STORAGE_NOT_READY" });
  }
  const s = settings();
  client ??= new S3Client({
    endpoint: s.endpoint,
    region: s.region,
    forcePathStyle: true,
    credentials: { accessKeyId: s.accessKeyId, secretAccessKey: s.secretAccessKey },
    // S3-compatible services don't all accept the SDK's newer checksum headers.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return { client, bucket: s.bucket };
};

// The error from the service is logged, never shown (it can name the bucket).
const send = async (command) => {
  const { client: c } = s3();
  try {
    return await c.send(command);
  } catch (error) {
    console.error("File storage error:", error.name, error.message);
    throw Object.assign(new Error("The document could not be saved or read. Please try again."), { statusCode: 502 });
  }
};

export const putFile = (key, bytes, contentType) =>
  send(new PutObjectCommand({ Bucket: s3().bucket, Key: key, Body: bytes, ContentType: contentType }));

/** Removing a file never fails the request that asked for it. */
export const removeFile = async (key) => {
  if (!storageReady() || !key) return;
  await send(new DeleteObjectCommand({ Bucket: s3().bucket, Key: key })).catch(() => {});
};

export const fileLink = (key, { fileName, fileType }) => {
  const { client: c, bucket } = s3();
  return getSignedUrl(
    c,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentType: fileType,
      ResponseContentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    }),
    { expiresIn: LINK_SECONDS }
  );
};
