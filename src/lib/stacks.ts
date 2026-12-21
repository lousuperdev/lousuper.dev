// Stacks — self-hosting blueprints (SEED PACKET, grown up).
// Each stack is a complete, copy-paste Docker Compose recipe plus an honest
// deploy guide. Readers run these on their OWN server: lousuper.dev never
// hosts, sees, or holds custody of anyone's apps, content, or data.
// Pure serializable data on purpose, same rule as the tool registry.

export interface StackResources {
  /** RAM the stack wants, in plain terms. */
  ram: string;
  /** Disk the stack wants, in plain terms. */
  disk: string;
  /** Typical monthly hosting cost, in plain terms. */
  monthly: string;
}

export interface StackDef {
  slug: string;
  name: string;
  /** Fun codename, assigned at birth — same convention as the tool registry. */
  codename: string;
  tagline: string;
  description: string;
  category: string;
  /** License of the software the stack runs. */
  license: string;
  resources: StackResources;
  /** Complete docker-compose.yml contents, ready to save and run. */
  compose: string;
  /** How this maps onto a one-click Coolify deployment. */
  coolify: string;
  /** The deploy guide, in order. */
  steps: string[];
  /** Honest caveats — costs, limits, and sharp edges. */
  caveats: string[];
  featured?: boolean;
}

