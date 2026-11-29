# MC Smart Bridge

**English** · [Italiano](#italiano)

Self-hosted web application to import, AI-convert, smart-scale, review, and upload recipes directly to your **Silvercrest Monsieur Cuisine Smart (MC3.0)** cloud account (`www.monsieur-cuisine.com`).

Built with **Node.js, TypeScript, Express, SQLite, React 19, and Tailwind CSS** — ready to run via **Docker** or on any **personal Linux server** (mini PC, home server, NAS, or Raspberry Pi), with a full **bilingual interface (English / Italian)**.

---

## Key Features

- **Bilingual UI & AI Output (IT / EN):** Switch between Italian and English directly from the header or login screen; Gemini generates recipe titles, instructions, and optimization notes in your selected language.
- **URL & Plain-Text Import:** Automatically extracts structured recipe data (Schema.org JSON-LD, OpenGraph, DOM) from cooking sites (GialloZafferano, Thermomix/Bimby blogs, ZauberMix, etc.) with SSRF protection and cover photo download/resize (`1200×800` JPEG).
- **AI Conversion Engine (Google Gemini Structured Outputs):**
  - **Smart Scaling (by multiplier, people count, or single ingredient):** Scale recipes by preset/custom multiplier (`0.25x–4.0x`), by changing the number of **servings/people**, or by modifying **any single ingredient quantity** to proportionally recalculate the entire recipe. Salt, spices, garlic, sugar, and sauté oil stay non-linearly capped (`1.2x–1.3x`), with practical rounding (`5/10 g`, whole eggs).
  - **3.0 L Bowl Capacity Guard:** Estimates total volume, dry rice/pasta weight (`500 g` cap), and vegetable/liquid mass (`1.4 kg` warning) and adjusts cooking durations when scaling up.
  - **Anti-Shredding Mechanical Optimization:** Replaces continuous Speed 1 with native automatic programs (`Searing`, `Slow Cooking`, `Cooking / Boiling`, `Kneading`, `Steaming`, `Pureeing`, `Turbo`) and flags **Reverse** rotation and **Blade Cover** usage.
  - **Nutrition & Official Categories:** Calculates kcal, protein, carbs, and fat per serving and dynamically syncs category IDs from your Monsieur Cuisine account via `load_recipe_post`.
- **Human-in-the-Loop Review:** Edit every field, upload a custom cover photo (up to 10 MB), and accept or reject individual AI optimization proposals with one click.
- **Duplicate Prevention (SQLite + Cloud):** Checks both local history (`data/recipes.db`, normalized URL + >85% fuzzy title match) and your remote Monsieur Cuisine cloud recipes, with an optional *Force re-import* override.
- **Direct Monsieur Cuisine Smart Cloud Upload:** Integrates with `www.monsieur-cuisine.com` (`/proxy-api`, `POST api/v3/auth/user/recipes/`, 3-step presigned media upload) to save recipes as drafts synced to your device.
- **Online `.env` Settings Panel:** Edit credentials and settings from the web UI with hot in-memory reload (no manual restart required), test Gemini AI, and export/import persistent session cookies.

---

## How to Get Your Account Credentials & API Keys

### 1. Google Gemini API Key (`GEMINI_API_KEY`)
1. Open [Google AI Studio](https://aistudio.google.com/apikey) and sign in with a Google account.
2. Click **Create API key** and copy the key (`AIza...`).
3. Paste it into `.env` or directly in the web app under **Settings (.env)**, then click **Test AI Connection**.

### 2. Monsieur Cuisine Smart Account (`monsieur-cuisine.com`)
MC Smart Bridge uses your regular **Lidl / Monsieur Cuisine** account (the same email & password linked on your Monsieur Cuisine Smart screen).

#### Method A — Direct Email & Password Login
1. Open **Settings (.env)** in the web app.
2. Enter your Lidl / Monsieur Cuisine email in `MC_EMAIL` and password in `MC_PASSWORD`, then click **Save .env & Hot Reload**.
3. Click **Force MC Login Renewal**.

#### Method B — Browser Cookie Export (Recommended if Lidl blocks server login)
Lidl's login gateway (`accounts.lidl.com`) frequently triggers Akamai anti-bot checks, CAPTCHAs, or 2FA on automated requests. Exporting your active browser cookies takes 30 seconds and stays valid for weeks:

**Option 1 — Using the Cookie-Editor extension (easiest)**
1. Install **Cookie-Editor** on Chrome, Edge, Brave, or Firefox.
2. Open `https://www.monsieur-cuisine.com` in your browser and sign in normally until you see your profile / *My recipes*.
3. While on `www.monsieur-cuisine.com`, click the **Cookie-Editor** icon → **Export** → **Export as JSON** (copies to clipboard).
4. In MC Smart Bridge, open **Settings (.env)** → **Import Session Cookies**, paste the JSON, and click **Save & Verify MC Cookies**.

**Option 2 — Using Browser DevTools (no extension needed)**
1. Sign in to `https://www.monsieur-cuisine.com` and press `F12` → **Network** tab.
2. Reload the page (`F5`) and click the first document request to `www.monsieur-cuisine.com`.
3. Under **Request Headers**, copy the entire value of the `Cookie:` header (it must include `wordpress_logged_in_*` and `lidl_sso_id_token`).
4. Paste that string into **Settings (.env)** → **Import Session Cookies** and click **Save & Verify MC Cookies**.

> Cookies are saved locally in `data/mc_session.json` (permissions `0600`) so they survive container and server restarts. You can back them up or restore them anytime from the Settings panel.

---

## Installation

### Option 1: Docker Compose (Recommended)

Works on any `x86_64` or `ARM64` host (PC, home server, NAS, mini PC, Raspberry Pi).

```bash
git clone https://github.com/YOUR-USERNAME/mc-smart-bridge.git
cd mc-smart-bridge
cp .env.example .env
mkdir -p data
docker compose -f deploy/docker-compose.yml up -d --build
```

- By default, the container binds to `127.0.0.1:8000` (ideal behind Nginx/Caddy).
- For direct LAN access (`http://<server-ip>:8000`), change `ports` in `deploy/docker-compose.yml` to `"8000:8000"`.
- Persistent volumes (`./data` and `./.env`) preserve your SQLite database, cover images, and Monsieur Cuisine cookies across rebuilds.

### Option 2: Personal Linux Server (Node.js + systemd + optional Nginx)

**Prerequisites:** Node.js **20+** (recommended **22 LTS**).

```bash
sudo mkdir -p /opt/mc-smart-bridge && sudo chown $USER:$USER /opt/mc-smart-bridge
git clone https://github.com/YOUR-USERNAME/mc-smart-bridge.git /opt/mc-smart-bridge
cd /opt/mc-smart-bridge
npm ci
npm run build
cp .env.example .env
```

Edit `.env` (or configure everything from the web UI after first login):

```env
PORT=8000
APP_PASSWORD=choose-a-strong-password
GEMINI_API_KEY=your-gemini-api-key
MC_EMAIL=your-account@example.com
MC_PASSWORD=your-lidl-password
DEFAULT_MULTIPLIER=1.5
MC_BASE_URL=https://www.monsieur-cuisine.com
MC_LOCALE=en-US
```

Start as a background `systemd` service (edit `User=` / `Group=` inside `deploy/mc-bridge.service` first):

```bash
sudo cp deploy/mc-bridge.service /etc/systemd/system/mc-bridge.service
sudo systemctl daemon-reload
sudo systemctl enable --now mc-bridge
sudo journalctl -u mc-bridge -f
```

#### Optional: Nginx Reverse Proxy + Free HTTPS (Certbot)

```bash
sudo cp deploy/nginx-mc-bridge.conf /etc/nginx/sites-available/mc-bridge.conf
sudo nano /etc/nginx/sites-available/mc-bridge.conf   # replace recipes.yourdomain.com
sudo ln -sf /etc/nginx/sites-available/mc-bridge.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d recipes.yourdomain.com
```

### Local Development & Tests

```bash
npm install
cp .env.example .env
npm run dev    # Dev server on http://localhost:3000
npm test       # Unit test suite (node:test via tsx)
npm run lint   # TypeScript type-check (tsc --noEmit)
```

---

## Security & GitHub Checklist

- Never commit `.env` or `data/` (already excluded in `.gitignore`).
- Web UI and APIs are protected by a password (`scrypt` hash) and signed `HttpOnly` session cookies.
- `.env` and `data/mc_session.json` are written with restrictive `0600` file permissions.
- External URL scraping includes SSRF validation (blocks private/loopback/metadata IPs) and image uploads are re-encoded server-side with `sharp`.

---

## Credits

Unofficial `monsieur-cuisine.com` integration patterns (`/proxy-api`, `api/v3/auth/user/recipes/`, presigned media upload, `load_recipe_post`) are inspired by:

- [`gerkensm/smart-recipe`](https://github.com/gerkensm/smart-recipe)
- [`pgreda/Unofficial-Monsieur-Cuisine-MCP`](https://github.com/pgreda/Unofficial-Monsieur-Cuisine-MCP)

---

<a id="italiano"></a>

# MC Smart Bridge (Italiano)

[English](#mc-smart-bridge) · **Italiano**

Applicazione web self-hosted per importare, convertire con AI, riproporzionare, revisionare e caricare ricette direttamente sul proprio account cloud **Silvercrest Monsieur Cuisine Smart (MC3.0)** (`www.monsieur-cuisine.com`).

Sviluppata con **Node.js, TypeScript, Express, SQLite, React 19 e Tailwind CSS** — pronta per girare con **Docker** oppure su un **server personale Linux** (mini PC, home server, NAS o Raspberry Pi), con interfaccia **bilingue (Italiano / Inglese)**.

---

## Funzionalità principali

- **Interfaccia e conversione AI bilingue (IT / EN):** seleziona Italiano o Inglese dalla barra superiore o dalla schermata di login; anche i passaggi e i titoli generati dall'AI seguono la lingua attiva.
- **Importazione da URL o testo libero:** estrae automaticamente i dati strutturati (Schema.org JSON-LD, OpenGraph, DOM) da blog di cucina, GialloZafferano, ricettari Bimby, ZauberMix, ecc., con protezione SSRF e download/resize automatico della foto di copertina (`1200×800` JPEG).
- **Motore AI (Google Gemini Structured Outputs):**
  - **Riproporzionamento intelligente (moltiplicatore, persone o singolo ingrediente):** ricalcola tutta la ricetta scegliendo un moltiplicatore (`0.25x–4.0x`), cambiando direttamente il numero di **persone/porzioni**, oppure modificando la quantità di un **singolo ingrediente**. Sale, spezie, aglio, zucchero e olio del soffritto restano limitati (`1.2x–1.3x`) con arrotondamenti pratici (`5/10 g`, uova intere).
  - **Controllo capienza boccale (max 3,0 L):** stima volume totale, grammi di riso/pasta secca (limite `500 g`) e massa verdure/liquidi (`1,4 kg`), adeguando automaticamente i tempi di cottura.
  - **Ottimizzazione meccanica anti-sfaldamento:** propone la sostituzione della Velocità 1 continua con i programmi automatici nativi (`Rosolare`, `Cottura lenta`, `Cuocere / Bollire`, `Impastare`, `Cottura a vapore`, `Frullare`, `Turbo`) e segnala **Antiorario** e **Coprilame**.
  - **Valori nutrizionali e categorie ufficiali:** calcola kcal, proteine, carboidrati e grassi per porzione e sincronizza dinamicamente gli ID categoria dal tuo account Monsieur Cuisine via `load_recipe_post`.
- **Revisione Human-in-the-Loop:** modifica ogni campo, carica una foto personalizzata (fino a 10 MB) e accetta o rifiuta singolarmente le ottimizzazioni proposte dall'AI.
- **Controllo anti-duplicati (SQLite + Cloud):** controlla sia l'archivio locale (`data/recipes.db`, URL normalizzato + titoli simili >85%) sia le ricette già presenti sul cloud Monsieur Cuisine, con flag opzionale *Forza re-importazione*.
- **Pannello Impostazioni `.env` online:** aggiorna credenziali e parametri dall'interfaccia web con ricarica a caldo in memoria (senza riavvio manuale), testa Gemini AI e gestisci import/export dei cookie.

---

## Come recuperare i dati di accesso e le chiavi API

### 1. Chiave API Google Gemini (`GEMINI_API_KEY`)
1. Apri [Google AI Studio](https://aistudio.google.com/apikey) e accedi con il tuo account Google.
2. Clicca su **Create API key** e copia la chiave (`AIza...`).
3. Inseriscila nel file `.env` oppure direttamente nell'app alla voce **Impostazioni .env**, poi premi **Testa connessione AI**.

### 2. Account Monsieur Cuisine Smart (`monsieur-cuisine.com`)
MC Smart Bridge usa il normale account **Lidl / Monsieur Cuisine** (la stessa email e password collegata sullo schermo del robot).

#### Metodo A — Login diretto con Email e Password
1. Apri **Impostazioni .env** nell'interfaccia web.
2. Inserisci email e password in `MC_EMAIL` e `MC_PASSWORD` e clicca **Salva .env e ricarica a caldo**.
3. Clicca **Forza Rinnovo Login MC**.

#### Metodo B — Esportazione Cookie dal browser (Consigliato se Lidl blocca il login automatico)
Il portale Lidl (`accounts.lidl.com`) attiva spesso blocchi anti-bot Akamai, CAPTCHA o 2FA sui login provenienti da server o container Docker. Esportare i cookie dal browser richiede 30 secondi e resta valido per settimane:

**Opzione 1 — Con estensione Cookie-Editor (più semplice)**
1. Installa l'estensione **Cookie-Editor** su Chrome, Edge, Brave o Firefox.
2. Apri `https://www.monsieur-cuisine.com` dal browser ed effettua il login fino a vedere il tuo profilo / *Le mie ricette*.
3. Restando su `www.monsieur-cuisine.com`, clicca sull'icona di **Cookie-Editor** → **Export** → **Export as JSON** (copia il JSON negli appunti).
4. In MC Smart Bridge vai su **Impostazioni .env** → **Importa Cookie di sessione**, incolla il JSON e premi **Salva e verifica Cookie MC**.

**Opzione 2 — Con DevTools del browser (senza estensioni)**
1. Accedi a `https://www.monsieur-cuisine.com` e premi `F12` → scheda **Network / Rete**.
2. Ricarica la pagina (`F5`) e clicca la prima richiesta verso `www.monsieur-cuisine.com`.
3. Nella sezione **Request Headers**, copia l'intero valore della riga `Cookie:` (deve contenere `wordpress_logged_in_*` e `lidl_sso_id_token`).
4. Incolla la stringa in **Impostazioni .env** → **Importa Cookie di sessione** e premi **Salva e verifica Cookie MC**.

> I cookie vengono salvati in `data/mc_session.json` (permessi `0600`) e sopravvivono ai riavvii di Docker o del server. Puoi esportarli/reimportarli come backup JSON in qualsiasi momento.

---

## Installazione

### Opzione 1: Docker Compose (Consigliata)

Compatibile con qualsiasi sistema `x86_64` o `ARM64` (PC, home server, NAS, mini PC, Raspberry Pi).

```bash
git clone https://github.com/TUO-UTENTE/mc-smart-bridge.git
cd mc-smart-bridge
cp .env.example .env
mkdir -p data
docker compose -f deploy/docker-compose.yml up -d --build
```

- Di default il container espone la porta su `127.0.0.1:8000` (ideale dietro Nginx/Caddy).
- Per accedere direttamente da tutta la rete locale (`http://<ip-server>:8000`), cambia `ports` in `deploy/docker-compose.yml` in `"8000:8000"`.
- I volumi `./data` e `./.env` preservano database SQLite, foto caricate e cookie Monsieur Cuisine ad ogni aggiornamento.

### Opzione 2: Server Personale Linux (Node.js + systemd + Nginx opzionale)

**Prerequisiti:** Node.js **20+** (consigliato **22 LTS**).

```bash
sudo mkdir -p /opt/mc-smart-bridge && sudo chown $USER:$USER /opt/mc-smart-bridge
git clone https://github.com/TUO-UTENTE/mc-smart-bridge.git /opt/mc-smart-bridge
cd /opt/mc-smart-bridge
npm ci
npm run build
cp .env.example .env
```

Compila `.env` (oppure configura tutto dalla web UI dopo il primo accesso), poi abilita il servizio `systemd` (imposta prima il tuo utente Linux in `User=` e `Group=` dentro `deploy/mc-bridge.service`):

```bash
sudo cp deploy/mc-bridge.service /etc/systemd/system/mc-bridge.service
sudo systemctl daemon-reload
sudo systemctl enable --now mc-bridge
sudo journalctl -u mc-bridge -f
```

#### Opzionale: Reverse Proxy Nginx + HTTPS gratuito (Certbot)

```bash
sudo cp deploy/nginx-mc-bridge.conf /etc/nginx/sites-available/mc-bridge.conf
sudo nano /etc/nginx/sites-available/mc-bridge.conf   # sostituisci recipes.yourdomain.com
sudo ln -sf /etc/nginx/sites-available/mc-bridge.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d recipes.yourdomain.com
```

### Sviluppo locale e test

```bash
npm install
cp .env.example .env
npm run dev    # Server di sviluppo su http://localhost:3000
npm test       # Suite di unit test (node:test via tsx)
npm run lint   # Controllo tipi TypeScript (tsc --noEmit)
```

---

## Sicurezza prima di caricare su GitHub

- Non fare mai commit di `.env` né della cartella `data/` (sono già esclusi in `.gitignore`).
- Interfaccia web e API sono protette da login con password (`scrypt`) e sessione firmata `HttpOnly`.
- I file `.env` e `data/mc_session.json` vengono scritti con permessi `0600`.
- Lo scraping degli URL include protezione SSRF e le immagini caricate vengono validate e ricodificate lato server con `sharp`.
