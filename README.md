<p align="center">
  <img src="public/logo.png" alt="ABStudy" width="280" />
</p>

# ABStudy

Webapp per organizzare slide universitarie, suddividerle in lezioni via AI locale, leggere PDF con note e tracciare il progresso.

## Funzionalità

- Registrazione e login (email/password o Google)
- Gestione account e ricerca utenti
- Condivisione interi corsi tra utenti
- Corsi con upload PDF
- Suddivisione automatica in lezioni con **Groq API** o **Ollama** (configurabile)
- **Setup guidato** al primo accesso: inserisci la chiave Groq dall'interfaccia
- **Pagina Impostazioni**: provider AI, chiave Groq personale, modelli
- Fallback automatico se Ollama non è disponibile
- Lettore PDF minimal con note per pagina
- Progresso lettura sincronizzato tra dispositivi
- Barra percentuale lezioni completate per corso

## Requisiti

- Node.js 20+
- Docker (PostgreSQL; Ollama opzionale se usi Groq)
- Chiave API Groq personale (inserita dall'interfaccia) oppure Ollama locale

## Setup locale

```bash
# Avvia PostgreSQL (e opzionalmente Ollama)
docker compose up -d postgres

# Configura variabili d'ambiente
cp .env.example .env

# Migrazioni database
npm run db:migrate

# Avvia in sviluppo
npm run dev
```

Apri [http://localhost:3000](http://localhost:3000), registrati e completa il **setup guidato** con la tua chiave Groq ([console.groq.com](https://console.groq.com/keys)).

### Ollama (opzionale, solo locale)

```bash
docker compose up -d ollama
docker compose exec ollama ollama pull llama3.2
```

Oppure installazione nativa:

```bash
# Arch Linux
sudo pacman -S ollama
sudo systemctl start ollama
ollama pull llama3.2
```

## Deploy cloud (Render free tier)

Stack consigliato: **Render** (app Docker) + database PostgreSQL su Render o [Neon](https://neon.tech) (free).

### 1. Database

Crea un database PostgreSQL e copia la `DATABASE_URL`.

### 2. Deploy su Render

1. Collega il repository GitHub a [Render](https://render.com)
2. Usa il file `render.yaml` (Blueprint) oppure crea un **Web Service** con runtime Docker
3. Imposta le variabili d'ambiente:
   - `DATABASE_URL` — connection string PostgreSQL
   - `AUTH_SECRET` — stringa casuale lunga (Render può generarla)
   - `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` — opzionali, per login Google
4. Aggiungi un **disco persistente** montato su `/app/uploads` (1 GB) per i PDF
5. Deploy: al primo avvio esegue `prisma migrate deploy` automaticamente

### 3. Primo utilizzo

1. Apri l'URL pubblico dell'app
2. Registrati
3. Completa il wizard di setup inserendo la **tua chiave Groq**
4. Ogni utente usa la propria chiave (cifrata nel database)

> **Nota:** Ollama non è disponibile in cloud su free tier. Usa Groq con chiave personale.

### Health check

`GET /api/health` — verifica connessione database (usato da Render).

## Variabili d'ambiente

| Variabile | Descrizione | Default |
|-----------|-------------|---------|
| `DATABASE_URL` | Connection string PostgreSQL | — |
| `AUTH_SECRET` | Segreto per sessioni e cifratura chiavi | — |
| `AUTH_GOOGLE_ID` | Client ID OAuth Google | — |
| `AUTH_GOOGLE_SECRET` | Client secret OAuth Google | — |
| `GROQ_API_KEY` | Fallback globale (opzionale) | — |
| `GROQ_MODEL` | Modello Groq per testo | `llama-3.3-70b-versatile` |
| `GROQ_VISION_MODEL` | Modello Groq vision per slide con immagini | `meta-llama/llama-4-scout-17b-16e-instruct` |
| `UPLOAD_DIR` | Directory PDF caricati | `./uploads` |
| `SECRETS_ENCRYPTION_KEY` | Chiave cifratura API utente (opzionale) | usa `AUTH_SECRET` |
| `OLLAMA_BASE_URL` | URL API Ollama (solo locale) | `http://localhost:11434` |
| `OLLAMA_MODEL` | Modello Ollama predefinito | `llama3.2` |

## Come funziona l'AI

1. All'upload, il testo viene estratto pagina per pagina dal PDF; le pagine vengono anche renderizzate come immagini per l'analisi visiva
2. **Groq** (con la tua chiave personale) o **Ollama** (locale) analizza testo e immagini delle slide e crea lezioni
3. Nel lettore, "Spiega con Groq" e "Cosa chiedere?" usano testo + immagine della pagina corrente

La chiave Groq si inserisce nel **setup iniziale** o in **Impostazioni**; viene cifrata nel database.

## Struttura

- `src/app/` — pagine e API routes
- `src/components/` — UI (lettore PDF, dashboard, upload)
- `src/lib/` — logica (Ollama, estrazione PDF, progresso)
- `uploads/` — PDF caricati (locale)
- `prisma/` — schema database

## Script

```bash
npm run dev                # Sviluppo
npm run build              # Build produzione
npm run start              # Avvia build
npm run start:prod         # Migrazioni + avvio produzione
npm run db:migrate         # Migrazioni sviluppo
npm run db:migrate:deploy    # Migrazioni produzione
```
