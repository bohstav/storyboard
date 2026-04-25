import { S3Client, CreateBucketCommand, HeadBucketCommand } from "@aws-sdk/client-s3";

const endpoint = `http://${process.env.MINIO_ENDPOINT || "localhost"}:${process.env.MINIO_PORT || "9000"}`;
const bucketName = process.env.MINIO_BUCKET || "storyboard";

const s3 = new S3Client({
  endpoint,
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.MINIO_ACCESS_KEY || "minioadmin",
    secretAccessKey: process.env.MINIO_SECRET_KEY || "minioadmin",
  },
  forcePathStyle: true,
});

async function initMinio() {
  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucketName }));
    console.log(`Bucket "${bucketName}" already exists`);
  } catch {
    await s3.send(new CreateBucketCommand({ Bucket: bucketName }));
    console.log(`Created bucket "${bucketName}"`);
  }
}

initMinio().catch((err) => {
  console.error("MinIO init failed:", err);
  process.exit(1);
});
