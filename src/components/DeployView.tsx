import React, { useEffect, useState } from 'react';
import { Check, Container, Copy, FolderTree, Server, Terminal } from 'lucide-react';
import { api } from '../lib/api';
import { useLanguage } from '../lib/i18n';

type DeployTab = 'dockerCompose' | 'dockerfile' | 'systemd' | 'nginx';

const PROJECT_TREE_IT = `mc-smart-bridge/
├── .env                          # Configurazione a caldo (modificabile da UI, mode 0600)
├── .env.example                  # Template variabili d'ambiente
├── server.ts                     # Backend Express + API + Vite SPA (porta 8000)
├── data/                         # Directory persistente (esclusa da git)
│   ├── recipes.db                # Database SQLite storico + anti-duplicati + config
│   ├── mc_session.json           # Cookie persistenti Monsieur Cuisine (mode 0600)
│   └── uploads/                  # Foto copertina ridimensionate 1200x800 JPEG
├── server/
│   ├── lib/                      # Scaling, dedupe, envManager, mcPayload, ssrf + unit test
│   └── services/                 # Auth, SQLite DB, Gemini AI engine, MC client, scraper
├── src/                          # Frontend React 19 + Tailwind v4 (bilingue IT/EN)
└── deploy/
    ├── docker-compose.yml        # Stack Docker Compose (amd64 & arm64) con volumi persistenti
    ├── Dockerfile                # Immagine multi-arch (Node.js 22 slim)
    ├── mc-bridge.service         # Unit systemd per server Linux personale
    └── nginx-mc-bridge.conf      # Reverse proxy Nginx opzionale (HTTPS Certbot + upload 10M)`;

const PROJECT_TREE_EN = `mc-smart-bridge/
├── .env                          # Hot-reloaded config (editable from UI, mode 0600)
├── .env.example                  # Environment variables template
├── server.ts                     # Express backend + API + Vite SPA (port 8000)
├── data/                         # Persistent data directory (excluded from git)
│   ├── recipes.db                # SQLite history + anti-duplicate DB
│   ├── mc_session.json           # Persistent Monsieur Cuisine cookies (mode 0600)
│   └── uploads/                  # Cover images resized to 1200x800 JPEG
├── server/
│   ├── lib/                      # Scaling, dedupe, envManager, mcPayload, ssrf + unit tests
│   └── services/                 # Auth, SQLite DB, Gemini AI engine, MC client, scraper
├── src/                          # React 19 + Tailwind v4 frontend (bilingual IT/EN)
└── deploy/
    ├── docker-compose.yml        # Multi-arch Docker Compose stack (amd64 & arm64)
    ├── Dockerfile                # Lightweight Node.js 22 image
    ├── mc-bridge.service         # systemd unit for a personal Linux server
    └── nginx-mc-bridge.conf      # Optional Nginx reverse proxy (Certbot HTTPS + 10M upload)`;

const DOCKER_COMMANDS_IT = `# 1. Clona il repository e prepara il file .env
git clone https://github.com/TUO-UTENTE/mc-smart-bridge.git
cd mc-smart-bridge
cp .env.example .env
mkdir -p data

# 2. Avvia il container (multi-arch: PC, mini PC, NAS, Raspberry Pi)
docker compose -f deploy/docker-compose.yml up -d --build

# 3. Controlla i log e lo stato del servizio
docker compose -f deploy/docker-compose.yml logs -f

# Per accedere da tutta la rete locale (LAN), modifica in deploy/docker-compose.yml:
#   ports: ["8000:8000"]   (al posto di "127.0.0.1:8000:8000")`;

const DOCKER_COMMANDS_EN = `# 1. Clone the repository and create your .env file
git clone https://github.com/YOUR-USER/mc-smart-bridge.git
cd mc-smart-bridge
cp .env.example .env
mkdir -p data

# 2. Build and start the container (multi-arch: PC, mini PC, NAS, Raspberry Pi)
docker compose -f deploy/docker-compose.yml up -d --build

# 3. Check container logs and health
docker compose -f deploy/docker-compose.yml logs -f

# For direct LAN access without a reverse proxy, change ports in deploy/docker-compose.yml:
#   ports: ["8000:8000"]   (instead of "127.0.0.1:8000:8000")`;

