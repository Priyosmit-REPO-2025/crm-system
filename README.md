# PulseCRM — Customer Relationship Management (CRM) System

Full-stack web prototype built with **React + Vite (HTML5, CSS3, JavaScript)** on the front-end and **Firebase (Email/Password Auth, Google Sign-In, Cloud Firestore)** on the back-end, implementing **100% of the 8 functional modules** defined in the CRM SRS and SPMP.

---

## 1. Local Installation on `D:\Coding` (Windows)

### Prerequisites
Make sure **Node.js (LTS v18 or v20+)** and **Git** are installed on your PC:
- Node.js: https://nodejs.org/
- Git: https://git-scm.com/downloads

### Step-by-Step Setup
1. Extract the ZIP archive into **`D:\Coding`** so the project folder is located at:
   ```
   D:\Coding\crm-system
   ```
2. Open **Command Prompt** or **PowerShell** (or VS Code Terminal) and navigate into the folder:
   ```powershell
   D:
   cd D:\Coding\crm-system
   ```
3. Install all required packages (`react`, `firebase`, `lucide-react`, `jspdf`, `jspdf-autotable`, `vite`, `gh-pages`):
   ```powershell
   npm install
   ```
4. Start the local development server immediately:
   ```powershell
   npm run dev
   ```
5. Open the URL shown in your terminal (usually `http://localhost:5173`).
   > **Note:** Before connecting Firebase, the app runs automatically in **Local Demo Mode** with preloaded sample CRM data and 1-click role previews so you can test the entire UI immediately.

---

## 2. Connecting Your Real Firebase Backend (Auth + Google Login + Firestore)

1. Go to **https://console.firebase.google.com/** and click **Add project** (e.g., `pulsecrm-system`).
2. **Register a Web App:**
   - Inside your project dashboard, click the Web icon **`</>`**.
   - Name it `PulseCRM Web` and click **Register app**.
   - Copy the `firebaseConfig` values (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).
3. **Paste Your Config into the Project:**
   - Open `D:\Coding\crm-system\src\firebase\config.js` and replace the 6 placeholder strings (`YOUR_API_KEY_HERE`, etc.) with your real values.
   - *(Why `config.js`? Because Vite bundles `config.js` directly into `dist/` when you deploy to GitHub Pages. Alternatively, copy `.env.example` to `.env` and paste the keys there.)*
4. **Enable Email/Password + Google Authentication:**
   - In Firebase Console left menu → **Build → Authentication → Get started**.
   - Under **Sign-in method**, enable **Email/Password** → Save.
   - Click **Add new provider** → **Google** → Enable → select your support email → Save.
5. **Create Cloud Firestore Database:**
   - In Firebase Console left menu → **Build → Firestore Database → Create database**.
   - Choose **Start in test mode** (or paste the rules from `firestore.rules` into the **Rules** tab) → select a nearby region (e.g., `asia-south1` Mumbai) → Enable.
6. **Restart `npm run dev`:**
   - The sidebar badge will turn green and read **`Firebase Cloud Live`**.
   - Sign in with Google or register a new account, then click **"Load Sample CRM Data"** on the KPI Dashboard to populate all 6 Firestore collections in 1 click!

---

## 3. Pushing to GitHub & Hosting Live on GitHub Pages

1. **Create a new repository on GitHub:**
   - Log in to https://github.com → click **`+` → New repository**.
   - Repository name: **`crm-system`** (Public) → **Do NOT** check "Add a README" → click **Create repository**.
2. **Update `homepage` in `package.json`:**
   - Open `D:\Coding\crm-system\package.json` and replace `YOUR_GITHUB_USERNAME` with your real GitHub username:
     ```json
     "homepage": "https://YOUR_GITHUB_USERNAME.github.io/crm-system"
     ```
3. **Push your source code to GitHub:**
   Run these commands inside `D:\Coding\crm-system`:
   ```powershell
   git init
   git add .
   git commit -m "Initial commit: Complete React + Firebase CRM System"
   git branch -M main
   git remote add origin https://github.com/YOUR_GITHUB_USERNAME/crm-system.git
   git push -u origin main
   ```
4. **Deploy the live website to GitHub Pages:**
   ```powershell
   npm run deploy
   ```
   Wait ~1–2 minutes, then check **GitHub Repo → Settings → Pages** (Branch should automatically be set to `gh-pages` / `(root)`). Your live site will be available at:
   `https://YOUR_GITHUB_USERNAME.github.io/crm-system/`
5. **Allow Google Sign-In on your Live GitHub Pages URL (Important!):**
   - Go to **Firebase Console → Authentication → Settings → Authorized domains**.
   - Click **Add domain** and add: `YOUR_GITHUB_USERNAME.github.io`
   - Now Google Sign-In works seamlessly on your live hosted website!
6. **Update `CRM.txt` for Submission:**
   - Open `CRM.txt`, paste your GitHub repository link and live GitHub Pages URL, and include `CRM.txt` in your final `<11-digit Roll Number>.zip` submission folder.

---

## 4. Implemented SRS Functional Modules (100% Coverage)

| SRS ID | Module | Key Capabilities |
|---|---|---|
| **3.2.1** | User Registration & Authentication | Email/Password signup & login, Google Sign-In popup, RBAC (`Administrator`, `Sales Representative`, `Support Agent`) |
| **3.2.2** | Lead Management | Capture, search, filter, duplicate-email validation, edit/delete, one-click **Convert to Customer & Deal** |
| **3.2.3** | Customer Contact & Account Mgmt | Create, update, archive/restore accounts, industry filter, **360° Slide-Over Profile Drawer** with linked deals, tickets & timeline |
| **3.2.4** | Sales Deal & Pipeline Management | Interactive **Stage Kanban Board** + Table toggle, stage transitions, live **Projected & Closed Won Revenue** recalculation |
| **3.2.5** | Interaction Logging & Activities | Log Calls, Emails, Meetings, and Follow-up Tasks linked to customers/deals, overdue indicators, one-click complete |
| **3.2.6** | Customer Support Tickets | Auto-generated `TKT-xxxx` IDs, priority tags, agent assignment, lifecycle workflow (`Open → In Progress → Resolved → Closed`) |
| **3.2.7** | Dashboard Analytics & Reports | Animated KPI cards, live stage/funnel charts, date-range & category filtering, **CSV** and formatted **PDF** report downloads |
| **3.2.8** | User Role & Access Management | Admin-only RBAC role updates, account activation/deactivation, automatic **Audit Logs** across CRM actions |
