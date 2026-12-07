# 🤖 RoboQuest 3D — Kid-Friendly Differential-Drive Robot Simulator

A gamified, kid-friendly 3D differential-drive robot coding web app built with **Vite**, **TypeScript**, **Three.js**, **Google Blockly**, and **Supabase** (Auth + PostgreSQL with Row Level Security), ready for static hosting on **GitHub Pages**.

## ✨ Highlights

- **3 Interactive Cinematic 3D Worlds** (100% procedural Three.js geometry — zero external assets):
  - **Mars Explorer Canyon** (`mars_canyon`): Red terrain, craters, floating dust particles, glowing energy crystals, and a landing pad goal.
  - **Toy Factory Floor** (`toy_factory`): Bright isometric warehouse, animated conveyor belts, color-coded pressure plates opening security gates, and shipping crates.
  - **Neon Cyber Park** (`cyber_park`): Twilight synthwave sky, glowing road grid, patrolling hover drones, speed boost pads, and star checkpoints.
- **Accurate Differential-Drive Robot & Physics Engine**:
  - `v = (vR + vL) / 2` and `omega = (vR - vL) / wheelBase` in a fixed-timestep 60 Hz loop.
  - Expressive 3D robot with animated driven wheels, rear caster ball, glowing blinking LED eyes, color-changing status beacon, and toggleable front ultrasonic distance sensor cone + live raycast.
- **Kid-Friendly Blockly Workspace & Cloud Sync**:
  - Custom Movement, Sensors, Control, and Fun/Lights blocks with active block highlighting, Pause/Step, and 1x–3x speed slider.
  - Auto-save (debounced 2s + immediate on **Run**), **Save As**, and **My Programs** loader/manager synced to Supabase PostgreSQL (or `localStorage` in dev bypass mode).
- **Customer-Only Student Authentication**:
  - Username-or-email login (no public Sign Up / Forgot Password links). Typing a simple username like `alex` automatically maps to `alex@students.local`.

---

## 🚀 Quick Local Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

- **Option A — Offline local testing (before Supabase is configured):**
  Set `VITE_DEV_BYPASS_AUTH=true` in `.env`. The app automatically uses `LocalStorageProgressService` for stars and saved Blockly programs.
- **Option B — Connected to Supabase:**
  Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from **Supabase Dashboard → Project Settings → API**, and set `VITE_DEV_BYPASS_AUTH=false`.

### 3. Run the Dev Server
```bash
npm run dev
```

---

## 🗄️ Supabase Database & Student Accounts Setup

1. Create a Supabase project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase Dashboard and execute the entire [`supabase/schema.sql`](./supabase/schema.sql) script. This creates:
   - `public.student_progress` (primary key `(user_id, scene_id, mission_id)`) with strict Row Level Security (`auth.uid() = user_id`).
   - `public.student_programs` (unique constraint `(user_id, scene_id, program_name)`) with strict Row Level Security (`auth.uid() = user_id`).
3. In **Authentication → Providers → Email**, disable public signups if desired, and create student accounts from **Authentication → Users → Add User**:
   - For simple kid usernames (e.g., `alex`), set the email to **`alex@students.local`** and check **Auto Confirm User**.
   - Kids then type just `alex` + their password on the Login Gate! (Real email addresses with `@` also work directly.)

---

## 🌐 Deploying to GitHub Pages

This repository includes `.github/workflows/deploy.yml` configured with `vite.config.ts` (`base: './'`) so assets resolve cleanly on both root domains and project subpaths (`https://<user>.github.io/<repo>/`).

1. Push the repository to GitHub (`main` branch).
2. Go to **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
3. Go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
4. Push to `main` (or trigger the workflow manually under **Actions → Deploy to GitHub Pages**).

---

## 📁 Project Structure

```text
├── .github/workflows/deploy.yml   # Official GitHub Pages deployment workflow
├── supabase/schema.sql            # PostgreSQL tables & strict RLS policies
├── vite.config.ts                 # Vite config with base: './'
└── src/
    ├── services/
    │   ├── auth/                  # AuthService interface, SupabaseAuthService, DevBypass
    │   ├── progress/              # ProgressService interface, Supabase + LocalStorage
    │   └── audio/                 # Procedural Web Audio API sound effects
    ├── sim/                       # RobotModel, PhysicsEngine, ProgramRunner, SimulatorEngine
    ├── scenes/                    # Mars Canyon, Toy Factory, Neon Cyber Park + 3D builder
    ├── blockly/                   # Custom kid-friendly blocks, AST compiler, BlocklyPanel
    ├── ui/                        # LoginGate, HUD, SceneSelector, ProgramsToolbar, Modals
    └── styles/main.css            # Kid-friendly responsive split-screen UI styles
```
