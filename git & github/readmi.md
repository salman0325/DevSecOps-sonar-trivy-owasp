
The project will include:

- Git and GitHub setup.
- `.env` and database password protection.
- `.gitignore`.
- Native Git pre-commit hooks.
- Pre-commit framework.
- Gitleaks secret detection.
- Scanning existing Git history.
- GitHub Actions automated repository scanning.
- GitHub branch protection.
- CODEOWNERS configuration.
- Code Owner reviews from two people.
- Mandatory two approvals before merging.
- GitHub collaborators and RBAC.
- Go project structure and `go.mod`.
- Test files, including a deliberately fake secret for testing Gitleaks.
- Complete practical implementation and verification.

I'll use placeholders for GitHub usernames and fake credentials so you can safely practise without exposing real secrets.

Below is the complete README content. Save it as `README.md` in your GitHub repository.

Complete DevSecOps GitHub Security Project – README.md

# DevSecOps Practical Project – Git & GitHub Security

A complete hands-on DevSecOps implementation using Git, GitHub, Gitleaks, Pre-Commit Hooks, GitHub Actions, Branch Protection, CODEOWNERS, RBAC, and Go.

---

# 1\. Project Overview

## Objectives

This project demonstrates how to secure a software development workflow using DevSecOps practices.

We will implement:

1. Git repository management.
2. Environment variable protection.
3. Database credential security.
4. Git ignore configuration.
5. Native Git pre-commit hooks.
6. Pre-commit framework.
7. Gitleaks secret detection.
8. Git history scanning.
9. Automated GitHub Actions security scanning.
10. GitHub branch protection.
11. Mandatory pull request reviews.
12. Two-person approval policy.
13. CODEOWNERS configuration.
14. GitHub collaborators and RBAC.
15. Go application with `go.mod`.

## Technologies

| Technology | Purpose |
| --- | --- |
| Git | Version control |
| GitHub | Remote repository |
| Gitleaks | Secret detection |
| Pre-commit | Automated Git hooks |
| GitHub Actions | CI/CD security automation |
| Go | Sample application |
| CODEOWNERS | Automatic code review requests |
| Branch Rulesets | Branch protection |
| RBAC | Access management |

---

# 2\. Project Architecture

text

```text
Developer
   |
   |
   v
Local Git Repository
   |
   |
   +---- .gitignore
   |
   +---- .env Protection
   |
   +---- Pre-Commit Hook
   |
   +---- Gitleaks
   |
   v
Git Commit
   |
   v
GitHub Repository
   |
   |
   +---- GitHub Actions
   |        |
   |        +---- Gitleaks Scan
   |        +---- Git History Scan
   |
   v
Create Pull Request
   |
   |
   +---- CODEOWNERS
   |
   +---- Reviewer 1
   |
   +---- Reviewer 2
   |
   v
Two Approvals Required
   |
   v
Branch Protection
   |
   v
Merge into Main
```

---

# 3\. Create the Project

Create a project directory:

bash

```bash
mkdir devsecops-project

cd devsecops-project

git init
```

Create the Go project:

bash

```bash
go mod init example.com/devsecops-project
```

This creates a `go.mod` file.

Example:

go

```go
module example.com/devsecops-project

go 1.22
```

Create the application:

bash

```bash
mkdir app

vim app/main.go
```

Add:

go

```go
package main

import "fmt"

func main() {
    fmt.Println("DevSecOps Security Project Running!")
}
```

Run the application:

bash

```bash
go run ./app
```

---

# 4\. Create .env File and Store Database Credentials

Create an environment file:

bash

```bash
touch .env

vim .env
```

Add dummy local development credentials:

env

```env
DB_HOST=localhost
DB_PORT=5432
DB_USER=admin
DB_PASSWORD=LocalPracticePassword123
DB_NAME=devsecops_db

AWS_ACCESS_KEY_ID=EXAMPLE_ACCESS_KEY
AWS_SECRET_ACCESS_KEY=EXAMPLE_SECRET_VALUE
```

