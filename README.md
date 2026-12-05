# MaleeHouse TaskHub

Department Task & Activity Management System for **Malee House**, built with Next.js 16 (App Router), TypeScript, Tailwind CSS v4, shadcn/ui, Recharts, and a local JSON file database.

## Tech Stack
- **Framework**: Next.js 16 (App Router), React 19, TypeScript (strict mode)
- **Styling & UI**: Tailwind CSS v4, `@base-ui/react`, `lucide-react`, `framer-motion`, `nextjs-toploader`, `next-themes`, `sonner`
- **Forms & Validation**: `react-hook-form`, `@hookform/resolvers`, `zod`
- **Dates & Charts**: `dayjs`, `date-fns`, `react-day-picker`, `recharts`
- **Exports & Tests**: `jspdf`, `jspdf-autotable`, `xlsx`, `vitest`

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Seed the local JSON database**
   ```bash
   npm run seed
   ```
   This populates `/data/*.json` with the 6 departments, starter categories, demo users, sample tasks across FY 2026-27, and sample meetings.

3. **Run the development server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) and sign in with any demo account (password: `Malee@2026`):
   - Admin: `admin@maleehouse.com`
   - Account Head: `account@maleehouse.com`
   - HR Head: `hr@maleehouse.com`
   - Marketing Head: `marketing@maleehouse.com`
   - Project Management Head: `projects@maleehouse.com`
   - R&D Employee: `rnd@maleehouse.com`
   - Business Development Employee: `bd@maleehouse.com`

4. **Run tests, lint, and production build**
   ```bash
   npm test
   npm run lint
   npm run build
   ```

## `/data` Folder Layout
All application data is stored locally in `/data` (gitignored except `.gitkeep` and `seed-example.json`):
- `users.json` — user accounts and scrypt-hashed passwords
- `departments.json` — the 6 Malee House departments
- `categories.json` — configurable categories per department
- `tasks.json` — tasks (overdue status is computed dynamically, never stored)
- `subtasks.json` — task checklist items
- `task_notes.json` — progress notes
- `task_history.json` — audit timeline of task updates and status changes
- `meetings.json` — department meeting records
- `action_items.json` — meeting action items and task conversion links
- `attachments.json` — uploaded file metadata
- `uploads/` — uploaded attachment binaries
- `settings.json` — financial year start month and configurable workflow permissions

## Backing Up `/data`
Because all state lives in `/data/`, backing up the system is as simple as copying or archiving the `/data` directory:
```bash
# Example: create a timestamped zip archive on PowerShell
Compress-Archive -Path .\data -DestinationPath .\backup-maleehouse-data.zip
```
To restore, extract the archive back into `./data/` and restart the server.
