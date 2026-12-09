# Securing Docker Containers

This repository is a hands-on, beginner-friendly guide to securing Docker containers.

We intentionally start with insecure defaults and progressively harden the container so that each security concept builds naturally on the previous one.

---

# What You Will Learn

By completing this lab, you will understand:

- Why running containers as `root` is dangerous
- How to run containers as a non-root user
- Why `.dockerignore` is important
- How multi-stage builds reduce attack surface
- Why distroless images are more secure
- How to harden containers at runtime
- How CPU, memory, PID and Linux capability restrictions improve security

---

# Security Journey

```text
Insecure Container
        ↓
Run as Non-Root
        ↓
Add .dockerignore
        ↓
Multi-Stage Build
        ↓
Distroless Image
        ↓
Runtime Hardening
        ↓
Secure Container
```

The final concept is:

```text
Secure Container
      =
Secure Image
      +
Hardened Runtime
```

---

# Repository Structure

```text
sample-app/
├── app.js
├── package.json
└── README.md
```

---

# Sample Application

We use a very small Node.js application so that the focus stays on container behavior and security rather than application complexity.

The application prints the user ID running inside the container.

This makes the difference between:

```text
Root User
vs
Non-Root User
```

immediately visible.

Example:

```text
User ID: 0
```

means:

```text
root
```

A non-zero user ID means the application is running as another user.

---

# Step 1 — Insecure Container

This is how many people first learn Docker.

It works, but it is not suitable for a secure production environment.

## Dockerfile

Create:

```text
Dockerfile
```

Add:

```dockerfile
FROM node:25

WORKDIR /app

COPY . .

RUN npm install

EXPOSE 3000

CMD ["npm", "start"]
```

---

## Build the Image

```bash
docker build -f Dockerfile -t insecure-app .
```

---

## Run the Container

```bash
docker run -p 3000:3000 insecure-app
```

Expected application output:

```text
User ID: 0
```

Meaning:

```text
UID 0 = root
```

---

# What Is Wrong with This Container?

| Issue | Why It Is a Problem |
|---|---|
| Runs as root | Application compromise may give full control inside the container |
| Single-stage build | Build-time tools remain in the runtime image |
| Copies everything | Secrets and unnecessary files may enter the image |
| Writable filesystem | Compromised processes may write/persist data |
| No resource limits | Container may consume excessive host resources |

---

# Why Running as Root Is Risky

When the container starts without a specific user, many images run the process as:

```text
root
```

Inside the container:

```bash
whoami
```

or:

```bash
id
```

may show:

```text
uid=0(root)
```

If an attacker compromises the application:

```text
Application Compromised
        ↓
Runs as Root
        ↓
Attacker receives powerful container permissions
```

---

# Screenshot 1 — Insecure Root Container

Run:

```bash
docker ps
```

Then enter the container:

```bash
docker exec -it <container-name-or-id> sh
```

Inside:

```bash
whoami
id
```

Capture the output showing:

```text
root
uid=0
```

Suggested screenshot:

```text
01_Insecure_Root_Container.png
```

---

# Step 2 — Run as a Non-Root User

The first important security improvement is to stop running the application as `root`.

---

# Why Non-Root Matters

If an attacker exploits the application:

```text
Root User
   ↓
More privileges
   ↓
Larger blast radius
```

Compared with:

```text
Non-Root User
      ↓
Limited permissions
      ↓
Reduced blast radius
```

Running as non-root significantly reduces what a compromised process can do.

---

# Dockerfile.nonroot

Create:

```text
Dockerfile.nonroot
```

Add:

```dockerfile
FROM node:25

WORKDIR /app

RUN groupadd -r appuser && \
    useradd -r -g appuser appuser

COPY . .

RUN npm install

USER appuser

EXPOSE 3000

CMD ["npm", "start"]
```

The important line is:

```dockerfile
USER appuser
```

After this point, the container application runs as:

```text
appuser
```

instead of:

```text
root
```

---

# Build Non-Root Image

Because the file is named:

```text
Dockerfile.nonroot
```

build it with:

```bash
docker build -f Dockerfile.nonroot -t nonroot-app .
```

