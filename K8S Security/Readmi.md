# Kubernetes Security — Hands-On Lab

This repository is a practical introduction to Kubernetes security.

The lab covers:

```text
Namespaces
    ↓
RBAC
    ↓
NetworkPolicy
    ↓
Kyverno
    ↓
Kubernetes Secrets
    ↓
External Secrets Operator
    ↓
HashiCorp Vault
```

---

# Prerequisites

Required tools:

```text
Docker
kubectl
kind
```

Verify:

```bash
docker --version
kubectl version --client
kind version
```

---

# Step 1 — Create Kubernetes Cluster

Create a dedicated `kind` cluster:

```bash
kind create cluster --name k8s-security
```

Verify:

```bash
kubectl get nodes
```

Expected:

```text
STATUS = Ready
```

---

# 1. Namespaces

## What Is a Namespace?

A Kubernetes namespace provides a logical separation boundary inside a cluster.

It can be used for:

```text
Team separation
Project separation
RBAC
NetworkPolicy
Quotas
Security controls
```

The source uses examples such as `payments` and `search`.

## Create Namespaces

```bash
kubectl create namespace payments
kubectl create namespace search
```

Verify:

```bash
kubectl get namespaces
```

## Deploy Applications

Payments:

```bash
kubectl create deployment nginx-payments \
  --image=nginx \
  -n payments
```

Search:

```bash
kubectl create deployment nginx-search \
  --image=nginx \
  -n search
```

Verify:

```bash
kubectl get pods -n payments
kubectl get pods -n search
```

### Important

Namespaces provide logical organization but do not automatically create complete security isolation.

Additional controls such as:

```text
RBAC
NetworkPolicy
ResourceQuota
```

are required.

### Screenshot 1

Capture:

```bash
kubectl get namespaces
kubectl get pods -n payments
kubectl get pods -n search
```

Suggested:

```text
01_Namespaces.png
```

---

# 2. RBAC — Role-Based Access Control

## What Is RBAC?

RBAC controls:

```text
WHO
can do
WHAT
on WHICH RESOURCE
and WHERE
```

Example:

```text
Who?
ServiceAccount

What?
get / list

Resource?
Pods

Where?
payments namespace
```

The source defines `Role`, `ClusterRole`, `RoleBinding`, and `ClusterRoleBinding` as the main RBAC components.

---

# Step 2.1 — Create Read-Only Pod Role

```bash
kubectl apply -f - <<'EOF'
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: pod-reader
  namespace: payments
rules:
- apiGroups: [""]
  resources: ["pods"]
  verbs:
  - get
  - list
EOF
```

Check:

```bash
kubectl get role -n payments
```

---

# Step 2.2 — Create ServiceAccount

```bash
kubectl create serviceaccount payments-user \
  -n payments
```

Verify:

```bash
kubectl get serviceaccounts -n payments
```

---

# Step 2.3 — Create RoleBinding

```bash
kubectl apply -f - <<'EOF'
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: read-pods-binding
  namespace: payments

subjects:
- kind: ServiceAccount
  name: payments-user
  namespace: payments

roleRef:
  kind: Role
  name: pod-reader
  apiGroup: rbac.authorization.k8s.io
EOF
```

---

# Step 2.4 — Verify Allowed Permission

```bash
kubectl auth can-i list pods \
  --as=system:serviceaccount:payments:payments-user \
  -n payments
```

Expected:

```text
yes
```

---

# Step 2.5 — Verify Denied Permission

For the ServiceAccount created above, use:

```bash
kubectl auth can-i delete pods \
  --as=system:serviceaccount:payments:payments-user \
  -n payments
```

Expected:

```text
no
```

### Why?

Our Role only contains:

```yaml
verbs:
- get
- list
```

It does not contain:

```text
delete
```

### Screenshot 2

Capture both:

```text
list pods → yes
delete pods → no
```

Suggested:

```text
02_RBAC_Permissions.png
```

---

# 3. Kubernetes NetworkPolicy

By default, the lab explains Kubernetes pod communication as open until a NetworkPolicy restricts it. NetworkPolicy can then explicitly permit required traffic.

Our objective:

```text
frontend
    ↓
ALLOWED
    ↓
backend


attacker
    ↓
BLOCKED
    ↓
backend
```

---

# Important — kind and NetworkPolicy