Important:

- Never push `.env` to GitHub.
- Never store real production credentials in Git.
- Use a secret manager or GitHub Secrets for deployment credentials.
- Rotate any real credentials that are accidentally exposed.

## Create .env.example

bash

```bash
touch .env.example
```

Add:

env

```env
DB_HOST=
DB_PORT=
DB_USER=
DB_PASSWORD=
DB_NAME=

AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
```

This file contains placeholders, not real credentials.

---

# 5\. Configure .gitignore

Create:

bash

```bash
vim .gitignore
```

Add:

gitignore

```gitignore
# Environment files
.env
.env.*
!.env.example

# Go build files
*.exe
*.out
*.test

# IDE files
.vscode/
.idea/

# Logs
*.log

# Temporary files
*.tmp

# OS files
.DS_Store
Thumbs.db
```

Check:

bash

```bash
git status
```

The `.env` file should not appear as an untracked file.

If `.env` was previously tracked:

bash

```bash
git rm --cached .env
```

Remember: `.gitignore` does not remove secrets from Git history.

---

# 6\. Configure Native Git Pre-Commit Hook

Git supports native hooks that run before a commit.

Navigate to:

bash

```bash
cd .git/hooks
```

Create the hook:

bash

```bash
vim pre-commit
```

Add:

bash

```bash
#!/bin/bash

echo "Running Git security checks..."

if ! command -v gitleaks >/dev/null 2>&1; then
    echo "Gitleaks is not installed."
    exit 1
fi

gitleaks protect --staged --verbose

if [ $? -ne 0 ]; then
    echo "Secret detected. Commit blocked!"
    exit 1
fi

echo "Security check passed."
exit 0
```

Make executable:

bash

```bash
chmod +x pre-commit
```

Return to project:

bash

```bash
cd ../..
```

Important: This is an alternative native-hook implementation. In the next section, we will use the Pre-Commit framework instead. Do not maintain two competing hooks in the same `.git/hooks/pre-commit` file.

---

# 7\. Install Pre-Commit Framework

Install:

bash

```bash
pip install pre-commit
```

Check:

bash

```bash
pre-commit --version
```

Create configuration:

bash

```bash
vim .pre-commit-config.yaml
```

Add:

yaml

```yaml
repos:
  - repo: https://github.com/gitleaks/gitleaks
    rev: v8.24.2
    hooks:
      - id: gitleaks
```

Install:

bash

```bash
pre-commit install
```

Now Gitleaks will automatically execute before Git commits.

Run manually:

bash

```bash
pre-commit run --all-files
```

This checks all files supported by the configured hook.

---

# 8\. Install Gitleaks

Gitleaks is a secret detection tool.

It identifies exposed credentials such as:

- API keys.
- Database passwords.
- AWS credentials.
- GitHub tokens.
- Private keys.
- Other sensitive information.

Official repository:

https://github.com/gitleaks/gitleaks

Check installation:

bash

```bash
gitleaks version
```

Scan files:

bash

```bash
gitleaks dir .
```

Scan Git history:

bash

```bash
gitleaks detect --source . --verbose
```

Git history scanning is important because a developer might have committed a secret several days or months ago.

Removing the secret from the latest version of a file does not remove it from previous commits.

---

# 9\. Test Gitleaks Secret Detection

Create a test directory:

bash

```bash
mkdir -p tests
```

Create a dummy secret:

bash

```bash
vim tests/secret-test.txt
```

Add this fake GitHub token:

text

```text
ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890
```

This is deliberately fake test data. Never use an actual GitHub token.

Run:

bash

```bash
gitleaks dir .
```

Expected result:

text

```text
Secret detected!
```

The exact output depends on the Gitleaks version.

## Test the Pre-Commit Hook

bash

```bash
git add tests/secret-test.txt

git commit -m "Testing Gitleaks"
```

Expected:

text

```text
Secret detected.
Commit blocked.
```

After testing, remove the dummy secret:

bash

```bash
git reset

rm tests/secret-test.txt
```