---

# Run Non-Root Container

```bash
docker run -p 3000:3000 nonroot-app
```

Expected application output:

```text
User ID: non-zero UID
```

The original lab example uses:

```text
User ID: 1000
```

The exact UID may vary depending on how the user is created.

The important point is:

```text
UID != 0
```

---

# Verify the User

Check:

```bash
docker ps
```

Then:

```bash
docker exec -it <container-id> sh
```

Inside:

```bash
whoami
```

and:

```bash
id
```

Expected concept:

```text
appuser
```

and a non-zero UID.

---

# Screenshot 2 — Non-Root User

Capture:

```bash
whoami
id
```

Suggested screenshot:

```text
02_NonRoot_Container.png
```

---

# Remaining Problems

The application is now running as non-root, but the image still has some security weaknesses:

```text
Large image
Build tools remain
OS utilities remain
Unnecessary files may be copied
```

So we continue hardening.

---

# Step 3 — Add `.dockerignore`

Now that we have fixed **who runs the application**, the next question is:

> What files are copied into the Docker build context?

---

# Why `.dockerignore` Is Important

Without `.dockerignore`, Docker may send unnecessary files into the build context.

Examples:

```text
.git
.env
node_modules
local files
documentation
temporary files
```

This can cause:

```text
Larger images
Slower builds
Potential secret leakage
Unnecessary attack surface
```

---

# Create `.dockerignore`

Create:

```text
.dockerignore
```

Add:

```text
.git
.gitignore
node_modules
.env
Dockerfile*
README.md
```

---

# Benefits

| Benefit | Why It Matters |
|---|---|
| Smaller build context | Faster Docker builds |
| Reduced accidental secret exposure | `.env` and similar files are excluded |
| Cleaner image | Unnecessary files are excluded |
| Easier security review | Only required application files are considered |

---

# Verify `.dockerignore`

List project files:

```bash
ls -la
```

You should see:

```text
.dockerignore
```

View it:

```bash
cat .dockerignore
```

---

# Screenshot 3 — Docker Ignore

Capture:

```bash
cat .dockerignore
```

Suggested screenshot:

```text
03_DockerIgnore.png
```

---

# Step 4 — Multi-Stage Build

The next improvement is to separate:

```text
Build Environment
```

from:

```text
Runtime Environment
```

---

# Problem with Single-Stage Builds

Traditional Dockerfile:

```text
Build dependencies
Application
Package manager
Build tools
Runtime
```

are all placed into one final image.

That means the runtime container may contain tools that are no longer required.

---

# Multi-Stage Build Concept

```text
Stage 1
Builder Image
    ↓
Install / Build Application
    ↓
Copy Required Output
    ↓
Stage 2
Runtime Image
```

Only the required application files are moved into the final runtime image.

---

# Dockerfile.multistage

Create:

```text
Dockerfile.multistage
```

Add:

```dockerfile
# -------- Build Stage --------

FROM node:25 AS builder

WORKDIR /build

COPY package.json ./

RUN npm install

COPY . .


# -------- Runtime Stage --------

FROM node:25-slim

WORKDIR /app

COPY --from=builder /build/app.js ./app.js

COPY --from=builder /build/node_modules ./node_modules

EXPOSE 3000

CMD ["node", "app.js"]
```

---

# Build Multi-Stage Image

```bash
docker build \
  -f Dockerfile.multistage \
  -t multistage-app \
  .
```

Run:

```bash
docker run -p 3000:3000 multistage-app
```

---

# What Improved?

```text
Build Stage
    ↓
node:25
Build tools
npm install
Source files


Runtime Stage
    ↓
node:25-slim
app.js
node_modules
```

Benefits:

- Smaller runtime image
- Fewer unnecessary tools
- Cleaner runtime environment
- Reduced attack surface

---

# Compare Image Sizes

Run:

```bash
docker images
```

Compare:

```text
insecure-app
nonroot-app
multistage-app
```

You can also use:

```bash
docker image inspect multistage-app
```

---

# Screenshot 4 — Image Comparison

Capture:

```bash
docker images
```

Suggested screenshot:

```text
04_Image_Size_Comparison.png
```