The source notes that the kind lab requires a NetworkPolicy-capable CNI such as Calico for enforcement.

Install the source's Calico manifest:

```bash
kubectl apply -f \
https://raw.githubusercontent.com/projectcalico/calico/v3.27.0/manifests/calico.yaml
```

Wait/check:

```bash
kubectl get pods -n kube-system
```

Do not continue until required networking components are healthy.

---

# Step 3.1 — Create Backend

```bash
kubectl run backend \
  --image=nginx \
  --labels="app=my-app" \
  -n payments
```

---

# Step 3.2 — Create Frontend

```bash
kubectl run frontend \
  --image=busybox \
  --labels="role=frontend" \
  -n payments \
  -- sleep 3600
```

---

# Step 3.3 — Create Attacker Pod

```bash
kubectl run attacker \
  --image=busybox \
  -n payments \
  -- sleep 3600
```

---

# Step 3.4 — Expose Backend

```bash
kubectl expose pod backend \
  --port=80 \
  --name=backend-svc \
  -n payments
```

Verify:

```bash
kubectl get pods -n payments
kubectl get svc -n payments
```

---

# Step 3.5 — Test Before NetworkPolicy

Enter attacker:

```bash
kubectl exec -it attacker \
  -n payments \
  -- sh
```

Inside:

```sh
wget -qO- backend-svc
```

Before the policy is applied, the source expects this request to work.

Exit:

```sh
exit
```

### Screenshot 3

Capture attacker successfully reaching backend.

```text
03_Before_NetworkPolicy.png
```

---

# Step 3.6 — Apply NetworkPolicy

```bash
kubectl apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy

metadata:
  name: allow-specific-traffic
  namespace: payments

spec:

  podSelector:
    matchLabels:
      app: my-app

  policyTypes:
  - Ingress

  ingress:
  - from:
    - podSelector:
        matchLabels:
          role: frontend

    ports:
    - protocol: TCP
      port: 80
EOF
```

This policy targets:

```text
backend pod
label:
app=my-app
```

and permits incoming TCP port `80` traffic from pods with:

```text
role=frontend
```

The source's intended result is that frontend succeeds while attacker access fails.

---

# Step 3.7 — Test Frontend

```bash
kubectl exec -it frontend \
  -n payments \
  -- sh
```

Run:

```sh
wget -qO- backend-svc
```

Expected:

```text
SUCCESS
```

---

# Step 3.8 — Test Attacker

```bash
kubectl exec -it attacker \
  -n payments \
  -- sh
```

Run:

```sh
wget -qO- backend-svc
```

Expected:

```text
FAIL / timeout
```

### Screenshot 4

Capture:

```text
Frontend → Backend = SUCCESS
Attacker → Backend = BLOCKED
```

Suggested:

```text
04_NetworkPolicy.png
```

---

# 4. Kyverno — Policy as Code

## What Is Kyverno?

Kyverno is a Kubernetes-native policy engine.

The source describes three primary capabilities:

```text
Validate
Mutate
Generate
```

and uses YAML-based policies.

---

# Step 4.1 — Install Kyverno

Source command:

```bash
kubectl apply --server-side \
  -f https://github.com/kyverno/kyverno/releases/latest/download/install.yaml
```

Verify:

```bash
kubectl get pods -n kyverno
```

Wait for pods to become ready.

---

# Step 4.2 — Block `latest` Image Tag

Create policy:

```bash
kubectl apply -f - <<'EOF'
apiVersion: kyverno.io/v1
kind: ClusterPolicy

metadata:
  name: disallow-latest-tag

spec:

  validationFailureAction: Enforce

  rules:

  - name: require-image-tag

    match:
      resources:
        kinds:
        - Pod

    validate:

      message: "Image tag 'latest' is not allowed"

      pattern:

        spec:
          containers:
          - image: "!*:latest"
EOF
```

---

# Step 4.3 — Test Bad Image

```bash
kubectl run bad-pod \
  --image=nginx:latest \
  -n payments
```

Expected:

```text
REJECTED
```

---

# Step 4.4 — Test Allowed Image

```bash
kubectl run good-pod \
  --image=nginx:1.25 \
  -n payments
```

Expected:

```text
CREATED
```

The source uses these two commands to demonstrate enforcement of the no-`latest` policy.

### Screenshot 5

Capture:

```text
nginx:latest → rejected

nginx:1.25 → accepted
```