const SERVER_COMMANDS_IT = `# 1. Installazione su server Linux personale (Node.js 22+)
sudo mkdir -p /opt/mc-smart-bridge && sudo chown $USER:$USER /opt/mc-smart-bridge
git clone https://github.com/TUO-UTENTE/mc-smart-bridge.git /opt/mc-smart-bridge
cd /opt/mc-smart-bridge
npm ci && npm run build
cp .env.example .env

# 2. Avvio come servizio systemd (modifica User/Group nel file .service)
sudo cp deploy/mc-bridge.service /etc/systemd/system/mc-bridge.service
sudo systemctl daemon-reload
sudo systemctl enable --now mc-bridge

# 3. (Opzionale) Reverse proxy Nginx + HTTPS gratuito con Certbot
sudo cp deploy/nginx-mc-bridge.conf /etc/nginx/sites-available/mc-bridge.conf
sudo ln -sf /etc/nginx/sites-available/mc-bridge.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d recipes.yourdomain.com`;

const SERVER_COMMANDS_EN = `# 1. Install on a personal Linux server (Node.js 22+)
sudo mkdir -p /opt/mc-smart-bridge && sudo chown $USER:$USER /opt/mc-smart-bridge
git clone https://github.com/YOUR-USER/mc-smart-bridge.git /opt/mc-smart-bridge
cd /opt/mc-smart-bridge
npm ci && npm run build
cp .env.example .env

# 2. Enable as a background systemd service (set your Linux User/Group in .service)
sudo cp deploy/mc-bridge.service /etc/systemd/system/mc-bridge.service
sudo systemctl daemon-reload
sudo systemctl enable --now mc-bridge

# 3. (Optional) Nginx reverse proxy + free HTTPS via Certbot
sudo cp deploy/nginx-mc-bridge.conf /etc/nginx/sites-available/mc-bridge.conf
sudo ln -sf /etc/nginx/sites-available/mc-bridge.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d recipes.yourdomain.com`;

