# S3 Backend Setup for Pulumi

## Quick Setup

1. **Run the setup script:**

   ```bash
   ./setup-s3-backend.sh
   ```

2. **Login to S3 backend:**

   ```bash
   pulumi login s3://pulumi-state-<your-account-id>
   ```

3. **Verify:**
   ```bash
   pulumi whoami -v
   ```

## Manual Setup (if needed)

```bash
# Set variables
BUCKET_NAME="pulumi-state-$(aws sts get-caller-identity --query Account --output text)"

# Create and configure bucket
aws s3 mb s3://$BUCKET_NAME
aws s3api put-bucket-versioning --bucket $BUCKET_NAME --versioning-configuration Status=Enabled
aws s3api put-bucket-encryption --bucket $BUCKET_NAME --server-side-encryption-configuration '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'

# Login
pulumi login s3://$BUCKET_NAME
```

## Migrate Existing State

If you already have a stack:

```bash
# Export current state
pulumi stack export --file state.json

# Login to S3 backend
pulumi login s3://pulumi-state-<account-id>

# Import state
pulumi stack import --file state.json
```

## Switch Back to Local

```bash
pulumi logout
pulumi login --local
```