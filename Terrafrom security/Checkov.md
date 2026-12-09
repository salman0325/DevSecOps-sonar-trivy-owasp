# Checkov — Terraform Security Scanning

## Problem

Terraform infrastructure deploy kar sakta hai, lekin Terraform by default har security misconfiguration ko warning ke form mein detect nahi karta.

Examples:

- Public S3 buckets
- SSH open to the internet
- Missing encryption
- Insecure network configuration

This can result in insecure infrastructure being deployed if the code is not reviewed properly.

---

## What Is Checkov?

**Checkov** is a static code analysis and security scanning tool for Infrastructure as Code.

It scans Terraform code for security misconfigurations **before infrastructure is deployed**.

Simple flow:

```text
Terraform Code
      ↓
Checkov Scan
      ↓
Security Findings
      ↓
Fix Terraform Code
      ↓
Re-Scan
      ↓
Deploy Secure Infrastructure
```

---

## Step 1 — Install Checkov

Install Checkov using pip:

```bash
pip install checkov
```

Verify the installation:

```bash
checkov --version
```

Expected result:

```text
Checkov version information should be displayed.
```

---

## Step 2 — Create a Terraform Lab Directory

Create a new directory:

```bash
mkdir terraform-checkov-demo
cd terraform-checkov-demo
```

---

## Step 3 — Create Insecure Terraform Code

Create `main.tf`.

> **Note:** This configuration is intentionally insecure for testing purposes only.

```bash
cat <<'EOF' > main.tf

resource "aws_s3_bucket" "public_bucket" {
  bucket = "my-public-demo-bucket"
}

resource "aws_s3_bucket_acl" "public_acl" {
  bucket = aws_s3_bucket.public_bucket.id
  acl    = "public-read"
}

resource "aws_s3_bucket_public_access_block" "public_access" {
  bucket                  = aws_s3_bucket.public_bucket.id
  block_public_acls       = false
  block_public_policy     = false
  ignore_public_acls      = false
  restrict_public_buckets = false
}

EOF
```

The important insecure settings are:

```text
acl = "public-read"

block_public_acls       = false
block_public_policy     = false
ignore_public_acls      = false
restrict_public_buckets = false
```

These settings allow public access-related configuration.

---

## Step 4 — Scan Terraform Code with Checkov

Run:

```bash
checkov -d .
```

Checkov will scan the Terraform files in the current directory.

Possible findings include security issues related to the S3 bucket and public access configuration.

Example concept:

```text
Terraform Code
      ↓
Checkov
      ↓
FAILED Security Checks
      ↓
Public S3 Access Detected
```

### Important Observation

Terraform itself may allow the configuration to be written.

Checkov performs an additional security analysis and identifies insecure configuration before deployment.

---

## Step 5 — Review the Findings

Look for:

```text
PASSED CHECKS
FAILED CHECKS
RESOURCE
FILE
GUIDELINE
```

A failed check means Checkov has identified a security policy violation or insecure configuration.

Example:

```text
Check: S3 bucket should not allow public access
Result: FAILED
```

---

## Step 6 — Fix the Terraform Configuration

Replace the insecure configuration with a secure version:

```bash
cat <<'EOF' > main.tf

resource "aws_s3_bucket" "secure_bucket" {
  bucket = "my-secure-demo-bucket"
}

resource "aws_s3_bucket_public_access_block" "secure_access" {
  bucket                  = aws_s3_bucket.secure_bucket.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

EOF
```

The important security settings are now:

```text
block_public_acls       = true
block_public_policy     = true
ignore_public_acls      = true
restrict_public_buckets = true
```

This blocks public access to the S3 bucket.

---

## Step 7 — Re-Scan the Terraform Code

Run Checkov again:

```bash
checkov -d .
```

Compare the new result with the previous scan.

Expected improvement:

```text
Before Fix
---------
FAILED security checks
Public access configuration detected

After Fix
--------
Public access configuration secured
Fewer or no related critical findings
```

---

## Verification

You can also review the Terraform file:

```bash
cat main.tf
```

Then run:

```bash
checkov -d .
```

This verifies that the secure configuration is being scanned.

---

## Before vs After

| Configuration | Insecure Version | Secure Version |
|---|---|---|
| Public ACL | `public-read` | Removed |
| Block Public ACLs | `false` | `true` |
| Block Public Policy | `false` | `true` |
| Ignore Public ACLs | `false` | `true` |
| Restrict Public Buckets | `false` | `true` |
| Checkov Result | Security findings | Improved security posture |

---

## Screenshot Evidence

Take screenshots at the following points:

### Screenshot 1 — Checkov Installation

```bash
checkov --version
```

Suggested name:

```text
01_Checkov_Version.png
```

### Screenshot 2 — Insecure Terraform Code

```bash
cat main.tf
```

Suggested name:

```text
02_Insecure_Terraform.png
```

### Screenshot 3 — Failed Checkov Scan

```bash
checkov -d .
```

Capture the failed security checks.

Suggested name:

```text
03_Checkov_Failed_Scan.png
```

### Screenshot 4 — Secure Terraform Code

After updating `main.tf`:

```bash
cat main.tf
```

Suggested name:

```text
04_Secure_Terraform.png
```

### Screenshot 5 — Re-Scan Result

```bash
checkov -d .
```

Suggested name:

```text
05_Checkov_Secure_Scan.png
```

---

## Useful Checkov Commands

Scan the current directory:

```bash
checkov -d .
```

Scan a specific Terraform file:

```bash
checkov -f main.tf
```

Show Checkov version:

```bash
checkov --version
```

Get help:

```bash
checkov --help
```

---

## Key Takeaway

```text
Terraform
   ↓
Builds Infrastructure

Checkov
   ↓
Checks Infrastructure Code for Security Issues
```

The main lesson is:

> **Terraform builds infrastructure. Checkov helps identify insecure Terraform configuration before deployment.**

---

## Important Lab Note

The current lab demonstrates an **insecure public S3 configuration**.

An **SSH open to `0.0.0.0/0`** finding requires a Terraform Security Group rule allowing port `22` from the internet. That Security Group resource is not included in the current example, so it should be treated as a separate Checkov exercise.
