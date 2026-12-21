import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { Environment } from "../../configuration/Environment.js";

interface S3Error extends Error {
  $metadata?: {
    httpStatusCode?: number;
  };
}

function isS3Error(error: unknown): error is S3Error {
  return error instanceof Error;
}

function isBucketNotFound(error: unknown): boolean {
  return (
    isS3Error(error) &&
    (error.name === "NotFound" ||
      error.name === "NoSuchBucket" ||
      error.$metadata?.httpStatusCode === 404)
  );
}

function isBucketAlreadyCreated(error: unknown): boolean {
  return isS3Error(error) && error.name === "BucketAlreadyOwnedByYou";
}

export class ObjectStorageService {
  private readonly client: S3Client;

  constructor(client?: S3Client) {
    this.client =
      client ??
      new S3Client({
        endpoint: Environment.S3_ENDPOINT,
        region: Environment.S3_REGION,
        forcePathStyle: true,
        credentials: {
          accessKeyId: Environment.S3_ACCESS_KEY_ID,
          secretAccessKey: Environment.S3_SECRET_ACCESS_KEY,
        },
      });
  }

  async ensureBucketExistsAndIsPublic(): Promise<void> {
    try {
      await this.client.send(
        new HeadBucketCommand({ Bucket: Environment.S3_BUCKET }),
      );
    } catch (error) {
      if (!isBucketNotFound(error)) {
        throw error;
      }

      try {
        await this.client.send(
          new CreateBucketCommand({ Bucket: Environment.S3_BUCKET }),
        );
      } catch (createError) {
        if (!isBucketAlreadyCreated(createError)) {
          throw createError;
        }
      }
    }

    const publicReadPolicy = {
      Version: "2012-10-17",
      Statement: [
        {
          Sid: "PublicReadObjects",
          Effect: "Allow",
          Principal: "*",
          Action: ["s3:GetObject"],
          Resource: `arn:aws:s3:::${Environment.S3_BUCKET}/*`,
        },
      ],
    };

    await this.client.send(
      new PutBucketPolicyCommand({
        Bucket: Environment.S3_BUCKET,
        Policy: JSON.stringify(publicReadPolicy),
      }),
    );
  }

  async ensurePrivateBucketExists(): Promise<void> {
    try {
      await this.client.send(
        new HeadBucketCommand({ Bucket: Environment.S3_ORIGINALS_BUCKET }),
      );
      return;
    } catch (error) {
      if (!isBucketNotFound(error)) throw error;
    }

    try {
      await this.client.send(
        new CreateBucketCommand({ Bucket: Environment.S3_ORIGINALS_BUCKET }),
      );
    } catch (error) {
      if (!isBucketAlreadyCreated(error)) throw error;
    }
  }

  async putObject(
    key: string,
    body: Buffer,
    contentType: string,
  ): Promise<string> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: Environment.S3_BUCKET,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );

    return this.getPublicObjectUrl(key);
  }

  async putPrivateObject(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: Environment.S3_ORIGINALS_BUCKET,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
  }

  async getPrivateObject(key: string): Promise<Buffer> {
    const result = await this.client.send(
      new GetObjectCommand({
        Bucket: Environment.S3_ORIGINALS_BUCKET,
        Key: key,
      }),
    );
    if (!result.Body) throw new Error("Stored original image has no body");
    return Buffer.from(await result.Body.transformToByteArray());
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: Environment.S3_BUCKET,
        Key: key,
      }),
    );
  }

  getPublicObjectUrl(key: string): string {
    const baseUrl = Environment.S3_PUBLIC_BASE_URL.replace(/\/+$/, "");
    const encodedKey = key.split("/").map(encodeURIComponent).join("/");

    return `${baseUrl}/${encodeURIComponent(Environment.S3_BUCKET)}/${encodedKey}`;
  }
}
