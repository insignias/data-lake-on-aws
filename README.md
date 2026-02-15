# AWS Data Lake Demo with Pulumi

Complete data lake implementation using S3, Glue, and Athena with synthetic ecommerce data.

## Architecture

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐     ┌──────────────┐
│  S3 Raw     │────▶│ Glue Crawler │────▶│    Glue     │────▶│   Athena     │
│  Bucket     │     │              │     │  Database   │     │  Workgroup   │
└─────────────┘     └──────────────┘     └─────────────┘     └──────┬───────┘
                           ▲                                        │
                           │                                        ▼
                    ┌──────────────┐                         ┌──────────────┐
                    │   IAM Role   │                         │ S3 Results   │
                    └──────────────┘                         │   Bucket     │
                                                             └──────────────┘
```

- **S3 raw bucket**: Stores CSV data in partitioned folders
- **S3 results bucket**: Stores Athena query results
- **Glue Database**: `ecommerce_db` catalog
- **Glue Crawler**: Auto-discovers schema from S3 CSVs
- **Athena Workgroup**: Configured for querying with enforced output location
- **Tables**: products, customers, orders

## Prerequisites

- AWS CLI configured with credentials
- Node.js 18+ and npm
- Python 3.8+
- Pulumi CLI installed

## Setup

### 0. Configure S3 Backend (Optional)

By default, Pulumi stores state locally. For team collaboration or production use, configure S3 backend:

```bash
# Create S3 bucket for Pulumi state
./scripts/setup-s3-backend.sh

# Login to S3 backend (use your AWS account ID)
pulumi login s3://pulumi-state-<your-account-id>

# Verify
pulumi whoami -v
```

See [scripts/S3-Backend.md](scripts/S3-Backend.md) for migration and manual setup options.

### 1. Deploy Infrastructure

```bash
cd infra
npm install
export PULUMI_CONFIG_PASSPHRASE=""
pulumi stack init dev
pulumi config set aws:region us-east-1
pulumi up
```

Note the outputs: `rawBucketName`, `resultsBucketName`, `crawlerName`, `workgroupName`

### 2. Generate and Upload Data

```bash
cd ../data-gen
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# Set environment variables from Pulumi outputs
export RAW_BUCKET=$(pulumi stack output rawBucketName -C ../infra)
export AWS_REGION=us-east-1  # Replace with your region

# Generate and upload synthetic data
python generate_data.py --products 100 --customers 500 --orders 1000
```

### 3. Run Glue Crawler

```bash
export CRAWLER_NAME=$(pulumi stack output crawlerName -C ../infra)
aws glue start-crawler --name $CRAWLER_NAME --region $AWS_REGION

# Wait for completion (check status)
aws glue get-crawler --name $CRAWLER_NAME --region $AWS_REGION --query 'Crawler.State'
```

### 4. Query with Athena

```bash
export WORKGROUP=$(pulumi stack output workgroupName -C ../infra)

# Example queries
aws athena start-query-execution \
  --query-string "SELECT * FROM products LIMIT 10" \
  --query-execution-context Database=ecommerce_db \
  --work-group $WORKGROUP \
  --region $AWS_REGION

# Join query
aws athena start-query-execution \
  --query-string "SELECT o.id, o.quantity, p.name, p.price FROM orders o JOIN products p ON o.product_id = p.id LIMIT 20" \
  --query-execution-context Database=ecommerce_db \
  --work-group $WORKGROUP \
  --region $AWS_REGION
```

Or use the AWS Console → Athena → Query Editor with workgroup `ecommerce-workgroup`.

## Cleanup

```bash
cd infra
pulumi destroy
```

## IAM Requirements

The AWS principal running these commands needs:
- S3: CreateBucket, PutObject, GetObject
- Glue: CreateDatabase, CreateCrawler, CreateTable
- IAM: CreateRole, AttachRolePolicy
- Athena: CreateWorkGroup, StartQueryExecution