Suggested:

```text
05_Kyverno_Policy.png
```

---

# 5. Kubernetes Secret Management

## Why Secrets Matter

Never:

```text
Hardcode passwords
Commit passwords to Git
Expose secrets in logs
```

The source also explicitly notes that Kubernetes Secret values are base64 encoded and recommends combining Secrets with RBAC and restricted namespace access. 

---

# Important Namespace Setup

The source uses:

```text
dev
```

for this section.

Create it first if it does not already exist:

```bash
kubectl create namespace dev
```

---

# Step 5.1 — Create Secret

```bash
kubectl create secret generic db-secret \
  --from-literal=username=admin \
  --from-literal=password=StrongPassword123 \
  -n dev
```

Verify:

```bash
kubectl get secrets -n dev
```

Do not expose actual production secret values in screenshots.

---

# Step 5.2 — Consume Secret

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod

metadata:
  name: secret-demo
  namespace: dev

spec:

  containers:

  - name: app
    image: busybox

    command:
    - sh
    - -c
    - env && sleep 3600

    env:

    - name: DB_USER
      valueFrom:
        secretKeyRef:
          name: db-secret
          key: username

    - name: DB_PASS
      valueFrom:
        secretKeyRef:
          name: db-secret
          key: password
EOF
```

Check:

```bash
kubectl logs secret-demo -n dev
```

### Important

This lab prints environment variables for learning.

Do **not** print real production secrets into application logs.

### Screenshot 6

Prefer capturing:

```bash
kubectl get secret db-secret -n dev
kubectl get pod secret-demo -n dev
```

without exposing secret values.

Suggested:

```text
06_Kubernetes_Secret.png
```

---

# 6. External Secrets Operator + Vault

## Problem

The source explains that Kubernetes Secret manifests should not be treated as safe secret storage in Git simply because values are base64 encoded.

Instead:

```text
Vault
  ↓
Stores actual secret

Git
  ↓
Stores reference only

External Secrets Operator
  ↓
Reads Vault

Kubernetes Secret
  ↓
Created automatically

Pod
  ↓
Consumes Secret
```

The source describes exactly this flow.

---

# Step 6.1 — External Secrets Helm Repository

```bash
helm repo add external-secrets \
  https://charts.external-secrets.io
```

```bash
helm repo update
```

### Source Note

The provided source shows adding/updating the Helm repository and later checking:

```bash
kubectl get pods -n external-secrets
```

but it does not include an actual `helm install` command in that section.

So treat installation of the ESO chart as a setup gap that must be completed according to the ESO version/process you are using.

---

# Step 6.2 — Create Vault Namespace

```bash
kubectl create namespace vault
```

---

# Step 6.3 — Deploy Vault Dev Server

The source uses this learning-only Vault deployment:

```bash
kubectl apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment

metadata:
  name: vault
  namespace: vault

spec:

  replicas: 1

  selector:
    matchLabels:
      app: vault

  template:

    metadata:
      labels:
        app: vault

    spec:

      containers:

      - name: vault

        image: hashicorp/vault:1.15

        args:
        - server
        - -dev

        env:

        - name: VAULT_DEV_ROOT_TOKEN_ID
          value: root

        - name: VAULT_DEV_LISTEN_ADDRESS
          value: 0.0.0.0:8200

        ports:

        - containerPort: 8200
EOF
```

The source is explicitly using Vault in `-dev` mode for learning.

> Do not treat this as a production Vault deployment.

---

# Step 6.4 — Port Forward Vault

```bash
kubectl port-forward \
  -n vault \
  deploy/vault \
  8200:8200
```

Keep the terminal open.

---

# Step 6.5 — Store Secret in Vault

In another terminal:

```bash
kubectl exec -it \
  -n vault \
  deploy/vault \
  -- sh
```

Inside:

```sh
export VAULT_ADDR=http://127.0.0.1:8200
export VAULT_TOKEN=root
```

Store:

```sh
vault kv put secret/payments/db \
  username=admin \
  password=SuperSecret123
```

Exit:

```sh
exit
```

---

# Step 6.6 — Create Vault Token Secret

```bash
kubectl create secret generic vault-token \
  --from-literal=token=root \
  -n payments
