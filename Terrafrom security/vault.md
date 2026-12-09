# Vault on EC2 + GitHub Actions OIDC

## Architecture

```text
GitHub Actions
      ↓
GitHub OIDC Token
      ↓
Vault on EC2
      ↓
AWS Secrets Engine
      ↓
Dynamic AWS Credentials
      ↓
Terraform
      ↓
AWS Infrastructure
```

The objective of this lab is to avoid storing permanent AWS access keys directly inside GitHub Actions.

GitHub Actions authenticates to Vault using OIDC/JWT, and Vault generates AWS credentials that Terraform can use.

---

# Important Security Note

The following lab uses:

```text
vault server -dev
Root Token
HTTP on port 8200
Public EC2 IP
```

This configuration is suitable only for learning and testing.

For a real production Vault deployment, use:

```text
Persistent Vault storage
TLS / HTTPS
Restricted network access
Proper unseal mechanism
Non-root operational tokens
Approved authentication policies
Backup / recovery
Monitoring
```

Never expose a production Vault server directly to the internet with unrestricted access.

---

# Step 1 — Launch EC2 for Vault

Create an EC2 instance.

Example configuration:

```text
AMI: Ubuntu 22.04
Instance Type: t2.micro
Purpose: Vault Lab Server
```

## Security Group

Allow:

```text
SSH   22    → Your IP only
Vault 8200  → Restricted source
```

For a temporary lab only, port `8200` may be opened for testing.

Do not use:

```text
0.0.0.0/0
```

for a real production Vault deployment.

---

# Step 2 — Connect to EC2

```bash
ssh -i your-key.pem ubuntu@EC2_PUBLIC_IP
```

Verify:

```bash
hostname
whoami
```

Expected user:

```text
ubuntu
```

---

# Step 3 — Install Required Packages

```bash
sudo apt update
```

```bash
sudo apt install -y unzip wget
```

---

# Step 4 — Download Vault

This lab example uses Vault `1.15.5`.

```bash
wget https://releases.hashicorp.com/vault/1.15.5/vault_1.15.5_linux_amd64.zip
```

Extract:

```bash
unzip vault_1.15.5_linux_amd64.zip
```

Move binary:

```bash
sudo mv vault /usr/local/bin/
```

Verify:

```bash
vault version
```

---

# Step 5 — Start Vault Dev Server

For this lab:

```bash
vault server -dev \
  -dev-root-token-id="root" \
  -dev-listen-address="0.0.0.0:8200"
```

Vault will listen on:

```text
0.0.0.0:8200
```

Keep this terminal running.

---

# Step 6 — Open Another SSH Session

Connect again:

```bash
ssh -i your-key.pem ubuntu@EC2_PUBLIC_IP
```

Set Vault address:

```bash
export VAULT_ADDR='http://127.0.0.1:8200'
```

Verify:

```bash
vault status
```

Login:

```bash
vault login root
```

---

# Step 7 — Enable AWS Secrets Engine

Run:

```bash
vault secrets enable aws
```

Verify:

```bash
vault secrets list
```

You should see:

```text
aws/
```

---

# Step 8 — Configure AWS Connection

For this lab, Vault needs AWS credentials that have sufficient permissions to create the requested dynamic credentials.

Do not hard-code real production credentials into README files.

Example:

```bash
vault write aws/config/root \
  access_key="AWS_ACCESS_KEY_ID" \
  secret_key="AWS_SECRET_ACCESS_KEY" \
  region="us-east-1"
```

Architecture:

```text
Vault
  ↓
AWS Root Configuration
  ↓
AWS IAM
```

---

# Step 9 — Create Vault AWS Role

Create:

```bash
vault write aws/roles/terraform-role \
  credential_type=iam_user \
  policy_document=-<<'EOF'
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "s3:*",
      "Resource": "*"
    }
  ]
}
EOF
```

This creates a Vault role named:

```text
terraform-role
```

The role allows generated credentials to work with S3.

