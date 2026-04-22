# EC2 Control Panel

A full-stack TypeScript dashboard to view, start, and stop AWS EC2 instances.

**Stack:** Next.js 14 · TypeScript · AWS SDK v3 · CSS Modules

---

## 🚀 Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Set up credentials
cp .env.local.example .env.local
# Edit .env.local with your AWS credentials

# 3. Run dev server
npm run dev
# → http://localhost:3000
```

---

## 🔐 AWS Credentials Required

Copy `.env.local.example` to `.env.local` and fill in:

```env
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
AWS_REGION=us-east-1
```

| Variable | Required | Description |
|---|---|---|
| `AWS_ACCESS_KEY_ID` | ✅ | IAM user or role access key ID |
| `AWS_SECRET_ACCESS_KEY` | ✅ | IAM user or role secret access key |
| `AWS_REGION` | ✅ | AWS region to query (e.g. `us-east-1`, `ap-south-1`) |
| `AWS_SESSION_TOKEN` | 🔶 Optional | Only needed if using temporary STS credentials / assume-role |

> **Alternative:** If running on EC2/ECS/Lambda, the SDK auto-uses the attached IAM role — no env vars needed.

---

## 🛡️ IAM Policy

Create an IAM user with **programmatic access** and attach this policy:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "EC2DashboardReadOnly",
      "Effect": "Allow",
      "Action": [
        "ec2:DescribeInstances",
        "ec2:DescribeInstanceStatus",
        "ec2:DescribeInstanceTypes",
        "ec2:DescribeTags"
      ],
      "Resource": "*"
    },
    {
      "Sid": "EC2DashboardStartStop",
      "Effect": "Allow",
      "Action": [
        "ec2:StartInstances",
        "ec2:StopInstances"
      ],
      "Resource": "arn:aws:ec2:*:*:instance/*"
    }
  ]
}
```

### Restrict to Specific Instances (Optional)

To restrict start/stop to specific instances, update the Resource ARN:

```json
"Resource": "arn:aws:ec2:us-east-1:123456789012:instance/i-0abc1234def567890"
```

### How to Create the IAM User

1. Go to **IAM Console → Users → Create User**
2. Name it (e.g. `ec2-dashboard`)
3. Choose **Attach policies directly → Create inline policy**
4. Paste the JSON policy above
5. Go to **Security credentials → Create access key** → choose "Application running outside AWS"
6. Copy the `Access Key ID` and `Secret Access Key` into `.env.local`

---

## 🖥️ Features

- **View all EC2 instances** across your account with full details
- **Start / Stop** instances with one click
- **Auto-refresh** every 15 seconds (with manual refresh)
- **Search** by name, ID, IP, type, AZ
- **Filter** by state: All / Running / Stopped / Pending / Stopping
- **Sort** by name, state, type, AZ, launch time
- **Detail panel** showing:
  - Instance ID, type, architecture, vCPUs
  - Public & private IP, public DNS
  - VPC, Subnet, Availability Zone, Region
  - AMI ID, root device, key pair
  - Security groups, IAM profile
  - Launch time, uptime, monitoring state
  - All tags

---

## 📁 Project Structure

```
src/
├── app/
│   ├── api/
│   │   └── instances/
│   │       ├── route.ts              # GET  /api/instances
│   │       └── [id]/
│   │           ├── start/route.ts    # POST /api/instances/:id/start
│   │           ├── stop/route.ts     # POST /api/instances/:id/stop
│   │           └── status/route.ts   # GET  /api/instances/:id/status
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── Dashboard.tsx                 # Main client component
│   └── Dashboard.module.css
└── lib/
    └── aws.ts                        # AWS SDK wrapper
```

---

## 🏗️ Production Build

```bash
npm run build
npm start
```

For deployment on EC2/ECS, attach an IAM role with the policy above — no access keys needed.
# aws-instance-manager
