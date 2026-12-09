# TaskFlow — Engineering Progress & Team Lead Live Monitor

TaskFlow is a full-stack **React + Node.js + Express + MongoDB + Socket.IO** platform built for IT & software engineering teams. Team Leads get a real-time pulse on who is working on what, live focus timers, blocker escalations, daily standups, and sprint velocity—while engineers enjoy a keyboard-first, fluid Linear/Vercel-inspired workspace.

## Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Framer Motion, Lucide Icons, Socket.IO Client
- **Backend:** Node.js, Express 4, Socket.IO, Mongoose (MongoDB), JWT + bcryptjs, Zod validation, Helmet, Express Rate Limit
- **Database:** MongoDB (`MONGODB_URI` for local MongoDB / MongoDB Atlas, with automatic `mongodb-memory-server` fallback in development if local `mongod` is offline)

## Key Capabilities

1. **TL Live Monitor (`TL Live Monitor`):**
   - Real-time "Who is Working Right Now" grid with live ticking focus timers (`HH:MM:SS`)
   - Presence states (`Deep Focus`, `Active`, `In Review`, `Blocked`, `Idle`, `Offline`)
   - **Blocker Escalation Queue** with 1-click Unblock & real-time TL Ping (`Socket.IO`)
   - Live Socket Telemetry Activity Stream
2. **Sprint Board & My Focus Queue:**
   - Drag-and-drop Kanban board + high-density List view
   - Git branch & PR/CI status badges (`CI Passing`, `CI Failing`, `Merged`, `Draft PR`)
   - Slide-over Task Inspector with checklists, blocker escalation, comments, and 1-click **Start Focus Timer**
3. **Async Daily Standups:**
   - Structured Yesterday / Today / Blockers + Bandwidth mood check-ins linked to tickets
4. **Velocity & Workload Analytics:**
   - Cycle Burndown SVG chart (Ideal vs Actual story points), pipeline status distribution, and per-engineer capacity bars
5. **Keyboard-First Velocity:**
   - `Cmd+K` / `Ctrl+K` Command Palette, `C` Create Ticket, `B` Toggle Sidebar

## Quick Start

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment (optional)
Edit `server/.env` to point `MONGODB_URI` to your MongoDB Atlas or local MongoDB instance.  
*(If local MongoDB is not running, TaskFlow automatically launches an embedded `mongodb-memory-server` and seeds a full 6-person IT engineering team.)*

### 3. Run Full Stack (Backend API + Frontend UI)
```bash
npm run dev
```
- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:5000/api/health

### Demo Credentials (Pre-seeded)
- **Team Lead:** `elango@taskflow.dev` / `TaskFlow@2026`
- **Staff Backend Engineer:** `kayalvizhi@taskflow.dev` / `TaskFlow@2026`
- **Frontend Architect:** `kabilan@taskflow.dev` / `TaskFlow@2026`
- **DevOps / SRE:** `thamizharasi@taskflow.dev` / `TaskFlow@2026`
- *(Or use the 1-Click Instant Demo Access cards on the login screen.)*

## Docker (Production MongoDB + API)
```bash
docker compose up -d
```