---

# Step 5 — Distroless Image

The next step is to minimize the runtime environment even further.

---

# What Is Distroless?

Distroless images contain only what is required to run the application.

They typically do not contain common operating-system utilities such as:

```text
Shell
Package manager
curl
wget
apt
bash
```

This gives an attacker fewer tools if the application is compromised.

---

# Distroless Concept

Traditional image:

```text
Application
Runtime
Shell
Package Manager
OS Utilities
Other Tools
```

Distroless:

```text
Application
Runtime
Required Libraries
```

---

# Dockerfile — Multi-Stage + Distroless

Example:

```dockerfile
# -------- Build Stage --------

FROM node:25 AS builder

WORKDIR /build

COPY package.json ./

RUN npm install

COPY . .


# -------- Runtime Stage --------

FROM gcr.io/distroless/nodejs20-debian12

WORKDIR /app

COPY --from=builder /build/app.js ./app.js

COPY --from=builder /build/node_modules ./node_modules

EXPOSE 3000

CMD ["app.js"]
```

---

# Build Distroless Image

```bash
docker build \
  -f Dockerfile.distroless \
  -t secure-app \
  .
```

If you saved the above Dockerfile under another filename, use that filename after:

```text
-f
```

---

# Run Distroless Container

```bash
docker run \
  --name secure-app-container \
  -p 3000:3000 \
  secure-app
```

Example application output from the lab:

```text
User ID: 65532
```

This demonstrates that the application is not running as UID `0`.

---

# Test Shell Availability

Normally you might use:

```bash
docker exec -it secure-app-container sh
```

With a distroless image, this should not work because the image does not contain a normal shell.

Concept:

```text
docker exec
    ↓
Try sh
    ↓
No shell available
```

This demonstrates part of the reduced attack surface.

---

# Screenshot 5 — Distroless Container

Capture the running container:

```bash
docker ps
```

Then capture the application output showing the non-root UID.

Suggested screenshot:

```text
05_Distroless_NonRoot.png
```

Optional evidence:

Attempt:

```bash
docker exec -it secure-app-container sh
```

Capture the result showing that no shell is available.

Suggested:

```text
06_Distroless_No_Shell.png
```

---

# Step 6 — Runtime Hardening

Even a secure image should be protected when the container runs.

Image security answers:

```text
What is inside the image?
```

Runtime security answers:

```text
What is the running container allowed to do?
```

---

# Hardened Docker Run Command

```bash
docker run \
  --read-only \
  --tmpfs /tmp \
  --cap-drop ALL \
  --security-opt no-new-privileges \
  --pids-limit 100 \
  --memory 256m \
  --cpus 0.5 \
  -p 3000:3000 \
  secure-app
```

---

# Understanding Each Security Option

## `--read-only`

```bash
--read-only
```

Makes the container root filesystem read-only.

Concept:

```text
Normal Container
Filesystem → Writable

Hardened Container
Filesystem → Read Only
```

This makes it harder for a compromised process to modify the container filesystem.

---

## `--tmpfs /tmp`

```bash
--tmpfs /tmp
```

Some applications need temporary writable storage.

Because the main filesystem is read-only, `/tmp` is provided as temporary memory-backed writable storage.

Concept:

```text
Root Filesystem
Read Only

/tmp
Writable Temporary Storage
```

---

## `--cap-drop ALL`

```bash
--cap-drop ALL
```

Linux normally provides processes with capabilities.

This option removes all additional Linux capabilities from the container.

Concept:

```text
Default Capabilities
       ↓
--cap-drop ALL
       ↓
Reduced Privileges
```

---

## `--security-opt no-new-privileges`

```bash
--security-opt no-new-privileges
```

Prevents processes inside the container from gaining additional privileges.

This provides another layer of defense if the application is compromised.

---

## `--pids-limit 100`

```bash
--pids-limit 100
```

Limits how many processes the container can create.

This can help reduce the impact of process-exhaustion or fork-bomb scenarios.

---

## `--memory 256m`

```bash
--memory 256m
```

Limits container memory to:

```text
256 MB
```

This prevents the container from consuming unlimited host memory.

---

