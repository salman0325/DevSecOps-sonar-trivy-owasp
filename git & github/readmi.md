# **DevSecOps Practical Lab – Git & GitHub Security**

## **1. Normal Git project without security**

Install tools:

```
sudo apt update
sudo apt install -y git golang-go python3-venv
```

Create project:

```
mkdir devsecops-project
cd devsecops-project
git init -b main
go mod init example.com/devsecops-project
```

Create application:

```
cat > main.go <<'EOF'
package main

import "fmt"

func main() {
    fmt.Println("DevSecOps Project Running!")
}
EOF
```

Test:

```
go run .
```

GitHub par empty test repository create karo aur connect karo:

```
git add .
git commit -m "Initial application"
git remote add origin YOUR_REPOSITORY_URL
git push -u origin main
```

**Result:** Normal application successfully GitHub par push ho gayi.

## **2. Database credentials and .gitignore**

**Without security:**

```
cat > .env <<'EOF'
DB_HOST=localhost
DB_USER=admin
DB_PASSWORD=DummyPassword123
DB_PORT=5432
EOF
```

```
git add .env
git status
```

Result: Git password wali file accept kar raha hai.

**Implement security:**

```
git restore --staged .env
```

```
cat > .gitignore <<'EOF'
.env
.env.*
!.env.example
*.log
*.tmp
EOF
```

Create safe template:

```
cat > .env.example <<'EOF'
DB_HOST=
DB_USER=
DB_PASSWORD=
DB_PORT=
EOF
```

**Test again:**

```
git add .env
```

The following paths are ignored:\
.env

Commit configuration:

```
git add .gitignore .env.example
git commit -m "Protect credentials"
git push
```

**Result:** `.env` GitHub par push nahi hogi through normal Git add.

## **3. Gitleaks secret detection**

**Without security:**

```
echo 'ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890' > secret.txt
git add secret.txt
git status
```

Result: Git fake token wali file accept kar raha hai.

**Implement security:**

```
go install github.com/zricethezav/gitleaks/v8@v8.24.2
export PATH="$PATH:$(go env GOPATH)/bin"
gitleaks version
```

**Test again:**

```
gitleaks dir . --redact
```

RuleID: github-pat\
File: secret.txt\
Leaks found: 1

**Result:** Gitleaks secret detect karega, lekin abhi automatic commit blocking nahi hai.

## **4. Pre-commit security**

**Problem:** Gitleaks manually run karna padta hai.

**Implement security:**

```
python3 -m venv ~/.venvs/devsecops
source ~/.venvs/devsecops/bin/activate
pip install pre-commit
```

```
cat > .pre-commit-config.yaml <<'EOF'
repos:
  - repo: https://github.com/gitleaks/gitleaks
    rev: v8.24.2
    hooks:
      - id: gitleaks
EOF
```

```
pre-commit install
```

**Test with secret:**

```
git commit -m "Test secret commit"
```

Detect hardcoded secrets

Failed

Leaks found: 1

**Test without secret:**

```
git restore --staged secret.txt
rm secret.txt
git add .pre-commit-config.yaml
git commit -m "Enable pre-commit security"
git push
```

Detect hardcoded secrets

Passed

**Result:** Secret detect hone par commit automatically block hogi.

## **5. Git history scanning**

**Problem:** Secret delete karne ke baad bhi previous commits mein exist kar sakta hai.

Separate local test repository create karo:

```
cd ..
mkdir history-lab
cd history-lab
git init
```

```
echo 'ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890' > secret.txt
git add secret.txt
git commit -m "Add dummy secret"
```

Delete secret:

```
git rm secret.txt
git commit -m "Remove dummy secret"
```

**Test current files:**

```
gitleaks dir . --redact
```

**Test Git history:**

```
gitleaks git . --redact
```

| Scan          | Expected result |
| ------------- | --------------- |
| Current files | No leaks        |
| Git history   | Secret detected |

Return to original project:

```
cd ../devsecops-project
```

## **6. GitHub Actions security**

**Problem:** Local pre-commit hook har developer ke laptop par installed hona guaranteed nahi hai.

**Implement security:**

```
mkdir -p .github/workflows
nano .github/workflows/gitleaks.yml
```

Add:

```
name: Security Scan

on: [push, pull_request, workflow_dispatch]

permissions:
  contents: read

jobs:
  gitleaks:
    name: Secret Detection
    runs-on: ubuntu-latest

    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0

      - uses: actions/setup-go@v5
        with:
          go-version: '1.24'

      - name: Install Gitleaks
        run: go install github.com/zricethezav/gitleaks/v8@v8.24.2

      - name: Security Scan
        run: $(go env GOPATH)/bin/gitleaks git . --redact
```

```
git add .github/workflows/gitleaks.yml
git commit -m "Enable GitHub security scanning"
git push
```

