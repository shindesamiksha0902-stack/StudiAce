# MyStudyMate — Your AI Study Companion

MyStudyMate is a full-stack AI student intelligence web app built with React 18 (Context API, plain CSS, no router) and a stateless Node.js + Express backend powered by Groq (`llama-3.3-70b-versatile`). All user data (accounts, session, folders/subjects/notes, marks history, and burnout check-ins) lives in browser `localStorage`.

---

## Folder Structure

```text
mystudymate/
  backend/
    server.js
    routes/ai.js
    package.json
    .env.example
  frontend/
    public/index.html
    package.json
    src/
      index.js
      index.css
      App.js
      AppContext.js
      api/index.js
      components/AppShell.js
      pages/
        LoginPage.js
        HomePage.js
        NotesPage.js
        BuddyPage.js
        ExamPage.js
        QPPage.js
        GapsPage.js
        BurnoutPage.js
  README.md
```

---

## Setup & Run Instructions

### 1. Start the Backend (Port 3001)
Open a terminal:
```bash
cd mystudymate/backend
cp .env.example .env
```
> On Windows PowerShell, use `Copy-Item .env.example .env`.

Edit `backend/.env` and paste your free Groq API key from [console.groq.com](https://console.groq.com):
```env
GROQ_API_KEY=your_actual_groq_key
PORT=3001
```
Then install and start the backend:
```bash
npm install
npm run dev
```
It should print: `MyStudyMate backend running on http://localhost:3001`.

> **Port 3001 already in use (`EADDRINUSE`)?** An older Node process may still be running. Stop it with:
> ```bash
> npx kill-port 3001
> ```

### 2. Start the Frontend (Port 3000)
Open a **second** terminal:
```bash
cd mystudymate/frontend
npm install
npm start
```
Your browser will open [http://localhost:3000](http://localhost:3000). The frontend proxies `/api/...` calls to `http://localhost:3001`.

### 3. Verify Health Endpoint
Open [http://localhost:3001/api/health](http://localhost:3001/api/health) in your browser and confirm it returns:
```json
{"ok":true}
```

### 4. Try the App
1. Create an account on the login screen (stored in `localStorage`).
2. Open **Notes** to create a folder, add a subject, and write a note.
3. Try **Study Buddy**, **Exam Strategy**, **Question Papers**, **Knowledge Gaps**, and **Burnout Check**.

---

## Renaming the App
To rename **MyStudyMate** or change its tagline, edit `APP_NAME` and `APP_TAGLINE` in `frontend/src/AppContext.js` (and `<title>` in `frontend/public/index.html`).

---

## Deploying to Render
This project includes a [render.yaml](render.yaml) Blueprint that deploys the React build and Express backend together as a single Render Web Service (free tier, no CORS issues):

1. Push the `mystudymate` folder to a GitHub repository (make sure `backend/.env` and `node_modules/` are NOT uploaded — `.gitignore` already excludes them).
2. Sign in to [dashboard.render.com](https://dashboard.render.com) → **New +** → **Blueprint** (or **Web Service**).
3. Connect your GitHub repository. If creating a Web Service manually, set:
   - **Build Command:** `cd frontend && npm install && npm run build && cd ../backend && npm install`
   - **Start Command:** `cd backend && node server.js`
   - **Health Check Path:** `/api/health`
4. Under **Environment Variables**, add `GROQ_API_KEY` with your Groq API key.
5. Click **Deploy** — Render will build React, start Express, and give you your live `https://*.onrender.com` URL.