## `--cpus 0.5`

```bash
--cpus 0.5
```

Limits CPU usage to approximately:

```text
0.5 CPU
```

This prevents one container from consuming unlimited CPU resources.

---

# Final Hardened Architecture

```text
Application
    ↓
Non-Root User
    ↓
Minimal Image
    ↓
Distroless Runtime
    ↓
Read-Only Filesystem
    ↓
Capabilities Dropped
    ↓
No New Privileges
    ↓
PID Limit
    ↓
Memory Limit
    ↓
CPU Limit
```

---

# Verify Runtime Restrictions

Run the hardened container:

```bash
docker run -d \
  --name hardened-app \
  --read-only \
  --tmpfs /tmp \
  --cap-drop ALL \
  --security-opt no-new-privileges \
  --pids-limit 100 \
  --memory 256m \
  --cpus 0.5 \
  -p 3000:3000 \
  secure-app
```

Check:

```bash
docker ps
```

Inspect:

```bash
docker inspect hardened-app
```

Check resource usage:

```bash
docker stats hardened-app
```

---

# Screenshot 7 — Hardened Container

Capture:

```bash
docker ps
```

Suggested:

```text
07_Hardened_Container.png
```

---

# Screenshot 8 — Resource Limits

Run:

```bash
docker stats hardened-app
```

Capture:

```text
CPU
Memory
PID-related behavior
```

Suggested screenshot:

```text
08_Container_Resource_Limits.png
```

---

# Complete Before vs After Comparison

| Security Area | Insecure | Hardened |
|---|---|---|
| User | Root | Non-root |
| Build | Single stage | Multi-stage |
| Build context | Everything copied | `.dockerignore` used |
| Runtime image | Full Node image | Slim / Distroless |
| Shell | Available | Distroless removes normal shell |
| Filesystem | Writable | Read-only |
| Linux capabilities | Default | Dropped |
| Privilege escalation | Possible depending on environment | `no-new-privileges` |
| Memory | Unlimited by this command | 256 MB |
| CPU | Unlimited by this command | 0.5 CPU |
| Process count | Unrestricted by this command | 100 PIDs |

---

# Recommended Screenshot Evidence

Collect these screenshots:

```text
01_Insecure_Root_Container.png
02_NonRoot_Container.png
03_DockerIgnore.png
04_Image_Size_Comparison.png
05_Distroless_NonRoot.png
06_Distroless_No_Shell.png
07_Hardened_Container.png
08_Container_Resource_Limits.png
```

These screenshots demonstrate the complete security progression.

---

# Useful Commands

List containers:

```bash
docker ps
```

List all containers:

```bash
docker ps -a
```

List images:

```bash
docker images
```

Inspect a container:

```bash
docker inspect <container>
```

Check current user:

```bash
whoami
```

Check UID/GID:

```bash
id
```

Check container resource usage:

```bash
docker stats
```

Build an image:

```bash
docker build -t IMAGE_NAME .
```

Run an image:

```bash
docker run IMAGE_NAME
```

---

# Security Progression Summary

## Stage 1

```text
Root
Large Image
Everything Copied
Writable Filesystem
No Limits
```

## Stage 2

```text
Non-Root
```

## Stage 3

```text
Non-Root
+
.dockerignore
```

## Stage 4

```text
Non-Root
+
.dockerignore
+
Multi-Stage Build
```

## Stage 5

```text
Non-Root
+
Minimal Distroless Runtime
```

## Stage 6

```text
Non-Root
+
Minimal Image
+
Read-Only Filesystem
+
Dropped Capabilities
+
No Privilege Escalation
+
CPU / RAM / PID Limits
```

---

# Final Takeaway

The main lesson is:

```text
Secure Container
      =
Secure Image
      +
Secure Runtime
```

Container security is not achieved by one setting.

You must consider:

```text
Who runs the application?

What files enter the image?

What remains in the runtime image?

What tools are available inside the container?

What filesystem access does the application have?

What Linux privileges does it have?

How much CPU and memory can it consume?

How many processes can it create?
```

The goal is to apply:

> **Least privilege, minimal image content, reduced attack surface, and runtime restrictions.**