```

Again:

```text
root token = LAB ONLY
```

The source uses this token-based approach for the learning demo.

---

# Step 6.7 — SecretStore

```bash
kubectl apply -f - <<'EOF'
apiVersion: external-secrets.io/v1
kind: SecretStore

metadata:
  name: vault-backend
  namespace: payments

spec:

  provider:

    vault:

      server: "http://vault.vault.svc.cluster.local:8200"

      path: "secret"

      version: "v2"

      auth:

        tokenSecretRef:

          name: vault-token
          key: token
EOF
```

This tells ESO:

```text
Where is Vault?
Which KV path?
Which version?
How should ESO authenticate?
```

---

# Step 6.8 — Create ExternalSecret

```bash
kubectl apply -f - <<'EOF'
apiVersion: external-secrets.io/v1
kind: ExternalSecret

metadata:
  name: db-secret
  namespace: payments

spec:

  refreshInterval: 1h

  secretStoreRef:

    name: vault-backend
    kind: SecretStore

  target:

    name: db-secret
    creationPolicy: Owner

  data:

  - secretKey: username

    remoteRef:

      key: payments/db
      property: username

  - secretKey: password

    remoteRef:

      key: payments/db
      property: password
EOF
```

This file contains:

```text
Secret references
```

not the actual secret values.

That is the Git-safe model described in the source.

---

# Step 6.9 — Verify Synchronized Secret

```bash
kubectl get secrets -n payments
```

You should see:

```text
db-secret
```

You can also inspect metadata:

```bash
kubectl describe secret db-secret \
  -n payments
```

Avoid displaying actual production secret values.

---

# Step 6.10 — Consume External Secret

Application usage remains normal Kubernetes Secret syntax:

```yaml
env:

- name: DB_USER

  valueFrom:

    secretKeyRef:

      name: db-secret
      key: username
```

The source emphasizes that applications continue consuming it like a normal Kubernetes Secret.

---

# Complete Security Architecture

```text
Git
 |
 | ExternalSecret reference only
 |
 v
Kubernetes
 |
 v
External Secrets Operator
 |
 | authenticate
 v
Vault
 |
 | secret value
 v
ESO
 |
 v
Kubernetes Secret
 |
 v
Application Pod
```

---

# What Each Security Layer Does

| Technology | Purpose |
|---|---|
| Namespace | Logical separation |
| RBAC | Controls who can perform actions |
| NetworkPolicy | Controls pod-to-pod network access |
| Kyverno | Enforces Kubernetes policies |
| Secret | Provides sensitive configuration to workloads |
| Vault | Stores secrets outside application/Git |
| ESO | Synchronizes external secrets into Kubernetes |

---

# Recommended Screenshot Evidence

```text
01_Namespaces.png
02_RBAC_Permissions.png
03_Before_NetworkPolicy.png
04_NetworkPolicy.png
05_Kyverno_Policy.png
06_Kubernetes_Secret.png
07_Vault_Deployment.png
08_ExternalSecret.png
09_Secret_Synchronization.png
```

For strong evidence, screenshot the **command + result together**.

---

# Important Source Issues to Remember

### 1. RBAC Test Username

Source creates:

```text
payments-user
```

but its later delete example uses:

```text
system:serviceaccount:dev:dev-user
```

For a consistent `payments-user` exercise, verify delete against the ServiceAccount you actually created.

### 2. `dev` Namespace

The Secret section uses:

```text
-n dev
```

so create `dev` first if it does not exist.

### 3. External Secrets Installation

The source adds the Helm repository but does not show the actual chart installation command.

Do not expect:

```bash
kubectl get pods -n external-secrets
```

to show ESO pods until ESO itself has actually been installed.

### 4. Vault Configuration

The Vault deployment uses:

```text
-dev
root token
HTTP
```

This is a lab configuration, not production hardening.

---

# Cleanup

Delete the lab cluster:

```bash
kind delete cluster \
  --name k8s-security
```

---

# Final Takeaway

Kubernetes security works in layers:

```text
Namespace
   ↓
Separate workloads

RBAC
   ↓
Restrict permissions

NetworkPolicy
   ↓
Restrict network communication

Kyverno
   ↓
Enforce deployment policy

Secrets
   ↓
Remove credentials from application code

Vault + ESO
   ↓
Keep secrets outside Git
```

Main concept:

> **Kubernetes security is defense in depth — identity, permissions, networking, policy enforcement and secret management work together.**
