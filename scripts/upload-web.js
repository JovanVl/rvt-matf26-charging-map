import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const WEB_DIR = join(ROOT, "web");
const BUCKET_NAME = "ev-chargers-website-local";
const CONTENT_TYPES = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
};

const serverlessInfo = execFileSync(
  "serverless",
  ["info", "--stage", "local"],
  { cwd: ROOT, encoding: "utf8" },
);
const apiId = serverlessInfo.match(
  /https:\/\/([a-f0-9]+)\.execute-api\.localhost\.localstack\.cloud:4566/,
)?.[1] || serverlessInfo.match(
  /http:\/\/([a-f0-9]+)\.execute-api\.localhost:4566/,
)?.[1];

if (!apiId) {
  throw new Error("Could not find the API endpoint in serverless info");
}

const client = new S3Client({
  endpoint: process.env.AWS_ENDPOINT_URL,
  forcePathStyle: true,
});

for (const fileName of readdirSync(WEB_DIR)) {
  const extension = fileName.slice(fileName.lastIndexOf("."));
  const ContentType = CONTENT_TYPES[extension];
  if (!ContentType) {
    throw new Error(`Unsupported web file type: ${fileName}`);
  }

  await client.send(
    new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: fileName,
      Body: readFileSync(join(WEB_DIR, fileName)),
      ContentType,
    }),
  );
}

const apiUrl = `http://${apiId}.execute-api.localhost:4566`;
console.log(`http://localhost:4566/${BUCKET_NAME}/index.html?api=${apiUrl}`);
