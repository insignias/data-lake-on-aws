import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

const accountId = aws.getCallerIdentity().then((id) => id.accountId);

// S3 bucket for raw data lake storage
const rawBucket = new aws.s3.BucketV2("datalake-raw", {
  bucket: pulumi.interpolate`datalake-raw-${accountId}`,
  forceDestroy: true,
});

// new aws.s3.BucketVersioningV2("raw-versioning", {
//   bucket: rawBucket.id,
//   versioningConfiguration: { status: "Enabled" },
// });

new aws.s3.BucketPublicAccessBlock("raw-public-access-block", {
  bucket: rawBucket.id,
  blockPublicAcls: true,
  blockPublicPolicy: true,
  ignorePublicAcls: true,
  restrictPublicBuckets: true,
});

new aws.s3.BucketServerSideEncryptionConfigurationV2("raw-encryption", {
  bucket: rawBucket.id,
  rules: [
    {
      applyServerSideEncryptionByDefault: { sseAlgorithm: "AES256" },
    },
  ],
});

// S3 bucket for Athena query results
const resultsBucket = new aws.s3.BucketV2("athena-results", {
  bucket: pulumi.interpolate`datalake-athena-results-${accountId}`,
  forceDestroy: true,
});

new aws.s3.BucketServerSideEncryptionConfigurationV2("results-encryption", {
  bucket: resultsBucket.id,
  rules: [
    {
      applyServerSideEncryptionByDefault: { sseAlgorithm: "AES256" },
    },
  ],
});

new aws.s3.BucketPublicAccessBlock("results-public-access-block", {
  bucket: resultsBucket.id,
  blockPublicAcls: true,
  blockPublicPolicy: true,
  ignorePublicAcls: true,
  restrictPublicBuckets: true,
});

// Glue Database
const glueDatabase = new aws.glue.CatalogDatabase(
  "ecommerce-db",
  {
    name: "ecommerce_db",
  },
  { deleteBeforeReplace: true }
);

// IAM role for Glue Crawler
const crawlerRole = new aws.iam.Role("glue-crawler-role", {
  assumeRolePolicy: JSON.stringify({
    Version: "2012-10-17",
    Statement: [
      {
        Effect: "Allow",
        Principal: { Service: "glue.amazonaws.com" },
        Action: "sts:AssumeRole",
      },
    ],
  }),
});

new aws.iam.RolePolicyAttachment("glue-service-policy", {
  role: crawlerRole.name,
  policyArn: "arn:aws:iam::aws:policy/service-role/AWSGlueServiceRole",
});

new aws.iam.RolePolicy("crawler-s3-policy", {
  role: crawlerRole.id,
  policy: rawBucket.arn.apply((bucketArn: string) =>
    JSON.stringify({
      Version: "2012-10-17",
      Statement: [
        {
          Effect: "Allow",
          Action: ["s3:GetObject", "s3:PutObject"],
          Resource: `${bucketArn}/*`,
        },
        {
          Effect: "Allow",
          Action: ["s3:ListBucket"],
          Resource: bucketArn,
        },
      ],
    })
  ),
});

// Glue Crawler
const crawler = new aws.glue.Crawler("ecommerce-crawler", {
  name: "ecommerce-crawler",
  role: crawlerRole.arn,
  databaseName: glueDatabase.name,
  s3Targets: [
    {
      path: pulumi.interpolate`s3://${rawBucket.bucket}/raw/ecommerce/`,
    },
  ],
  schemaChangePolicy: {
    updateBehavior: "UPDATE_IN_DATABASE",
    deleteBehavior: "LOG",
  },
});

// Athena Workgroup
const workgroup = new aws.athena.Workgroup("ecommerce-workgroup", {
  name: "ecommerce-workgroup",
  configuration: {
    resultConfiguration: {
      outputLocation: pulumi.interpolate`s3://${resultsBucket.bucket}/results/`,
    },
    enforceWorkgroupConfiguration: true,
  },
  forceDestroy: true,
});

// Exports
export const rawBucketName = rawBucket.bucket;
export const resultsBucketName = resultsBucket.bucket;
export const glueDatabaseName = glueDatabase.name;
export const crawlerName = crawler.name;
export const workgroupName = workgroup.name;