export function DeployView() {
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  const [files, setFiles] = useState<{
    nginx: string;
    systemd: string;
    dockerCompose: string;
    dockerfile: string;
  } | null>(null);
  const [activeTab, setActiveTab] = useState<DeployTab>('dockerCompose');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    api
      .getDeployFiles()
      .then(setFiles)
      .catch(() => {
        setFiles(null);
      });
  }, []);

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  }

  const activeContent = files
    ? files[activeTab]
    : isEn
      ? 'Loading deployment files...'
      : 'Caricamento file di configurazione...';

  const dockerCommands = isEn ? DOCKER_COMMANDS_EN : DOCKER_COMMANDS_IT;
  const serverCommands = isEn ? SERVER_COMMANDS_EN : SERVER_COMMANDS_IT;
  const projectTree = isEn ? PROJECT_TREE_EN : PROJECT_TREE_IT;

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          {isEn
            ? 'Self-Hosting with Docker & Personal Server'
            : 'Installazione con Docker e Server Personale'}
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          {isEn ? (
            <>
              Ready-to-use configurations to run MC Smart Bridge via <strong>Docker Compose</strong>{' '}
              or directly on a <strong>personal Linux server</strong> (mini PC, Raspberry Pi, NAS,
              or home server) with persistent storage in{' '}
              <span className="font-mono text-xs">data/</span>.
            </>
          ) : (
            <>
              Configurazioni pronte all’uso per eseguire MC Smart Bridge con{' '}
              <strong>Docker Compose</strong> oppure direttamente su un{' '}
              <strong>server Linux personale</strong> (mini PC, Raspberry Pi, NAS o home server) con
              persistenza locale in <span className="font-mono text-xs">data/</span>.
            </>
          )}
        </p>
      </div>

      {/* Quick Commands Split: Docker & Personal Server */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Container className="w-4 h-4 text-[#166534]" />
                <span>
                  {isEn ? 'Option 1: Docker Compose (recommended)' : 'Opzione 1: Docker Compose (consigliata)'}
                </span>
              </h2>
              <button
                type="button"
                onClick={() => copyText('docker', dockerCommands)}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
              >
                {copiedKey === 'docker' ? (isEn ? 'Copied' : 'Copiato') : isEn ? 'Copy' : 'Copia'}
              </button>
            </div>
            <pre className="text-[11px] font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-4 overflow-x-auto leading-relaxed">
              {dockerCommands}
            </pre>
          </div>

          <p className="text-xs text-slate-600 border-t border-slate-200 pt-3 leading-relaxed">
            {isEn
              ? 'Mounts ./data and ./.env as persistent volumes so your SQLite recipes, uploaded photos, and Monsieur Cuisine cookies survive container updates.'
              : 'Monta ./data e ./.env come volumi persistenti così ricette SQLite, foto caricate e cookie Monsieur Cuisine sopravvivono agli aggiornamenti del container.'}
          </p>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Terminal className="w-4 h-4 text-slate-600" />
                <span>
                  {isEn
                    ? 'Option 2: Personal Linux Server (Node.js + systemd)'
                    : 'Opzione 2: Server Personale Linux (Node.js + systemd)'}
                </span>
              </h2>
              <button
                type="button"
                onClick={() => copyText('server', serverCommands)}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
              >
                {copiedKey === 'server' ? (isEn ? 'Copied' : 'Copiato') : isEn ? 'Copy' : 'Copia'}
              </button>
            </div>
            <pre className="text-[11px] font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-4 overflow-x-auto leading-relaxed">
              {serverCommands}
            </pre>
          </div>

          <div className="border-t border-slate-200 pt-3 text-xs text-slate-600 flex items-start gap-2.5">
            <Server className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              {isEn
                ? 'For local home-network use only, you can skip Nginx and open http://<server-ip>:8000 directly. For external HTTPS access, place Nginx or Caddy in front of 127.0.0.1:8000.'
                : 'Se la usi solo nella rete domestica puoi saltare Nginx e aprirla direttamente su http://<ip-server>:8000. Per accesso esterno in HTTPS, usa Nginx o Caddy davanti a 127.0.0.1:8000.'}
            </p>
          </div>
        </section>
      </div>

      {/* Config Viewer Tabs */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
          <div className="overflow-x-auto max-w-full">
            <div
              role="tablist"
              aria-label={isEn ? 'Deployment configuration files' : 'File di configurazione'}
              className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg"
            >
              {(
                [
                  ['dockerCompose', 'docker-compose.yml'],
                  ['dockerfile', 'Dockerfile'],
                  ['systemd', 'systemd (.service)'],
                  ['nginx', 'Nginx (HTTPS / 10M)'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === id}
                  onClick={() => setActiveTab(id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    activeTab === id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => copyText(activeTab, activeContent)}
            className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md whitespace-nowrap"
          >
            {copiedKey === activeTab ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#166534]" />
                <span>{isEn ? 'Copied' : 'Copiato'}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>{isEn ? 'Copy file' : 'Copia file'}</span>
              </>
            )}
          </button>
        </div>

        <pre className="p-5 text-xs font-mono text-slate-800 bg-white overflow-x-auto leading-relaxed">
          {activeContent}
        </pre>
      </section>

      {/* Project Structure */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <FolderTree className="w-4 h-4 text-slate-500" />
            <span>{isEn ? 'Repository folder structure' : 'Struttura cartelle progetto'}</span>
          </h2>
          <button
            type="button"
            onClick={() => copyText('tree', projectTree)}
            className="text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            {copiedKey === 'tree' ? (isEn ? 'Copied' : 'Copiato') : isEn ? 'Copy' : 'Copia'}
          </button>
        </div>
        <pre className="text-[11px] font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-4 overflow-x-auto leading-relaxed">
          {projectTree}
        </pre>
      </section>
    </div>
  );
}