Do not commit this test secret to your actual repository.

---

# 10\. Scan Previously Committed Secrets

Sometimes a developer accidentally pushes a secret to GitHub.

Even after deleting the secret from the latest file, it may remain in Git history.

Run:

bash

```bash
gitleaks detect --source . --verbose
```

This scans the repository's Git history.

For an isolated historical-scanning exercise, use a temporary test repository:

bash

```bash
mkdir gitleaks-history-lab

cd gitleaks-history-lab

git init

git config user.name "Security Lab"

git config user.email "security-lab@example.com"

echo "ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890" > leak.txt

git add leak.txt

git -c core.hooksPath=/dev/null commit -m "Historical secret test"

gitleaks detect --source . --verbose
```

The temporary repository deliberately bypasses local hooks to demonstrate historical detection.

Delete the lab afterward:

bash

```bash
cd ..

rm -rf gitleaks-history-lab
```

---

# 11\. GitHub Actions – Automated Gitleaks Scanning

Now we will configure GitHub Actions to scan the repository automatically.

Create the workflow directory:

bash

```bash
mkdir -p .github/workflows
```

Create:

bash

```bash
vim .github/workflows/gitleaks.yml
```

Add:

yaml

```yaml
name: Gitleaks Security Scan

on:
  push:
    branches:
      - "**"

  pull_request:
    branches:
      - main

  schedule:
    - cron: "0 0 * * *"

  workflow_dispatch:

permissions:
  contents: read

jobs:
  gitleaks:
    name: Secret Detection
    runs-on: ubuntu-latest

    steps:
      - name: Checkout Repository
        uses: actions/checkout@v4
        with:
          fetch-depth: 0

      - name: Run Gitleaks
        uses: gitleaks/gitleaks-action@v2
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

## Understanding the Workflow

| Configuration | Function |
| --- | --- |
| Push | Scan after code is pushed |
| Pull Request | Scan changes before merging |
| Schedule | Daily security scanning |
| Workflow Dispatch | Manual scanning |
| Fetch-depth 0 | Fetch complete Git history |
| Gitleaks | Detect exposed secrets |

The workflow should be tested to verify that the action scans the intended Git history and branches.

For production, pin third-party actions to verified full commit SHAs and maintain an update process.

---

# 12\. GitHub Repository Setup

Create a repository on GitHub.

Example:

text

```text
devsecops-project
```

Connect your local repository:

bash

```bash
git remote add origin YOUR_GITHUB_REPOSITORY_URL
```

Check:

bash

```bash
git remote -v
```

Add files:

bash

```bash
git add .
```

Check:

bash

```bash
git status
```

Commit:

bash

```bash
git commit -m "Initial DevSecOps implementation"
```

Push:

bash

```bash
git branch -M main

git push -u origin main
```

---

# 13\. Create Feature Branches

Developers should work on feature branches instead of pushing directly to main.

Create a feature branch:

bash

```bash
git checkout -b feature/login
```

Make changes and commit:

bash

```bash
git add .

git commit -m "Add login feature"
```

Push:

bash

```bash
git push -u origin feature/login
```

Now create a Pull Request on GitHub.

Target branch:

text

```text
main
```

Source branch:

text

```text
feature/login
```

---

# 14\. GitHub Branch Protection

We will prevent developers from directly pushing code into the main branch.

Navigate:

text

```text
GitHub Repository
       |
       v
Settings
       |
       v
Rules
       |
       v
Rulesets
       |
       v
New Branch Ruleset
```

Create:

text

```text
Ruleset Name: Main Branch Protection
```

Set enforcement status:

text

```text
Active
```

Target branch:

text

```text
main
```

Enable:

- Require a pull request before merging.
- Require approvals.
- Require status checks to pass.
- Require conversation resolution.
- Block force pushes.
- Restrict deletions.

This makes the pull request workflow mandatory.

---

# 15\. Mandatory Two-Person Pull Request Approval

Under:

text

```text
Settings
  |
  Rules
  |
  Rulesets
  |
  Main Branch Protection
