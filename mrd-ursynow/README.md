# 🏛️ MRD Ursynów — Platforma Rady

Profesjonalna platforma SaaS dla Młodzieżowej Rady Dzielnicy Ursynów.  
Wieloużytkownikowa, działająca online — każdy radny loguje się ze swojego urządzenia.

---

## 🚀 Uruchomienie lokalne (Windows/Mac/Linux)

**Wymagania:** Node.js 18+

```bash
cd mrd-ursynow
npm install
npm start
```
→ Otwórz: **http://localhost:3000**

---

## 🌐 Wdrożenie online (darmowe hosty)

### Render.com (zalecane — darmowy plan)

1. Zarejestruj się na [render.com](https://render.com)
2. New → **Web Service** → połącz z GitHub lub prześlij ZIP
3. Ustaw:
   - **Build Command:** `npm install`
   - **Start Command:** `node backend/server.js`
   - **Environment Variables:**
     - `NODE_ENV` = `production`
     - `JWT_SECRET` = *(wygeneruj losowy ciąg 32 znaków)*
4. Dodaj **Disk** (trwałe dane SQLite):
   - Mount Path: `/app/data`
   - Size: 1 GB
5. Deploy → dostaniesz URL np. `https://mrd-ursynow.onrender.com`

### Railway.app

1. [railway.app](https://railway.app) → New Project → Deploy from GitHub
2. Ustaw zmienne środowiskowe: `JWT_SECRET`, `NODE_ENV=production`
3. Railway automatycznie wykrywa `npm start`

### VPS / własny serwer (nginx + PM2)

```bash
# Na serwerze:
git clone ... lub scp -r mrd-ursynow user@server:~/
cd mrd-ursynow && npm install --production

# PM2 (process manager)
npm install -g pm2
pm2 start backend/server.js --name mrd-ursynow
pm2 save && pm2 startup

# Nginx reverse proxy (/etc/nginx/sites-available/mrd)
server {
    listen 80;
    server_name twoja-domena.pl;
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### Docker

```bash
docker build -t mrd-ursynow .
docker run -d -p 3000:3000 \
  -e JWT_SECRET=zmien-ten-sekret \
  -e NODE_ENV=production \
  -v $(pwd)/data:/app/data \
  -v $(pwd)/uploads:/app/uploads \
  mrd-ursynow
```

---

## 🔐 Konta startowe

| Rola | Email | Hasło |
|------|-------|-------|
| Administrator | admin@mrd-ursynow.pl | Admin123! |
| Przewodniczący | przewodniczacy@mrd-ursynow.pl | Radny123! |
| Wiceprzewodnicząca | wice@mrd-ursynow.pl | Radny123! |

> ⚠️ Zmień hasła po pierwszym logowaniu!

**Logowanie możliwe przez:** adres email LUB nazwę użytkownika

---

## 🔑 System ról (RBAC)

| Rola | Opis |
|------|------|
| Administrator | Pełen dostęp, zarządzanie wszystkim |
| Przewodniczący | Zarządzanie radą, uchwały, głosowania |
| Wiceprzewodniczący | Uprawnienia zbliżone do Przewodniczącego |
| Sekretarz | Dokumenty, protokoły, zadania |
| Prezydium | Szerokie uprawnienia operacyjne |
| Radny | Standardowy dostęp |
| Przewodniczący Komisji | Zarządzanie komisją |
| Członek Komisji | Ograniczony dostęp |
| Gość | Tylko odczyt |

Administrator może tworzyć **własne role** z dowolnym zestawem uprawnień.

---

## 💬 Widoczność kanałów

- **Publiczne** — widoczne dla wszystkich radnych
- **Prywatne** — tylko wybrane role (np. kanał Prezydium)
- **Komisji** — tylko członkowie danej komisji
- **Ogłoszenia** — tylko do odczytu

---

## ✨ Moduły

| Moduł | Opis |
|-------|------|
| 🏠 Dashboard | Powitanie, statystyki, zadania, zdarzenia, aktywność |
| 💬 Komunikator | Kanały, reakcje emoji, przypinanie, wg Discorda |
| ✅ Zadania | Kanban drag & drop, lista, filtry, komentarze |
| 📅 Kalendarz | Miesiąc/tydzień/lista, typy wydarzeń, obecność |
| 📁 Dokumenty | Foldery, upload, PDF, wersje, komentarze |
| 📝 Notatki/Wiki | Hierarchiczne strony, auto-zapis, Notion-style |
| 📜 Uchwały | Workflow statusów: projekt → głosowanie → przyjęta |
| 🗳️ Głosowania | Jawne/anonimowe, live wyniki |
| 🧩 Komisje | Członkowie, zadania, wydarzenia, chat |
| 👥 Radni | Profile, aktywność, przypisanie ról |
| 📊 Analityka | Statystyki, wykresy aktywności |
| ⚙️ Panel admina | RBAC, użytkownicy, logi, ogłoszenia, eksport |
| 🔔 Powiadomienia | Real-time, dzwonek, przeczytane/nieprzeczytane |

---

## 🛠️ Technologie

- **Backend:** Node.js 20, Express 4, Socket.io 4, JWT, bcryptjs, sql.js (SQLite)
- **Frontend:** Vanilla HTML5/CSS3/ES2025 (bez frameworków)
- **Bezpieczeństwo:** Helmet, rate limiting, CORS, bcrypt, RBAC
- **Real-time:** Socket.io (WebSocket + fallback polling)
- **Deployment:** Render, Railway, Docker, VPS, PM2