---

# Step 10 — Test Dynamic AWS Credentials

Run:

```bash
vault read aws/creds/terraform-role
```

Example output:

```text
Key                Value
---                -----
lease_id           aws/creds/terraform-role/...
lease_duration     ...
access_key          AKIA...
secret_key          ...
```

Important:

Do not copy these credentials into GitHub Secrets manually.

The purpose is for Vault to generate them dynamically.

---

# Step 11 — Enable JWT Authentication

GitHub Actions will authenticate to Vault using GitHub OIDC.

Enable JWT auth:

```bash
vault auth enable jwt
```

Verify:

```bash
vault auth list
```

Expected:

```text
jwt/
```

---

# Step 12 — Configure GitHub OIDC

Run:

```bash
vault write auth/jwt/config \
  oidc_discovery_url="https://token.actions.githubusercontent.com" \
  bound_issuer="https://token.actions.githubusercontent.com"
```

Architecture:

```text
GitHub Actions
      ↓
GitHub OIDC Provider
      ↓
JWT
      ↓
Vault
```

---

# Step 13 — Create Vault Policy

Create a policy that allows GitHub Actions to read AWS credentials from the Vault role.

```bash
vault policy write terraform-policy - <<'EOF'
path "aws/creds/terraform-role" {
  capabilities = ["read"]
}
EOF
```

Verify:

```bash
vault policy read terraform-policy
```

Expected:

```text
path "aws/creds/terraform-role" {
  capabilities = ["read"]
}
```

---

# Step 14 — Bind GitHub Repository to Vault

Replace:

```text
YOUR_GITHUB_USER
YOUR_REPOSITORY
```

with your actual GitHub account and repository.

Create JWT role:

```bash
vault write auth/jwt/role/gh-actions-role - <<'EOF'
{
  "role_type": "jwt",
  "bound_audiences": [
    "https://github.com/YOUR_GITHUB_USER"
  ],
  "user_claim": "sub",
  "bound_claims_type": "glob",
  "bound_claims": {
    "sub": "repo:YOUR_GITHUB_USER/YOUR_REPOSITORY:*"
  },
  "token_policies": [
    "terraform-policy"
  ],
  "token_ttl": "1h"
}
EOF
```

Example relationship:

```text
GitHub Repository
       ↓
gh-actions-role
       ↓
terraform-policy
       ↓
aws/creds/terraform-role
```

---

# Step 15 — Verify JWT Role

```bash
vault read auth/jwt/role/gh-actions-role
```

Check:

```text
Role Type
Bound Audience
Bound Claims
Token Policy
Token TTL
```

---

# Step 16 — Terraform Project Structure

Example:

```text
project/
│
├── .github/
│   └── workflows/
│       └── terraform.yml
│
└── terraform/
    └── main.tf
```

---

# Step 17 — Terraform Code

Create:

```text
terraform/main.tf
```

Add:

```hcl
terraform {
  required_providers {

    aws = {
      source = "hashicorp/aws"
    }

    random = {
      source = "hashicorp/random"
    }
  }
}

provider "aws" {
  region = "us-east-1"
}

resource "random_id" "bucket_suffix" {
  byte_length = 4
}

resource "aws_s3_bucket" "test_bucket" {

  bucket = "vault-demo-bucket-${random_id.bucket_suffix.hex}"

}
```

This creates:

```text
Random Suffix
      ↓
Unique S3 Bucket Name
      ↓
AWS S3 Bucket
```

---

# Step 18 — GitHub Actions Workflow

Create:

```text
.github/workflows/terraform.yml
```

Add:

```yaml
name: Terraform Deployment

on:
  push:

permissions:
  id-token: write
  contents: read

jobs:

  deploy:

    runs-on: ubuntu-latest

    defaults:
      run:
        working-directory: ./terraform

    steps:

      - name: Checkout Repository
        uses: actions/checkout@v4


      - name: Fetch AWS Credentials from Vault
        uses: hashicorp/vault-action@v3

        with:

          url: http://YOUR_EC2_PUBLIC_IP:8200

          role: gh-actions-role

          method: jwt

          jwtGithubAudience: https://github.com/YOUR_GITHUB_USER

          secrets: |

            aws/creds/terraform-role access_key | AWS_ACCESS_KEY_ID ;

            aws/creds/terraform-role secret_key | AWS_SECRET_ACCESS_KEY


      - name: Setup Terraform
        uses: hashicorp/setup-terraform@v3


      - name: Terraform Init
        run: terraform init


      - name: Terraform Plan
        run: terraform plan


      - name: Terraform Apply
        run: terraform apply -auto-approve
```

Replace:

```text
YOUR_EC2_PUBLIC_IP

YOUR_GITHUB_USER
```

with your actual values.

---

# Step 19 — Why `permissions` Is Required

GitHub workflow contains:

```yaml
permissions:

  id-token: write

  contents: read
```

Meaning:

```text
id-token: write
      ↓
GitHub workflow can request OIDC JWT

contents: read
      ↓
Workflow can checkout repository
```

GitHub OIDC avoids storing a permanent Vault authentication token in GitHub.

---

# Step 20 — GitHub Actions Authentication Flow

Complete flow:

```text
Developer Pushes Code
         ↓
GitHub Actions Starts
         ↓
GitHub Generates OIDC JWT
         ↓
JWT Sent to Vault
         ↓
Vault Validates Repository
         ↓
Vault Issues Vault Token
         ↓
GitHub Reads:
aws/creds/terraform-role
         ↓
Vault Generates AWS Credentials
         ↓
Environment Variables Created
         ↓
Terraform Uses Credentials
         ↓
AWS Resources Created
```

---

# Step 21 — GitHub Environment Variables

Vault Action exports:

```text
AWS_ACCESS_KEY_ID

AWS_SECRET_ACCESS_KEY
```

Terraform AWS provider automatically looks for these standard environment variables.

Therefore Terraform code does not need:

```hcl
access_key = "..."
secret_key = "..."
```

This is the key security benefit.

---

# Step 22 — Push Code to GitHub

Example:

```bash
git add .
```

```bash
git commit -m "Add Vault Terraform deployment"
```

```bash
git push
```

The GitHub Actions workflow should start.

---

# Step 23 — Check GitHub Actions

Open:

```text
GitHub Repository
      ↓
Actions
      ↓
Terraform Deployment
```

Verify steps:

```text
Checkout Repository

Fetch AWS Credentials from Vault

Setup Terraform

Terraform Init

Terraform Plan

Terraform Apply
```

---

# Step 24 — Verify AWS Resource

After successful deployment:

```bash
aws s3 ls
```

Or check AWS Console:

```text
AWS Console
   ↓
S3
   ↓
vault-demo-bucket-XXXXXXXX
```

---

# Step 25 — Verify Vault Credentials

On Vault server:

```bash
vault list aws/creds
```

For a fresh credential test:

```bash
vault read aws/creds/terraform-role
```

Do not expose the returned credentials in screenshots.

---

# Screenshot Evidence

## Screenshot 1 — Vault Installed

```bash
vault version
```

Suggested filename:

```text
01_Vault_Version.png
```

---

## Screenshot 2 — Vault Server Running

```bash
vault status
```

Suggested:

```text
02_Vault_Status.png
```

---

## Screenshot 3 — AWS Secrets Engine

```bash
vault secrets list
```

Suggested:

```text
03_AWS_Secrets_Engine.png
```

---

## Screenshot 4 — Terraform Role

```bash
vault read aws/roles/terraform-role
```

Suggested:

```text
04_Terraform_Role.png
```

---

## Screenshot 5 — Dynamic Credentials

Run:

```bash
vault read aws/creds/terraform-role
```

Before taking the screenshot, hide or redact:

```text
access_key
secret_key
```

Suggested:

```text
05_Dynamic_AWS_Credentials.png
```

---

## Screenshot 6 — JWT Authentication

```bash
vault auth list
```

Suggested:

```text
06_Vault_JWT_Auth.png
```

---

## Screenshot 7 — Vault Policy

```bash
vault policy read terraform-policy
```

Suggested:

```text
07_Vault_Policy.png
```

---

## Screenshot 8 — GitHub JWT Role

```bash
vault read auth/jwt/role/gh-actions-role
```

Suggested:

```text
08_GitHub_Vault_Role.png
```

---

## Screenshot 9 — GitHub Actions Workflow

Take a screenshot showing:

```text
Fetch AWS Credentials from Vault
Terraform Init
Terraform Plan
Terraform Apply
```

Suggested:

```text
09_GitHub_Actions_Success.png
```

---

## Screenshot 10 — Terraform Deployment

Capture the successful Terraform output.

Suggested:

```text
10_Terraform_Apply.png
```

---

## Screenshot 11 — AWS S3 Bucket

Take a screenshot of the generated S3 bucket.

Suggested:

```text
11_AWS_S3_Verification.png
```

---

# Troubleshooting

## Error — Vault Connection Refused

Check:

```bash
ss -lntp | grep ':8200'
```

Then:

```bash
curl http://127.0.0.1:8200/v1/sys/health
```

Check EC2 Security Group.

---

## Error — Permission Denied from Vault

Check policy:

```bash
vault policy read terraform-policy
```

Check JWT role:

```bash
vault read auth/jwt/role/gh-actions-role
```

---

## Error — JWT Audience Error

Check:

```text
bound_audiences
```

in Vault and:

```yaml
jwtGithubAudience:
```

in GitHub Actions.

They must be aligned.

---

## Error — GitHub Repository Not Allowed

Check:

```bash
vault read auth/jwt/role/gh-actions-role
```

Verify:

```text
repo:YOUR_GITHUB_USER/YOUR_REPOSITORY:*
```

matches the repository running the workflow.

---

## Error — AWS Access Denied

Check the Vault AWS role:

```bash
vault read aws/roles/terraform-role
```

Also verify that the AWS identity configured under:

```text
aws/config/root
```

has the required IAM permissions.

---

# Security Improvements for Production

The lab architecture is:

```text
Internet
    ↓
EC2 Public IP
    ↓
Vault Dev Server
```

A real production architecture should look more like:

```text
GitHub / Trusted Runner
        ↓
Secure Network Path
        ↓
TLS / HTTPS
        ↓
Production Vault
        ↓
AWS IAM / STS
```

Production improvements include:

```text
Do not use Vault dev mode

Do not use root token for normal operations

Do not expose port 8200 to 0.0.0.0/0

Use HTTPS/TLS

Use persistent Vault storage

Use auto-unseal or approved unseal procedure

Use least-privilege Vault policies

Use least-privilege AWS IAM permissions

Restrict GitHub repository/branch/environment claims

Enable audit logging

Enable monitoring and alerting

Have backup and recovery procedures
```

---

# Important Note About AWS Credential Type

The example role uses:

```text
credential_type=iam_user
```

This means Vault dynamically creates IAM credentials and manages them through a Vault lease.

If the objective specifically requires AWS STS session credentials, Vault also supports credential types such as:

```text
assumed_role
federation_token
session_token
```

The exact credential model should be selected according to the production security design.

---

# Key Takeaway

```text
Without Vault

GitHub
   ↓
Permanent AWS Keys
   ↓
Terraform
   ↓
AWS
```

Better architecture:

```text
GitHub Actions
      ↓
OIDC
      ↓
Vault
      ↓
Dynamic AWS Credentials
      ↓
Terraform
      ↓
AWS
```

Main lesson:

> **GitHub authenticates using OIDC, Vault controls access and generates AWS credentials, and Terraform uses those credentials without hard-coding permanent AWS keys in the repository.**