```

Enable:

text

```text
Require a pull request before merging
```

Set:

text

```text
Required approvals: 2
```

Recommended additional settings:

text

```text
Dismiss stale approvals: Enabled

Require approval of the most recent reviewable push: Enabled

Require conversation resolution: Enabled
```

Expected workflow:

text

```text
Developer 1
     |
     v
Create Feature Branch
     |
     v
Push Code
     |
     v
Create Pull Request
     |
     |
     +-------------------+
     |                   |
     v                   v
Reviewer 1           Reviewer 2
     |                   |
     v                   v
Approve              Approve
     |                   |
     +---------+---------+
               |
               v
       Two Approvals
               |
               v
       Gitleaks Check
               |
               v
       All Checks Passed
               |
               v
          Merge Main
```

Important: Two required approvals means two eligible reviewers must approve. It does not automatically guarantee that two particular usernames must approve.

For a policy requiring approval from two specific individuals, additional enforcement through a GitHub App or custom automation is necessary.

---

# 16\. CODEOWNERS – Automatically Request Two Reviewers

CODEOWNERS allows you to assign code ownership to specific GitHub users or teams.

Create:

bash

```bash
mkdir -p .github

vim .github/CODEOWNERS
```

Add:

text

```text
# All repository files
* @github-username1 @github-username2

# Go application
/app/ @github-username1 @github-username2

# GitHub Actions workflows
/.github/workflows/ @github-username1 @github-username2

# Security configuration
/.pre-commit-config.yaml @github-username1 @github-username2

# Go module
/go.mod @github-username1 @github-username2

# CODEOWNERS file itself
/.github/CODEOWNERS @github-username1 @github-username2
```

Replace:

text

```text
@github-username1
@github-username2
```

With the actual GitHub usernames.

Example:

text

```text
* @alice-dev @bob-dev
```

## Enable CODEOWNERS Review

Navigate:

text

```text
Settings
    |
Rules
    |
Rulesets
    |
Main Branch Protection
```

Enable:

text

```text
Require review from Code Owners
```

Now GitHub can automatically request reviews from the listed code owners when a pull request changes their owned files.

Important:

CODEOWNERS automatically requests reviews. It does not independently require every listed owner to approve.

Combine it with the two-approval requirement to enforce two approvals from eligible reviewers.

## Request Reviewers Manually

You can also manually assign reviewers:

text

```text
Open Pull Request
       |
       v
Reviewers Section
       |
       v
Click Request
       |
       +---- Select Reviewer 1
       |
       +---- Select Reviewer 2
```

Both users must have appropriate repository access to review.

---

# 17\. GitHub Collaborators and RBAC

RBAC means Role-Based Access Control.

It controls what each developer can do inside the repository.

Navigate:

text

```text
Repository
    |
Settings
    |
Collaborators and Teams
    |
Add People
```

Invite users by their GitHub usernames.

## Recommended RBAC Structure

| User | Role | Responsibility |
| --- | --- | --- |
| DevOps Admin | Admin | Manage repository |
| Senior Developer | Write | Review and develop |
| Developer 1 | Write | Feature development |
| Developer 2 | Write | Feature development |
| Security Reviewer | Write | Security review |
| Auditor | Read | Read-only access |

## GitHub Permission Levels

| Permission | Access |
| --- | --- |
| Read | View repository |
| Triage | Manage issues and pull requests |
| Write | Push code and contribute |
| Maintain | Manage repository without full administration |
| Admin | Full repository administration |

Follow the principle of least privilege: give each person only the permissions they need.

---

# 18\. Go Project – go.mod

The `go.mod` file defines the Go module and its dependencies.

Example:

go

```go
module example.com/devsecops-project