export const STACKS: StackDef[] = [
  {
    slug: "party-line",
    name: "Party Line — Private Chat Server",
    codename: "PARTY LINE",
    tagline: "Your own chat server. Your rules, your data, no landlord.",
    description:
      "A private chat server built on Matrix — the open, federated protocol — running Synapse (the reference server) with Element Web as the chat client your people open in a browser or as an app. Think Discord or Slack, except the server sits on hardware you control, accounts are yours, and end-to-end encryption is on by default in direct messages and private rooms. The honest scaling story: around 100 users runs happily on a $6–12/mo VPS from any provider (we run ours on Vultr). A few thousand users wants a bigger box or a small dedicated server. Ten thousand and up is a worker-based deployment with object storage. A million users is real infrastructure — a platform team, not a weekend project — and this blueprint will not pretend otherwise. Run the Chat Cost Calculator (codename CHATTERBOX) in the toolbox for numbers matched to your community size.",
    category: "Flagship",
    license: "Apache-2.0 (Synapse and Element Web); PostgreSQL License (database)",
    resources: {
      ram: "2–4 GB for up to ~200 users; 8–16 GB at a few thousand",
      disk: "20 GB to start; media retention decides the rest (see the calculator)",
      monthly: "~100 users: $6–12/mo VPS · ~10k users: dedicated hardware · 1M users: real infrastructure",
    },
    compose:
`# PARTY LINE — Matrix Synapse + Element Web + Postgres
# Save as docker-compose.yml, replace every change-me value and the
# example.com names BEFORE the first start, then follow the deploy guide.
services:
  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: synapse
      POSTGRES_USER: synapse
      POSTGRES_PASSWORD: change-me-use-a-long-random-password
    volumes:
      - postgres-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U synapse -d synapse"]
      interval: 10s
      timeout: 5s
      retries: 5

  synapse:
    image: matrixdotorg/synapse:latest
    restart: unless-stopped
    depends_on:
      postgres:
        condition: service_healthy
    environment:
      SYNAPSE_SERVER_NAME: chat.example.com
      SYNAPSE_REPORT_STATS: "no"
    volumes:
      - synapse-data:/data
    ports:
      - "8008:8008"

  element:
    image: vectorim/element-web:latest
    restart: unless-stopped
    depends_on:
      - synapse
    ports:
      - "8080:80"

volumes:
  postgres-data:
  synapse-data:
`,
    coolify:
      "In Coolify: create a new resource from this same docker-compose.yml (Coolify reads Compose natively). Give the element service the domain chat.example.com and the synapse service matrix.chat.example.com, let Coolify's built-in proxy terminate HTTPS for both, and set the same environment values in the Coolify UI instead of editing the file. The one manual step stays manual: generating homeserver.yaml and pointing it at Postgres (step 3 of the guide) happens in a one-off command either way.",
    steps: [
      "Point DNS at your server: an A record for chat.example.com (Element) and one for matrix.chat.example.com (Synapse). Put a reverse proxy with HTTPS (Caddy, Traefik, or Coolify) in front — chat over plain HTTP is not a thing you ship.",
      "Save the Compose file as docker-compose.yml and replace every placeholder: the Postgres password, and SYNAPSE_SERVER_NAME with your real domain (for example example.com if accounts should read @you:example.com). The server name is permanent — user IDs are minted from it — so pick it like it matters, because it does.",
      "Generate the Synapse config once: docker compose run --rm synapse generate. Then edit data/homeserver.yaml inside the synapse-data volume: set public_baseurl to https://matrix.chat.example.com/, and switch the database section from SQLite to Postgres (name: psycopg2, host: postgres, user/password/database matching the Compose file). SQLite is a demo, not a deployment.",
      "Start everything: docker compose up -d. Watch docker compose logs -f synapse until it reports listening on 8008.",
      "Create your admin account: docker compose exec synapse register_new_matrix_user -c /data/homeserver.yaml http://localhost:8008 — answer yes to admin. This is your account; there is no company above it.",
      "Open https://chat.example.com, sign in, and turn OFF open registration in homeserver.yaml (enable_registration: false) unless you genuinely want strangers signing up. Invite people by creating their accounts the same way, or enable registration briefly and close it again.",
      "Set a media retention policy in homeserver.yaml (media_retention) — 90 days is a sane default — or your disk becomes a museum of every GIF ever posted. Then back the whole thing up (the SAFETY DEPOSIT stack on this page is built for exactly this).",
    ],
    caveats: [
      "End-to-end encryption (E2EE), in plain English: in encrypted rooms, messages are scrambled on the sender's device and only unscrambled on the recipients' devices. Your server delivers and stores scrambled blobs it cannot read. That also means there is no password reset that recovers old messages — if a user loses all their devices and their recovery key, their encrypted history is gone. That is the deal, and it is the same deal Signal makes.",
      "You are the moderator. There is no trust-and-safety team, no report queue staffed by anyone but you, and no one to appeal to. For a friends-and-family server that is a feature; for a public community it is a job.",
      "Federation is optional and double-edged: joining big public rooms makes your small server store and process a firehose of other people's traffic. A private server with federation off (or limited) is dramatically cheaper to run.",
      "Costs scale with media, not messages. Text is nearly free; a community that lives on video clips eats disk. The $6–12/mo figure assumes modest media and a retention policy — see the Chat Cost Calculator for your numbers.",
      "Synapse is the reference server and it is hungry compared to newer implementations. It is also the most battle-tested. That trade is deliberate in this blueprint.",
    ],
    featured: true,
  },
  {
    slug: "private-file-delivery",
    name: "Private File Delivery",
    codename: "DEAD DROP",
    tagline: "Send big files to specific people — with links that expire.",
    description:
      "FileBrowser gives you a clean web file manager behind its own login, running on your server and nobody else's. Upload a file, create a share link with an expiry date and its own password, send the link. When the link expires, it dies — no file sitting in a stranger's cloud forever, no 'anyone with the link' roulette on a platform you do not control. Built for creators delivering sets, galleries, and client files: you hold the files, you hold the keys, and delivery stops being a monthly subscription to someone else's hard drive.",
    category: "Creators",
    license: "Apache-2.0 (FileBrowser)",
    resources: {
      ram: "256 MB is plenty; 512 MB if you push very large archives around",
      disk: "However much you deliver — the files are the disk",
      monthly: "$6/mo VPS class; storage, not compute, is the bill",
    },
    compose:
`# DEAD DROP — FileBrowser with expiring share links
services:
  filebrowser:
    image: filebrowser/filebrowser:latest
    restart: unless-stopped
    # Match this to the owner of the ./files folder on the host so
    # uploads and downloads have sane permissions.
    user: "1000:1000"
    volumes:
      - ./files:/srv
      - filebrowser-db:/database
    ports:
      - "8081:80"

volumes:
  filebrowser-db:
`,
    coolify:
      "In Coolify: deploy the Compose file as-is, attach the domain (for example files.example.com) to the filebrowser service, and mount a persistent volume at /srv so uploads survive redeploys. Create the admin user and share links in the FileBrowser UI exactly as in the guide — Coolify changes how it ships, not how it runs.",
    steps: [
      "Create the folder the stack serves: mkdir files, and put the Compose file next to it. Start with docker compose up -d.",
      "Open the server on port 8081 and sign in with the first-run credentials FileBrowser prints in its log (docker compose logs filebrowser) — then immediately change the admin password in Settings. That default password is public knowledge; leaving it is leaving the door open.",
      "Put HTTPS in front (Caddy, Traefik, or Coolify) and a real domain on it before you send a single link. Share links are bearer tokens — anyone holding one can download until it expires — so the connection protecting them should be encrypted.",
      "Create one user per client or per collaborator (Users → New), scoped to only the folder they should see. Never share your admin login; a scoped user who leaks a password loses a folder, not the archive.",
      "To deliver: upload the file into that client's folder, select it, choose Share, and set an expiry (24 hours to 7 days covers most deliveries) plus a share password for anything sensitive. Send the link and the password over two different channels.",
      "Audit monthly: Shares lists every live link. Kill anything that outlived its job. Expired links die on their own; the list is how you prove it.",
    ],
    caveats: [
      "A share link is a key, not an identity check: anyone it gets forwarded to can use it until it expires. Expiry and share passwords are the controls — use both for paid work.",
      "FileBrowser's auth protects the management UI and scoped browsing; it is not end-to-end encryption. The server operator (you) can read the files. For client work that is normally the point — say so plainly in your delivery terms.",
      "Disk is destiny: a delivery folder nobody cleans becomes the whole VPS. Set a per-client folder habit and a monthly cleanup, or pair this with the SAFETY DEPOSIT backup stack and an expiry routine.",
      "Bandwidth is the hidden cost on cheap VPS plans. A 4 GB set downloaded 50 times is 200 GB of transfer — check your plan's allowance before a big launch day.",
    ],
  },
  {
    slug: "creator-backup",
    name: "Creator Backup — 3-2-1",
    codename: "SAFETY DEPOSIT",
    tagline: "Your archive, backed up like you mean it: 3 copies, 2 media, 1 off-site.",
    description:
      "The 3-2-1 rule, translated: keep THREE copies of anything you cannot afford to lose, on TWO different kinds of storage, with ONE copy somewhere else entirely. This stack runs restic — a fast, encrypted, deduplicating backup tool — on a schedule inside Docker: it snapshots a data volume every day, keeps a rolling history (7 daily, 4 weekly, 6 monthly), and prunes the rest. Restic encrypts backups with a password only you hold, and deduplication means ten snapshots of a photo archive cost barely more than one. The compose below backs up to a second disk mounted on the same machine; the guide shows how to point the same setup at an off-site target, which is what makes it 3-2-1 instead of just a folder with confidence.",
    category: "Creators",
    license: "BSD-2-Clause (restic)",
    resources: {
      ram: "512 MB while a backup runs; idle the rest of the day",
      disk: "Backup target sized at roughly 1.5× the data it protects",
      monthly: "$0 on hardware you own; off-site object storage for a creator archive is typically a few dollars a month",
    },
    compose:
`# SAFETY DEPOSIT — scheduled restic backups of a data volume
# The restic service snapshots /data once a day, keeps 7 daily / 4 weekly /
# 6 monthly snapshots, and prunes. Point RESTIC_REPOSITORY at an off-site
# target (see the guide) to complete the 3-2-1 rule.
services:
  restic:
    image: restic/restic:latest
    restart: unless-stopped
    hostname: creator-backup
    environment:
      RESTIC_REPOSITORY: /backup/repository
      RESTIC_PASSWORD: change-me-without-this-password-backups-are-unreadable
    volumes:
      # The data being protected. "external: true" means: attach the volume
      # your other stack already uses. Swap this for a bind mount of a host
      # folder (for example ./my-files:/data:ro) if your files live on disk.
      - creator-data:/data:ro
      - ./backups:/backup
    entrypoint: ["/bin/sh", "-c"]
    command:
      - |
        restic snapshots || restic init
        while true; do
          restic backup /data --tag scheduled
          restic forget --keep-daily 7 --keep-weekly 4 --keep-monthly 6 --prune
          sleep 86400
        done

volumes:
  creator-data:
    external: true
`,
    coolify:
      "In Coolify: deploy the Compose file as a scheduled service on the same server as the stack it protects, and attach the target stack's volume (or a host bind mount) at /data. Store RESTIC_PASSWORD as a Coolify environment secret — and ALSO in your password manager, because Coolify is not the only place that password needs to survive. The loop runs the same; Coolify just babysits the container.",
    steps: [
      "Decide what /data is: the Docker volume of the stack you are protecting (mark it external, as in the file), or a host folder bind-mounted read-only. Read-only is deliberate — the backup job can never damage the originals.",
      "Choose the repository: ./backups on a second disk is copy #2. For copy #3 (off-site), change RESTIC_REPOSITORY to an S3-compatible target (restic speaks S3 natively — set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY in the environment) so a dead server, a theft, or a fire cannot take both copies.",
      "Set RESTIC_PASSWORD to a long generated password and store it in your password manager before the first run. Restic backups are encrypted with it; lose it and the backups are mathematically indistinguishable from noise. This is the one step people skip and regret on the worst day.",
      "Start it: docker compose up -d. Watch the first run with docker compose logs -f restic — you should see a repository init (first time only) and a completed snapshot with a file count and size.",
      "Verify, do not trust: docker compose exec restic restic snapshots shows the history. A backup you have never listed is a hope, not a backup.",
      "Rehearse a restore before you need one: docker compose exec restic restic restore latest --target /tmp/restore, then look at the files. Restore day is the wrong day to learn the commands.",
      "Put a calendar reminder, monthly, to eyeball the snapshot list and the target disk's free space. Pruning keeps history bounded, but archives grow — the reminder is the cheapest monitoring there is. (The NIGHT WATCHMAN stack can watch this for you.)",
    ],
    caveats: [
      "The password rule bears repeating: no password, no restore, no exceptions, no support desk. Vault it in two places.",
      "Backing up to a folder on the SAME disk as the originals protects against accidents and bad deletes only. The off-site copy is what protects against losing the machine — 3-2-1 is not 3-2-1 without it.",
      "Restic deduplicates and encrypts beautifully, but it is not a sync tool and not a trash can: a file deleted from /data ages out of history on the retention schedule above (gone for good after the monthly snapshots expire).",
      "The daily loop is simple on purpose. If the server is off at backup time, that day is simply skipped — check the snapshot list after any downtime.",
    ],
  },
  {
    slug: "link-in-bio",
    name: "Link-in-Bio Page",
    codename: "NAME IN LIGHTS",
    tagline: "Your link page, on your domain, with no platform taking a cut or changing the rules.",
    description:
      "LinkStack is the self-hosted answer to the link-in-bio services: one tidy page with your photo, your links, and your buttons — running on your server, under your domain, with your analytics (pair it with QUIET COUNTER) instead of a platform's. No monthly fee, no 'your page violated a policy you have never seen,' no algorithm deciding whether your own audience may see your own links. It supports multiple users, so one install can host a page for every project or collaborator you run.",
    category: "Creators",
    license: "AGPL-3.0 (LinkStack) — free to run and modify; if you offer it to others as a service, the AGPL asks you to share your changes",
    resources: {
      ram: "512 MB (it is PHP under the hood; it is not asking for much)",
      disk: "5 GB, mostly avatars and themes",
      monthly: "$6/mo VPS class — or free, riding on a server you already run",
    },
    compose:
`# NAME IN LIGHTS — LinkStack link-in-bio page
services:
  linkstack:
    image: linkstackorg/linkstack:latest
    restart: unless-stopped
    environment:
      HTTP_SERVER_NAME: "links.example.com"
      HTTPS_SERVER_NAME: "links.example.com"
      SERVER_ADMIN: "you@example.com"
      PHP_MEMORY_LIMIT: "512M"
      UPLOAD_MAX_FILESIZE: "16M"
    volumes:
      - linkstack-data:/htdocs
    ports:
      - "8082:80"
      - "8443:443"

volumes:
  linkstack-data:
`,
    coolify:
      "In Coolify: deploy the Compose file, attach your domain (ideally the short one you actually put in bios) to the linkstack service, and let Coolify handle HTTPS. The /htdocs volume is pre-declared in the file — keep it persistent in Coolify so themes, avatars, and links survive updates.",
    steps: [
      "Start the stack: docker compose up -d. Give it a minute — the first boot unpacks the application into the volume.",
      "Put it behind HTTPS on the domain you will actually print in bios. Short beats clever: the whole point is a link people can type.",
      "Open the site and run the built-in installer to create your admin account. Use a generated password; this page is public-facing and will be probed.",
      "Claim your handle and build the page: photo, a one-line bio, and links in the order you want them tapped — most important first, because most visitors tap exactly one.",
      "Turn OFF open registration in the admin settings unless you are deliberately hosting pages for other people. A public registration form on a link page is a spam farm with your domain on it.",
      "Back up the linkstack-data volume (SAFETY DEPOSIT does this) — your page is small, but rebuilding a tuned link list from memory is nobody's idea of fun.",
    ],
    caveats: [
      "LinkStack is AGPL-3.0 licensed. Running it for yourself is unrestricted; if you modify it and offer it to others over the network, the license asks you to publish your modifications. Know the deal before you build a service on it.",
      "A link page is only as alive as its links: dead links and last year's project at the top quietly cost you clicks. Review it when you review your profiles.",
      "Your domain is the asset here. If the domain lapses, every bio on every platform points at a parked page (or worse). Set the registration to auto-renew.",
    ],
  },
  {
    slug: "umami-analytics",
    name: "Umami Analytics",
    codename: "QUIET COUNTER",
    tagline: "Know your traffic. Track nobody.",
    description:
      "Umami is web analytics that respects the people being counted: page views, referrers, countries, devices — the numbers you actually act on — with no cookies, no cross-site tracking, no fingerprinting, and no data leaving your server. That means no cookie banner for analytics in most setups and a privacy policy you can write in one honest sentence. It is the natural partner for NAME IN LIGHTS and any site you run: add one small script tag per site and watch everything from one dashboard you own.",
    category: "Indie & Dev",
    license: "MIT (Umami); PostgreSQL License (database)",
    resources: {
      ram: "512 MB–1 GB including Postgres",
      disk: "5 GB to start; busy sites grow the database slowly and steadily",
      monthly: "$6/mo VPS class — or free, riding on a server you already run",
    },
    compose:
`# QUIET COUNTER — Umami analytics + Postgres
services:
  umami:
    image: ghcr.io/umami-software/umami:postgresql-latest
    restart: unless-stopped
    environment:
      DATABASE_URL: "postgresql://umami:change-me@db:5432/umami"
      DATABASE_TYPE: postgresql
      APP_SECRET: change-me-a-long-random-string
    ports:
      - "3000:3000"
    depends_on:
      db:
        condition: service_healthy

  db:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: umami
      POSTGRES_USER: umami
      POSTGRES_PASSWORD: change-me
    volumes:
      - umami-db:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U umami -d umami"]
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  umami-db:
`,
    coolify:
      "In Coolify: deploy the Compose file and attach a subdomain (for example stats.example.com) to the umami service only — the database stays private on the internal network, which is exactly where a database belongs. Set DATABASE_URL, DATABASE_TYPE, and APP_SECRET as environment values in the UI.",
    steps: [
      "Replace the placeholders: the Postgres password inside DATABASE_URL and POSTGRES_PASSWORD must match, and APP_SECRET should be a long random string. Then docker compose up -d.",
      "Open the dashboard on port 3000 (behind HTTPS, via your proxy or Coolify) and sign in with the first-run login admin / umami — then change that password immediately, before anything else. It is printed in every Umami guide on the internet, including, now, this one.",
      "Add your first website in Settings → Websites, and copy the tracking script it gives you into your site's <head>. One script per site; one dashboard for all of them.",
      "Load your site in a private window and watch the dashboard's realtime view count you. If it does not, an ad-blocker or a script-order issue is the usual suspect — test in a clean browser profile before debugging the server.",
      "Share read-only dashboard links (Umami generates them per website) with collaborators instead of sharing your login.",
    ],
    caveats: [
      "Umami counts visits, not people, and deliberately cannot follow a visitor across sites or devices. If your business genuinely needs funnels tied to identities, this is the wrong tool — that limitation is the product.",
      "Ad-blockers block analytics scripts, including self-hosted ones, for a meaningful slice of technical audiences. Treat the numbers as a consistent sample, not a census.",
      "The database is the archive: if it is not in your backups, your history is one disk failure from gone. It is small — include it (SAFETY DEPOSIT again).",
    ],
  },
  {
    slug: "uptime-kuma",
    name: "Uptime Kuma Monitoring",
    codename: "NIGHT WATCHMAN",
    tagline: "A watchman for your sites and stacks that pages you before your users do.",
    description:
      "Uptime Kuma watches your websites, APIs, and services on a schedule you set — every minute, say — and keeps a clean history of up, down, and slow, with pretty public status pages when you want them. When something falls over it tells you immediately, through whichever channel you actually read: email, Discord, Telegram, Slack, and dozens more. It is the difference between learning your site is down from a graph you control and learning it from a customer. Every other stack on this page deserves a monitor here.",
    category: "Homelab",
    license: "MIT (Uptime Kuma)",
    resources: {
      ram: "256–512 MB",
      disk: "2–5 GB; history grows with monitor count and retention",
      monthly: "$6/mo VPS class — ideally a DIFFERENT small server than the one it watches",
    },
    compose:
`# NIGHT WATCHMAN — Uptime Kuma
services:
  uptime-kuma:
    image: louislam/uptime-kuma:1
    restart: unless-stopped
    volumes:
      - kuma-data:/app/data
    ports:
      - "3001:3001"

volumes:
  kuma-data:
`,
    coolify:
      "In Coolify: deploy the Compose file, attach a subdomain (for example status.example.com) to the service, and keep the /app/data volume persistent — your monitor history and notification settings live there. One strong suggestion stands: run this one on a different server than the stacks it watches, even if that server is the cheapest VPS on the menu.",
    steps: [
      "Start it: docker compose up -d, then open port 3001 (behind HTTPS) and create the admin account the first-run screen asks for. Generated password, password manager, no exceptions.",
      "Add your first monitor: type HTTP(s), the URL of your most important site, interval 60 seconds. Watch it go green. That feeling is the product.",
      "Connect a notification channel you will actually see at 3 a.m. — the built-in list covers email, Discord, Telegram, Slack, and many more — and use the Test button. An alert you never received is worse than none, because you believed you had one.",
      "Add monitors for every other stack you run: the chat server, the link page, the analytics dashboard. Add a keyword monitor for your store or landing page that checks for a word that must be on the page — it catches 'up but broken' failures a status code cannot.",
      "Optional but lovely: publish a public status page (Settings → Status Pages) on a subdomain, so when something does break, your users can see you already know.",
      "Set history retention (Settings) to something sane like 180 days unless you enjoy watching a database grow for no reason.",
    ],
    caveats: [
      "A monitor that lives on the same server as the things it watches dies in the same fire. The watchman needs his own post — a $6 VPS elsewhere, or at minimum a different host than your main stack.",
      "Uptime Kuma checks from where IT sits. If its network has a bad day, everything looks down. A second cheap external check (or a heartbeat monitor for the watchman itself) keeps false alarms honest.",
      "Ping and port monitors prove a machine answered, not that the app works. Prefer HTTP keyword monitors for anything a user touches.",
    ],
  },
  {
    slug: "navidrome",
    name: "Navidrome — Your Own Music Server",
    codename: "THE JUKEBOX",
    tagline: "Your music library, on your server, streamed to everything you own.",
    description:
      "Navidrome is the open-source answer to the streaming services: it takes the music files you already own — the ripped CDs, the Bandcamp downloads, the public-domain archives — and streams them to your phone, your browser, and your car, with playlists, favorites, and cover art, from a server you control. No catalog that shrinks when a licensing deal lapses, no algorithm, no monthly fee to a platform: your files, your server, your rules. It speaks the Subsonic API, which means a whole ecosystem of apps can connect to it — including YOUR SHELF, the player in our Music workshop, which turns this stack into a web player the moment it's running. Navidrome is famously light: it sips memory and happily runs on a Raspberry Pi or the cheapest VPS on the menu.",
    category: "Music",
    license: "GPL-3.0 (Navidrome) — free to run and modify; the GPL asks that distributed modifications stay open",
    resources: {
      ram: "256–512 MB; it sips. Brief spikes while transcoding for a phone on a weak connection",
      disk: "Your library is the disk — the database and cache stay small (a few hundred MB for most libraries)",
      monthly: "$6/mo VPS class — or $0 on a home server, NAS, or Raspberry Pi you already own",
    },
    compose:
`# THE JUKEBOX — Navidrome personal music server
# Point the ./music folder at your library (read-only on purpose),
# then follow the deploy guide to create the first account.
services:
  navidrome:
    image: deluan/navidrome:latest
    restart: unless-stopped
    environment:
      # How often Navidrome re-scans the library for new files.
      ND_SCANSCHEDULE: "1h"
      ND_LOGLEVEL: "info"
      # Sessions last a day; raise it if your apps keep asking you to sign in.
      ND_SESSIONTIMEOUT: "24h"
    ports:
      - "4533:4533"
    volumes:
      - navidrome-data:/data
      # Your music. Read-only: Navidrome never writes to your library.
      - ./music:/music:ro

volumes:
  navidrome-data:
`,
    coolify:
      "In Coolify: deploy the Compose file, attach a subdomain (for example music.example.com) to the navidrome service, and keep both volumes persistent — navidrome-data holds your users, playlists, and play history, and the music folder should be a host bind mount of wherever your library actually lives. If you plan to use the YOUR SHELF web player, add the CORS headers as Traefik custom labels on the service (step 6 of the guide) — Coolify's proxy is exactly where that setting belongs.",
    steps: [
      "Put your music in the ./music folder next to the Compose file (or edit the bind mount to point at the library you already have — a NAS share, an external drive, wherever it lives). Files stay exactly where they are; Navidrome reads, never moves.",
      "Start it: docker compose up -d. Give it a few seconds, then open http://your-server:4533 — in production, put HTTPS and your domain in front first (Caddy, Traefik, or Coolify) so passwords and streams travel encrypted.",
      "Create the first account on the welcome screen. The FIRST user to register becomes the administrator — do this immediately, with a generated password, before you share the address with anyone.",
      "Watch the first scan: Navidrome reads your tags and builds the library (the log shows progress: docker compose logs -f navidrome). Messy tags make a messy library — Navidrome shows your files the way their metadata describes them, which is occasionally a mirror nobody asked for.",
      "Connect a player: any Subsonic-compatible app (there are good free ones for every phone) takes the server address, your username, and your password. Or skip the app entirely — see the next step.",
      "Use it from the web, custody-free: open YOUR SHELF in the lousuper.dev Music workshop, choose “Your server”, and enter this server's address and your login. If the player says it can't reach the server, that's CORS: your reverse proxy must tell browsers that other sites may call the API. In Caddy it's three lines on the Navidrome site block — header Access-Control-Allow-Origin *, Access-Control-Allow-Headers *, Access-Control-Allow-Methods * — and in Coolify/Traefik it's the same headers as middleware labels. Add them, reload the proxy, reconnect.",
      "Back up the navidrome-data volume (SAFETY DEPOSIT does this) — your music files are replaceable in a way your playlists, favorites, and play counts are not. The NIGHT WATCHMAN stack can watch port 4533 while it's at it.",
    ],
    caveats: [
      "You bring the music. Navidrome streams what you own — rips of your CDs, Bandcamp and store downloads, public-domain recordings. It is not a source of music and this recipe will not help it become one; a streaming service's catalog is a licensing arrangement, not a feature.",
      "Your tags are your library. Navidrome organizes by the metadata inside your files, so a folder of untagged rips shows up as a folder of mysteries. A pass with a tag editor (MusicBrainz Picard is the free standard) pays for itself immediately.",
      "The GPL, in one breath: Navidrome is GPL-3.0. Running it — for yourself, your family, your whole street — is unrestricted. The license only speaks up if you distribute modified versions, and then it asks you to share your changes the same way.",
      "Transcoding is a kindness, not a default: Navidrome can shrink FLAC to MP3 on the fly for a phone on hotel Wi-Fi, which costs a little CPU per stream. A Pi handles a couple of listeners fine; a household of streamers wants the $6 VPS.",
      "The CORS setting in step 6 is a door you open deliberately: it lets web players in OTHER browsers tabs (like ours) call your server with the visitor's own login. It does not weaken your password — every call still needs valid credentials — but only add it if you actually use a web player.",
    ],
  },
];

export function getStack(slug: string): StackDef | undefined {
  return STACKS.find((s) => s.slug === slug);
}

/** Featured stacks first, then the rest in catalog order. */
export function stacksByProminence(): StackDef[] {
  return [...STACKS.filter((s) => s.featured), ...STACKS.filter((s) => !s.featured)];
}

/** Category names in first-appearance order. */
export function stackCategories(): string[] {
  const seen: string[] = [];
  for (const s of STACKS) {
    if (!seen.includes(s.category)) seen.push(s.category);
  }
  return seen;
}

export function stacksByCategory(category: string): StackDef[] {
  return STACKS.filter((s) => s.category === category);
}