**Test:** GitHub → Actions → Security Scan.

**Security Scan**

Success

Checkout repository

Setup Go

Install Gitleaks

Security Scan

Negative test ke liye separate disposable GitHub repository mein fake secret use karo. Expected result: workflow failed.

**Result:** GitHub automatically security scanning karega.

## **7. Branch protection**

**Without security:**

```
echo "# DevSecOps Project" > README.md
git add README.md
git commit -m "Direct push test"
git push origin main
```

Result: Direct push successful.

**Implement security:**

GitHub → Settings → Rules → Rulesets → New branch ruleset.

Ruleset name

**Main Branch Protection**

Enforcement

Active

Target branch

main

Require a pull request before merging

Require status checks to pass

Select Secret Detection check

Block force pushes

Restrict deletions

Required approvals: 0 for this initial test. Bypass list: empty.

**Test again:**

```
echo "Security test" >> README.md
git add README.md
git commit -m "Test branch protection"
git push origin main
```

Repository rule violations found.\
Changes must be made through a pull request.\
Remote rejected: main

**Result:** Direct push blocked.

Move rejected commit to feature branch:

```
git switch -c feature/security-test
git push -u origin feature/security-test
git switch main
git reset --keep origin/main
```

## **8. Pull request approval security**

**Without approval security:**

GitHub → Pull Requests → New Pull Request.

```
Base: main
Compare: feature/security-test
```

Required security check pass hone ke baad zero approvals par merge available hona chahiye. Abhi merge mat karo.

**Implement security:**

GitHub → Settings → Rulesets → Main Branch Protection.

**Required approvals**

2

Dismiss stale approvals

Require conversation resolution

**Test again:**

| Approvals                          | Merge status |
| ---------------------------------- | ------------ |
| 0 approvals                        | Blocked      |
| 1 approval                         | Blocked      |
| 2 approvals + security scan passed | Allowed      |

**Result:** Two eligible reviewers ki approval mandatory hai.

## **9. CODEOWNERS security**

**Without security:** Reviewers manually assign karne padte hain.

**Implement security:**

Previous PR merge hone ke baad:

```
git switch main
git pull --ff-only
git switch -c feature/codeowners
nano .github/CODEOWNERS
```

Add actual GitHub usernames:

```
* @reviewer1 @reviewer2
```

```
git add .github/CODEOWNERS
git commit -m "Configure code owners"
git push -u origin feature/codeowners
```

PR create karo, approve aur merge karo.

GitHub → Settings → Rulesets → Enable:

```
Require review from Code Owners
```

**Test again:**

```
git switch main
git pull --ff-only
git switch -c feature/codeowners-test
echo "CODEOWNERS testing" >> README.md
git add README.md
git commit -m "Test automatic reviewers"
git push -u origin feature/codeowners-test
```

New PR create karo.

**Reviewers**

Reviewer 1

Requested

Reviewer 2

Requested

**Result:** Reviewers automatically assign honge. CODEOWNERS alone dono specific users ki approval enforce nahi karta.

## **10. RBAC – Role-Based Access Control**

**Without security:** Agar sab users Admin hain, to sab repository settings modify kar sakte hain.

**Implement security:**

GitHub Organization Repository → Settings → Collaborators and Teams.

| User            | Assign role |
| --------------- | ----------- |
| DevOps Engineer | Admin       |
| Developer       | Write       |
| Reviewer 1      | Write       |
| Reviewer 2      | Write       |
| Auditor         | Read        |

**Test again:**

| Permission                    | Admin | Developer | Auditor |
| ----------------------------- | ----- | --------- | ------- |
| Read code                     | Yes   | Yes       | Yes     |
| Push feature branch           | Yes   | Yes       | No      |
| Modify settings               | Yes   | No        | No      |
| Direct push to protected main | No\*  | No        | No      |

\*Active ruleset aur empty bypass list ke saath.

**Result:** Har user ko sirf required permissions milengi.

# **Final DevSecOps architecture**

RBAC controls repository access throughout the workflow.

## **Final project structure**

```
devsecops-project/
├── .github/
│   ├── workflows/
│   │   └── gitleaks.yml
│   └── CODEOWNERS
├── .env
├── .env.example
├── .gitignore
├── .pre-commit-config.yaml
├── go.mod
├── main.go
└── README.md
```

## **Final testing checklist**

**Practical verification**

0/12 completed

Normal Git commit and push

.env file ignored

Gitleaks detects dummy secret

Pre-commit blocks unsafe commit

Clean commit successful

Historical secret detected

GitHub Actions pass/fail verified

Direct main branch push blocked

Two approvals mandatory

CODEOWNERS automatically requests reviewers

RBAC permissions verified

Secure PR successfully merged