go 1.22
```

Check the Go version:

bash

```bash
go version
```

Check module configuration:

bash

```bash
go mod tidy
```

Verify dependencies:

bash

```bash
go list -m all
```

Run the application:

bash

```bash
go run ./app
```

Expected output:

text

```text
DevSecOps Security Project Running!
```

---

# 19\. Final Repository Structure

Your final project should look like this:

text

```text
devsecops-project/
│
├── .github/
│   │
│   ├── workflows/
│   │   └── gitleaks.yml
│   │
│   └── CODEOWNERS
│
├── app/
│   └── main.go
│
├── tests/
│
├── .env
│
├── .env.example
│
├── .gitignore
│
├── .pre-commit-config.yaml
│
├── go.mod
│
├── go.sum
│
└── README.md
```

Note: `.env` exists locally but must not be committed. `go.sum` is generated when Go dependencies are added.

---

# 20\. Complete Testing Checklist

Use this checklist to verify your implementation.

| No. | Practical Task | Expected Result |
| --- | --- | --- |
| 1 | Create Git repository | Repository initialized |
| 2 | Create `.env` | Environment variables stored locally |
| 3 | Configure `.gitignore` | `.env` ignored |
| 4 | Create `.env.example` | Safe template available |
| 5 | Install Gitleaks | Tool installed |
| 6 | Configure pre-commit | Hook installed |
| 7 | Test fake secret | Secret detected |
| 8 | Test Git commit | Commit blocked |
| 9 | Scan Git history | Historical secrets detected |
| 10 | Create GitHub workflow | Workflow configured |
| 11 | Push repository | GitHub receives code |
| 12 | Create feature branch | Branch created |
| 13 | Create pull request | PR opened |
| 14 | Configure CODEOWNERS | Reviewers requested |
| 15 | Configure two approvals | Two approvals required |
| 16 | Configure RBAC | Permissions assigned |
| 17 | Protect main branch | Direct pushes blocked |
| 18 | Test Gitleaks workflow | Security check runs |
| 19 | Merge approved PR | Changes merged successfully |
| 20 | Run Go application | Application executes |

---

# 21\. Final DevSecOps Security Rules

The following rules should always be followed:

1. Never push `.env` files to GitHub.
2. Never hardcode database passwords in application code.
3. Always use `.gitignore`.
4. Always enable pre-commit secret scanning.
5. Scan the complete Git history periodically.
6. Run automated Gitleaks scanning through GitHub Actions.
7. Protect the main branch.
8. Require at least two pull request approvals.
9. Use CODEOWNERS for automatic reviewer requests.
10. Give developers only the permissions they need.
11. Require security checks to pass before merging.
12. Rotate credentials immediately if they are exposed.
13. Never commit real API keys or production credentials.
14. Keep security tools and GitHub Actions updated.

---

# 22\. Expected Final Outcome

After completing this practical project, you will have implemented a DevSecOps workflow in which:

- Developers cannot accidentally commit detected secrets without bypassing the local hook.
- Gitleaks can identify secrets in existing Git history.
- GitHub Actions automatically runs security scans.
- Developers work through feature branches.
- Pull requests require two approvals.
- CODEOWNERS automatically requests reviews from designated users.
- Branch protection prevents unauthorized direct pushes.
- RBAC controls collaborator permissions.
- Go application configuration is maintained through `go.mod`.

**Project Completion: GitHub Repository Security Implementation**

This project demonstrates the integration of security into the software development lifecycle (SDLC).

## Additional files you must create

The README explains the implementation, but these are the actual files you should create in the repository:

| File | Purpose |
| --- | --- |
| `.gitignore` | Prevent committing sensitive files |
| `.env` | Local database credentials |
| `.env.example` | Safe environment template |
| `.pre-commit-config.yaml` | Local Gitleaks hook |
| `.github/workflows/gitleaks.yml` | Automated security scanning |
| `.github/CODEOWNERS` | Automatic reviewer assignment |
| `go.mod` | Go module configuration |
| `app/main.go` | Sample Go application |
| `README.md` | Complete project documentation |

**One important point:** CODEOWNERS can request two named reviewers, while the branch ruleset enforces two approvals. Standard GitHub branch protection does not guarantee that both specific people must approve.

