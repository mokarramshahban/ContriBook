# ContriBook

An open-source, self-hostable MERN application for tracking shared roommate expenses inside transparent **Contri Rooms** — a collaborative, multi-way alternative to one-way ledger apps.

---

## Features

- **Multi-Way Contri Rooms**: Create separate rooms for flats, trips, or groups (`Flat 302`, `Room 102`, `Goa Trip`) with optional location and currency (`INR`, `USD`, `EUR`, `GBP`).
- **Roommate Credential Provisioning**: Room admins add participants by email ID with auto-generated or custom initial passwords, a one-click copyable **Credential Card**, and forced password change (`mustChangePassword`) on first login.
- **Self-Service & Admin Password Recovery**: Users can download a **16-character Secret Recovery Key** to reset their password on the login screen without an email server, or a Room Admin can issue a reset card.
- **Flexible Expense Splits**: Add, edit, and delete your own expenses split **Equally**, by **Custom Pick**, or by **Exact Amounts** using integer minor-unit math.
- **Debt Simplification ("Who Owes Whom")**: Greedy min-cash-flow algorithm minimizes the total number of transfers needed to settle balances.
- **Passbook (+/-) & Activity Ledger**: Switch between a chronological **Passbook** running-balance view and a filterable **Activity & Ledger** feed (filter by type, roommate, category, month, year, or calendar date).
- **Unanimous Room Deletion**: Multi-member rooms require approval from all members before deletion.
- **Mobile-First UI**: Sticky mobile bottom action bar, card-based mobile passbook, and collapsible mobile filters.

---

## Tech Stack

- **Frontend (`/client`)**: React (Vite) + Tailwind CSS + React Router + Lucide Icons
- **Backend (`/server`)**: Node.js (ESM) + Express + Mongoose + JWT + `bcryptjs` + Zod
- **Database**: MongoDB (MongoDB Atlas Free Tier M0 or local MongoDB)

---

## Local Development

### 1. Backend (`/server`)
```bash
cd server
cp .env.example .env
# Edit .env with your MONGODB_URI and JWT_SECRET
# (Or set USE_IN_MEMORY_DB=true to run without a local MongoDB server)
npm install
npm run dev
```

### 2. Frontend (`/client`)
```bash
cd client
cp .env.example .env
# Ensure VITE_API_URL=http://localhost:5000
npm install
npm run dev
```

### 3. Backend Unit Tests
```bash
cd server
npm test
```

---

## Self-Hosting Guide (MongoDB Atlas + Render + Vercel)

### Step 1: MongoDB Atlas (Free Tier M0)
1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user and allow network access (`0.0.0.0/0` so Render can connect).
3. Copy your connection string (`mongodb+srv://<user>:<password>@<cluster>.mongodb.net/contribook`).

### Step 2: Backend on Render (Free Tier)
1. Create a new **Web Service** on [Render](https://render.com) connected to your GitHub repo with **Root Directory** set to `server`.
2. **Build Command**: `npm install`
3. **Start Command**: `npm start`
4. Add **Environment Variables** in the Render dashboard:
   - `MONGODB_URI`: Your MongoDB Atlas connection string
   - `JWT_SECRET`: A strong random secret string
   - `CLIENT_URL`: Your Vercel frontend URL (e.g., `https://contribook.vercel.app`)
   - `USE_IN_MEMORY_DB`: `false`
   - `SUPER_ADMIN_EMAIL` & `SUPER_ADMIN_PASSWORD` *(optional)*: When set, new self-registered users stay `pending` until the Super Admin signs in and approves them.
5. Verify `https://<your-render-service>.onrender.com/api/health` returns `{ "status": "ok" }`.
6. *(Optional)* Render free-tier instances sleep after 15 minutes of inactivity (taking ~30–50s to wake up). To keep it awake, point a free external cron monitor (e.g., cron-job.org or UptimeRobot) at `GET /api/health` every 10–14 minutes.

### Step 3: Frontend on Vercel (Free Tier)
1. Import your GitHub repo on [Vercel](https://vercel.com) with **Root Directory** set to `client`.
2. **Framework Preset**: `Vite` (`client/vercel.json` handles SPA route rewrites automatically).
3. Add **Environment Variable** in the Vercel dashboard:
   - `VITE_API_URL`: Your Render backend URL (e.g., `https://contribook-api.onrender.com`)
4. Deploy!
