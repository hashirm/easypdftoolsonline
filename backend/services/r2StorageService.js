const fs = require('fs');
const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

function isR2Configured() {
  return (
    process.env.R2_ENABLED === 'true' &&
    Boolean(process.env.R2_ACCOUNT_ID) &&
    Boolean(process.env.R2_ACCESS_KEY_ID) &&
    Boolean(process.env.R2_SECRET_ACCESS_KEY) &&
    Boolean(process.env.R2_BUCKET_NAME)
  );
}

let cachedClient = null;

function getR2Client() {
  if (!isR2Configured()) return null;
  if (!cachedClient) {
    cachedClient = new S3Client({
      region: 'auto',
      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
      },
    });
  }
  return cachedClient;
}

/**
 * Uploads a temporary processed file to a private Cloudflare R2 bucket and
 * returns a time-limited signed download URL (defaults to 15 minutes).
 */
async function uploadTempFileToR2(localFilePath, objectKey, contentType, expiresInSeconds = 900) {
  const client = getR2Client();
  if (!client) {
    throw new Error('Cloudflare R2 is not enabled.');
  }

  const bucket = process.env.R2_BUCKET_NAME;
  const bodyStream = fs.createReadStream(localFilePath);

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: objectKey,
      Body: bodyStream,
      ContentType: contentType,
    })
  );

  const signedDownloadUrl = await getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: objectKey,
    }),
    { expiresIn: expiresInSeconds }
  );

  return {
    objectKey,
    signedDownloadUrl,
    expiresInSeconds,
  };
}

async function deleteTempFileFromR2(objectKey) {
  const client = getR2Client();
  if (!client || !objectKey) return;
  await client.send(
    new DeleteObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: objectKey,
    })
  );
}

module.exports = {
  isR2Configured,
  uploadTempFileToR2,
  deleteTempFileFromR2,
};
