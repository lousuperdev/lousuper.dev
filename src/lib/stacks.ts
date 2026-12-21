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
    image: louislam/uptime-kuma:2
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
  {
    slug: "mastodon",
    name: "Mastodon — Your Own Fediverse Server",
    codename: "THE TOWN SQUARE",
    tagline: "The fediverse's flagship, on your server: a social network where you own the square.",
    description:
      "Mastodon is the best-known open social network server — the flagship of the fediverse, and one of four engines in this Social collection. The fediverse, in plain English: instead of one company running one giant website, thousands of independent servers (called instances) all speak the same open language, ActivityPub. Your people sign up on YOUR instance, and from there they can follow, reply to, and be followed by people on thousands of other instances — the way email works, except for social posts. You set the rules, you hold the data, and no algorithm or landlord sits in the middle. This is also the full-fat option: a web service, a streaming service, a background worker, a database, and a cache, all moving at once. It rewards a real server and a real admin — which the numbers below say out loud.",
    category: "Social",
    license: "AGPL-3.0 (Mastodon) — free to run and modify; if you offer a modified version to others over the network, the AGPL asks you to share your changes. PostgreSQL License (database)",
    resources: {
      ram: "4 GB RAM and 2 vCPUs is the honest floor for a small instance; 8 GB once you add search or federate widely",
      disk: "25 GB to start; remote media is the growth curve — cache settings and object storage decide the ceiling",
      monthly: "$20–40/mo VPS class for a small instance; the $6 tier need not apply — this is the heavy one of the four",
    },
    compose:
`# THE TOWN SQUARE — Mastodon (web + streaming + sidekiq + Postgres + Redis)
# Save as docker-compose.yml, replace every change-me value, and generate
# the real secrets with the commands in step 2 of the guide BEFORE the
# first full start. The three app services must share identical secrets.
services:
  db:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: mastodon
      POSTGRES_USER: mastodon
      POSTGRES_PASSWORD: change-me-use-a-long-random-password
    volumes:
      - postgres-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U mastodon -d mastodon"]
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    volumes:
      - redis-data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  web:
    image: tootsuite/mastodon:latest
    restart: unless-stopped
    depends_on:
      db:
        condition: service_healthy
      redis:
        condition: service_healthy
    environment:
      LOCAL_DOMAIN: social.example.com
      WEB_DOMAIN: social.example.com
      RAILS_ENV: production
      DB_HOST: db
      DB_USER: mastodon
      DB_PASS: change-me-use-a-long-random-password
      DB_NAME: mastodon
      REDIS_HOST: redis
      SECRET_KEY_BASE: change-me-generate-in-step-2
      OTP_SECRET: change-me-generate-in-step-2
      VAPID_PRIVATE_KEY: change-me-generate-in-step-2
      VAPID_PUBLIC_KEY: change-me-generate-in-step-2
      ACTIVE_RECORD_ENCRYPTION_DETERMINISTIC_KEY: change-me-generate-in-step-2
      ACTIVE_RECORD_ENCRYPTION_KEY_DERIVATION_SALT: change-me-generate-in-step-2
      ACTIVE_RECORD_ENCRYPTION_PRIMARY_KEY: change-me-generate-in-step-2
    command: bash -c "rm -f /mastodon/tmp/pids/server.pid; bundle exec rails s -p 3000"
    ports:
      - "3000:3000"
    volumes:
      - mastodon-public:/mastodon/public/system

  streaming:
    image: tootsuite/mastodon:latest
    restart: unless-stopped
    depends_on:
      db:
        condition: service_healthy
      redis:
        condition: service_healthy
    environment:
      LOCAL_DOMAIN: social.example.com
      RAILS_ENV: production
      DB_HOST: db
      DB_USER: mastodon
      DB_PASS: change-me-use-a-long-random-password
      DB_NAME: mastodon
      REDIS_HOST: redis
      SECRET_KEY_BASE: change-me-generate-in-step-2
      OTP_SECRET: change-me-generate-in-step-2
      VAPID_PRIVATE_KEY: change-me-generate-in-step-2
      VAPID_PUBLIC_KEY: change-me-generate-in-step-2
      ACTIVE_RECORD_ENCRYPTION_DETERMINISTIC_KEY: change-me-generate-in-step-2
      ACTIVE_RECORD_ENCRYPTION_KEY_DERIVATION_SALT: change-me-generate-in-step-2
      ACTIVE_RECORD_ENCRYPTION_PRIMARY_KEY: change-me-generate-in-step-2
    command: node ./streaming/index.js
    ports:
      - "4000:4000"
    volumes:
      - mastodon-public:/mastodon/public/system

  sidekiq:
    image: tootsuite/mastodon:latest
    restart: unless-stopped
    depends_on:
      db:
        condition: service_healthy
      redis:
        condition: service_healthy
    environment:
      LOCAL_DOMAIN: social.example.com
      RAILS_ENV: production
      DB_HOST: db
      DB_USER: mastodon
      DB_PASS: change-me-use-a-long-random-password
      DB_NAME: mastodon
      REDIS_HOST: redis
      SECRET_KEY_BASE: change-me-generate-in-step-2
      OTP_SECRET: change-me-generate-in-step-2
      VAPID_PRIVATE_KEY: change-me-generate-in-step-2
      VAPID_PUBLIC_KEY: change-me-generate-in-step-2
      ACTIVE_RECORD_ENCRYPTION_DETERMINISTIC_KEY: change-me-generate-in-step-2
      ACTIVE_RECORD_ENCRYPTION_KEY_DERIVATION_SALT: change-me-generate-in-step-2
      ACTIVE_RECORD_ENCRYPTION_PRIMARY_KEY: change-me-generate-in-step-2
    command: bundle exec sidekiq
    volumes:
      - mastodon-public:/mastodon/public/system

  # OPTIONAL full-text search. Uncomment to add Elasticsearch, give the
  # box roughly 1 GB more RAM, and set ES_ENABLED=true on the app services.
  # es:
  #   image: docker.elastic.co/elasticsearch/elasticsearch-oss:7.10.2
  #   restart: unless-stopped
  #   environment:
  #     ES_JAVA_OPTS: "-Xms512m -Xmx512m"
  #     cluster.name: mastodon-cluster
  #     discovery.type: single-node
  #   volumes:
  #     - es-data:/usr/share/elasticsearch/data

volumes:
  postgres-data:
  redis-data:
  mastodon-public:
  # es-data:
`,
    coolify:
      "In Coolify: deploy the Compose file as-is and attach your domain to the web service. The streaming service needs to answer on the same domain under /api/v1/streaming — add it as a second domain/path target on the streaming service in Coolify (Traefik labels), or give it a streaming subdomain and set STREAMING_API_BASE_URL to match. Put every secret in the Coolify environment UI rather than the file, and run the one-off rake and tootctl commands from the guide through Coolify's container terminal — they work exactly the same there.",
    steps: [
      "Pick the domain like it matters, because here it truly does: LOCAL_DOMAIN is minted into every account ID (@you@social.example.com) and cannot be changed later without starting over. Point DNS at the server and put HTTPS in front (Caddy, Traefik, or Coolify) — federation traffic is signed and expects it.",
      "Generate the real secrets before the first full start. Bring up just the database and cache (docker compose up -d db redis), then: docker compose run --rm web bundle exec rake secret — run it TWICE, once for SECRET_KEY_BASE and once for OTP_SECRET. Then docker compose run --rm web bundle exec rake mastodon:webpush:generate_vapid_key for the two VAPID keys, and docker compose run --rm web bundle exec rake db:encryption:init for the three ACTIVE_RECORD_ENCRYPTION keys. Paste every value into all three app services, identically — mismatched secrets are the number-one first-boot failure.",
      "Build the database: docker compose run --rm web bundle exec rails db:migrate. Then start the whole square: docker compose up -d, and watch docker compose logs -f web until it is listening on 3000.",
      "Create your account and crown it: docker compose run --rm web bin/tootctl accounts create yourname --email you@example.com --confirmed --role Owner — it prints a password; vault it. This Owner account is the top of the org chart, because you ARE the org chart.",
      "Decide who gets in BEFORE you share the address: in the admin panel (Preferences → Administration → Server settings), set registrations to Approval Required or Closed. Open registration with nobody watching is how instances become spam relays — and how they get defederated by everyone else.",
      "Federate gently at first: your instance starts talking to the wider fediverse the moment your users follow people elsewhere. Skip the big public relays until you understand your media bill — a relay firehoses other people's images onto YOUR disk.",
      "Set up mail if you want self-service signups and password resets: Mastodon needs an SMTP server for both (the SMTP_* environment settings). Without it, approval mode plus admin-created accounts is the sane configuration, and plenty of small instances run exactly that way.",
      "Back it up like a town, not a toy: dump the database (docker compose exec db pg_dump -U mastodon mastodon) and copy the mastodon-public volume — that is every avatar and image. The SAFETY DEPOSIT stack automates both; the NIGHT WATCHMAN stack can watch the front door.",
    ],
    caveats: [
      "You are the moderator. Reports from your users — and from other instances — land on you. There is no central trust-and-safety team and no appeal above you. Said kindly and clearly: an instance with no moderator is a liability, for its users and for its reputation. If nobody will do this job, pick THE CORNER BOOTH instead and keep the population at one.",
      "Defederation is normal and it cuts both ways: you can silence or fully suspend entire instances (the standard cure for a spam farm), and the rest of the network can do the same to you. Being blocked by big instances is the fediverse's way of saying your corner needs sweeping.",
      "Remote media is the silent disk-eater: every image and video your users view from other instances gets cached on YOUR server. Set a media cache retention (tootctl media remove) or move media to S3-compatible object storage before the disk teaches you this lesson personally.",
      "Upgrades are events, not errands: releases ship with database migrations. Back up, read the release notes, pull, run migrations, restart — in that order, every time. The :latest tag means you choose the moment by pulling deliberately; never put this stack on an auto-updater.",
      "The AGPL, in one breath: Mastodon is AGPL-3.0. Running it is unrestricted; modify it and serve the public, and the license asks you to publish your modified source. That is the whole deal, and it is why this software can be handed to you at all.",
    ],
  },
  {
    slug: "gotosocial",
    name: "GoToSocial — A Fediverse Server for One",
    codename: "THE CORNER BOOTH",
    tagline: "A whole fediverse server that fits in a corner booth: one small program, one person, zero fuss.",
    description:
      "GoToSocial is the featherweight of this Social collection: a single small program (written in Go) that speaks ActivityPub — the fediverse's shared language — and the Mastodon app API, so the phone apps you already know just work. The idea is a personal instance: your handle lives at your own domain (@you@yoursite.example), you follow anyone across thousands of other instances, they follow you back, and there is no company, no algorithm, and no other users to argue with. By design it ships with no web interface of its own — your app IS the interface — and it sips resources so politely it runs on a Raspberry Pi. If Mastodon is the town square, this is the corner booth with your name on it.",
    category: "Social",
    license: "AGPL-3.0 (GoToSocial) — free to run and modify; if you offer a modified version to others over the network, the AGPL asks you to share your changes",
    resources: {
      ram: "256–512 MB — the lightest stack on this page by a mile; a Raspberry Pi does not break a sweat",
      disk: "5 GB to start; the built-in media cache pruner keeps remote media on a leash",
      monthly: "$6/mo VPS class — or $0 on a home server, NAS, or Pi you already own",
    },
    compose:
`# THE CORNER BOOTH — GoToSocial, a one-person fediverse server
# One service, one data folder, SQLite inside. Replace the example.com
# values, start it, then create your account with the commands in step 3.
services:
  gotosocial:
    image: superseriousbusiness/gotosocial:latest
    restart: unless-stopped
    environment:
      GTS_HOST: social.example.com
      GTS_ACCOUNT_DOMAIN: social.example.com
      GTS_DB_TYPE: sqlite
      GTS_DB_ADDRESS: /gotosocial/storage/sqlite.db
      # A booth, not a bus station: registration closed, approvals on.
      GTS_ACCOUNTS_REGISTRATION_OPEN: "false"
      GTS_ACCOUNTS_APPROVAL_REQUIRED: "true"
      # Sitting behind a reverse proxy on the same host? GoToSocial needs
      # to know which proxies to trust for visitor IPs — the Docker bridge
      # range below is the usual answer; tighten it to your proxy's range.
      GTS_TRUSTED_PROXIES: "172.16.0.0/12"
    ports:
      - "8080:8080"
    volumes:
      # Everything — database, media, cache — lives in this one folder.
      # Back up the folder and you have backed up the instance.
      - ./data:/gotosocial/storage
`,
    coolify:
      "In Coolify: deploy the Compose file, attach your domain (social.example.com) to the single gotosocial service, and keep the ./data folder on a persistent volume — it is the entire instance in one place. Set the GTS_* values in the Coolify environment UI. The account-creation commands in step 3 run through Coolify's container terminal exactly as written.",
    steps: [
      "Choose your names: GTS_HOST is where the server lives, GTS_ACCOUNT_DOMAIN is what appears in handles (@you@...). Keeping them the same is the simple, sane default. Pick carefully either way — once you federate, your domain is your identity, and changing it means starting over socially, not just technically.",
      "Save the Compose file with your real domain in both places, start it (docker compose up -d), and put HTTPS in front (Caddy, Traefik, or Coolify). Federation expects an encrypted front door.",
      "Create your account from the command line — there is no sign-up page to do it on: docker compose exec gotosocial /gotosocial/gotosocial admin account create --username yourname --email you@example.com --password 'a-long-generated-password', then make yourself the admin: docker compose exec gotosocial /gotosocial/gotosocial admin account promote --username yourname.",
      "Pick your window seat: GoToSocial deliberately ships no web interface, so sign in with any Mastodon-compatible app on your phone or desktop (there are good free ones for every platform), or a third-party web client pointed at your domain. Post something small. The moment you follow someone on another instance — or they follow you — you are federated.",
      "Keep the door as this recipe sets it: registration closed. This is a booth for one (or a few invited friends, added with the same account-create command, approvals still on). An open door on any fediverse server is an invitation to every spam bot on the network.",
      "Back up the folder, win the game: stop the container for a clean copy (docker compose stop), copy ./data somewhere safe, restart. Database, media, and settings all live there — the SAFETY DEPOSIT stack can do it on a schedule.",
    ],
    caveats: [
      "Beta, said plainly: GoToSocial flies a beta flag (it left alpha in late 2024). It is solid for personal instances — that is exactly its design brief — but read the release notes before upgrading and keep the folder backups current. Your blast radius is one person: you.",
      "No built-in web UI is a feature with a cost: if you want to browse from a laptop browser, you will point a third-party web client at your instance. The apps are excellent; just know the server itself is engine, not showroom.",
      "Small is not exempt: even a one-person instance federates, which means your server stores media from accounts you follow, and your posts travel to servers you have never heard of. You are still the moderator of your corner — for an audience of one that mostly means mute and block buttons, and they work fine.",
      "Defederation still applies: you can block whole instances from your settings panel in your app, and large instances can block you — which, for a quiet personal instance with closed registration, is rare. Open the registration and that changes overnight; another reason the door stays shut.",
      "SQLite is the right database at this size — it is not a compromise, it is the design. If a booth ever becomes a diner, GoToSocial also speaks Postgres, and that is a later, happier problem.",
    ],
  },
  {
    slug: "akkoma",
    name: "Akkoma — A Lightweight Community Server",
    codename: "THE BLOCK PARTY",
    tagline: "Not a booth, not a city — a friendly fediverse server sized for a whole neighborhood.",
    description:
      "Akkoma is the middle path of this Social collection: a community-run fork of Pleroma that speaks ActivityPub and the Mastodon app API, built to host a real multi-user community on modest hardware. Where Mastodon wants a small data center's worth of services, Akkoma (written in Elixir, a runtime famous for doing a lot with a little) runs a whole neighborhood — custom emoji, emoji reactions, quote posts, and a 'bubble' timeline of friendly nearby instances — in about a gigabyte of RAM. Its signature tool is the MRF, a built-in set of filter policies that lets an admin shape what federation traffic is allowed through the gate. For a club, a fandom, a scene, or a street that wants its own social home without the flagship's appetite, this is the one.",
    category: "Social",
    license: "AGPL-3.0 (Akkoma) — free to run and modify; if you offer a modified version to others over the network, the AGPL asks you to share your changes. PostgreSQL License (database)",
    resources: {
      ram: "1–2 GB runs a small community comfortably; the Elixir/BEAM runtime is famously frugal",
      disk: "10 GB to start; member uploads are the growth, and remote media can be pruned on a schedule",
      monthly: "$6–12/mo VPS class for a small community — flagship features, corner-store bill",
    },
    compose:
`# THE BLOCK PARTY — Akkoma community fediverse server
# Akkoma's Docker path BUILDS the image from source — there is no official
# prebuilt image. Clone the repo first:
#   git clone https://akkoma.dev/AkkomaGang/akkoma.git -b stable
#   cd akkoma && ./docker-resources/build.sh
#   cp docker-resources/env.example .env   (set your domain in .env)
# This compose file lives in the repo root next to the Dockerfile.
services:
  db:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: akkoma
      POSTGRES_USER: akkoma
      POSTGRES_PASSWORD: change-me-use-a-long-random-password
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U akkoma -d akkoma"]
      interval: 10s
      timeout: 5s
      retries: 5

  akkoma:
    image: akkoma
    build: .
    restart: unless-stopped
    env_file:
      - .env
    depends_on:
      db:
        condition: service_healthy
    ports:
      - "4000:4000"
    volumes:
      - ./config:/opt/akkoma/config
      - ./uploads:/opt/akkoma/uploads
      - ./static:/opt/akkoma/instance/static

volumes:
  pgdata:
`,
    coolify:
      "The honest note first: this is the one stack where Coolify is a partial fit. Coolify can build the Akkoma repo's Dockerfile (add the repo as a Dockerfile-based resource) and run this Compose for the pair, but the instance-generation step (step 2 of the guide) is a one-off interactive command that you run in the container terminal either way. Everything after that first evening behaves like any other stack — Coolify babysits it fine.",
    steps: [
      "Clone and build: git clone https://akkoma.dev/AkkomaGang/akkoma.git -b stable, step inside, run ./docker-resources/build.sh (this compiles your server image — it takes a while the first time; that is normal, not stuck), then cp docker-resources/env.example .env and set your domain in .env. The domain is your community's permanent address — accounts are minted from it.",
      "Generate the instance: docker compose run --rm akkoma bin/pleroma_ctl instance gen --output config/prod.secret.exs --output-psql config/setup_db.sql. Answer its questions plainly: database hostname db, database name and user akkoma, the SAME password you set in the Compose file, listen IP 0.0.0.0, port 4000. This writes your instance's identity papers into ./config — guard that folder.",
      "Create the database: start just the database (docker compose up -d db), then apply the generated script: docker compose run --rm akkoma psql -h db -U akkoma -f config/setup_db.sql. It creates the extensions and tables Akkoma needs.",
      "Start the party: docker compose up -d, put HTTPS in front of port 4000 (Caddy, Traefik, or Coolify), and open your domain. A bare API page is expected at this point — the face comes next.",
      "Install a face: Akkoma ships without a web frontend on purpose. Install the classic one with docker compose exec akkoma bin/pleroma_ctl frontend install pleroma-fe --ref stable (Soapbox is the other popular choice — same command, soapbox instead). Phone apps that speak the Mastodon API work with no frontend at all.",
      "Create the admin: docker compose exec akkoma bin/pleroma_ctl user new yourname you@example.com --admin. Sign in, and before inviting anyone, set the house rules: registration mode (closed or approval-required) and your first MRF policies in the admin panel.",
      "Back up the trio: a pg_dump of the database, the ./uploads folder (your members' media), and ./config (those identity papers again). The SAFETY DEPOSIT stack handles all three; a restore without config is a new instance wearing your domain, not your instance back.",
    ],
    caveats: [
      "Building from source is the deal: no official prebuilt image exists, so updates mean git pull, ./docker-resources/build.sh again, and docker compose up -d. It is ten honest minutes on a schedule, not a click — the price of this one's lightness, stated up front.",
      "You are the moderator, community edition: real members means real reports, real spam attempts, and real judgment calls. Akkoma hands you the MRF filters and an admin panel, but the judgment is yours and it is a recurring job, not a setup step. An instance with no moderator is a liability with a login page — if the job is nobody's, keep registration closed until it is somebody's.",
      "Defederation is fence-building, and fences are normal here: you can reject or quarantine whole instances with MRF policies and domain blocks, and other instances will do the same to yours if your corner gets rowdy or unmoderated. A tidy block party keeps its invitations; a feral one loses them.",
      "The bare-page moment: if your new domain shows a plain API response, nothing is broken — you have not installed a frontend yet (step 5). Every Akkoma admin has had this exact ten seconds of panic; yours are now pre-explained.",
      "The AGPL, in one breath: Akkoma is AGPL-3.0. Running it is unrestricted; modify it and serve the public, and you owe the public your modified source. Fair trade for a whole social network in a gigabyte of RAM.",
    ],
  },
  {
    slug: "misskey",
    name: "Misskey — The Playful Fediverse",
    codename: "THE CARNIVAL",
    tagline: "The fediverse with the lights on: reactions, widgets, a built-in drive — the feature-rich one.",
    description:
      "Misskey is the carnival of this Social collection: a feature-rich fediverse server from Japan that treats social software as a place to play. Beyond posts and follows it brings emoji reactions far past the like button, customizable dashboards with widgets, 'antennas' that catch posts by keyword across the network, and a built-in file Drive for every member — all of it federating over ActivityPub with Mastodon, Akkoma, GoToSocial, and the rest of the neighborhood. It is also honest about its appetite: a Node.js application plus Postgres plus Redis, idling higher than the other three here and proud of what the calories buy. If your community wants the full show — color, motion, toys — this is the ticket.",
    category: "Social",
    license: "AGPL-3.0 (Misskey) — free to run and modify; if you offer a modified version to others over the network, the AGPL asks you to share your changes. PostgreSQL License (database)",
    resources: {
      ram: "2–4 GB for the trio of services; budget roughly 1 GB more if you add Meilisearch for full-text search",
      disk: "20 GB to start; the remote-media cache and members' Drive files are the growth — pruning settings are your friends",
      monthly: "$12–24/mo VPS class for a small instance; mid-way between the booth and the town square",
    },
    compose:
`# THE CARNIVAL — Misskey + Postgres + Redis
# Misskey reads its real config from .config/default.yml (step 2 of the
# guide) — the compose mounts that folder into the container. Replace the
# change-me password, write the config, then start the show.
services:
  web:
    image: misskey/misskey:latest
    restart: unless-stopped
    depends_on:
      db:
        condition: service_healthy
      redis:
        condition: service_healthy
    ports:
      - "3000:3000"
    volumes:
      - ./files:/misskey/files
      - ./.config:/misskey/.config

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    volumes:
      - redis-data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  db:
    image: postgres:15-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: misskey
      POSTGRES_USER: misskey
      POSTGRES_PASSWORD: change-me-use-a-long-random-password
    volumes:
      - db-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U misskey -d misskey"]
      interval: 10s
      timeout: 5s
      retries: 5

  # OPTIONAL full-text search. Uncomment to add Meilisearch, set
  # MEILI_MASTER_KEY, and add the matching meilisearch block to
  # .config/default.yml (host: http://meilisearch:7700, apiKey: same key).
  # meilisearch:
  #   image: getmeili/meilisearch:v1
  #   restart: unless-stopped
  #   environment:
  #     MEILI_MASTER_KEY: change-me-a-long-random-string
  #     MEILI_NO_ANALYTICS: "true"
  #   volumes:
  #     - meili-data:/meili_data

volumes:
  redis-data:
  db-data:
  # meili-data:
`,
    coolify:
      "In Coolify: deploy the Compose file and attach your domain to the web service only — the database and Redis stay on the internal network where they belong. The .config folder must be a persistent file mount in Coolify (it holds default.yml, your instance's whole configuration), and ./files likewise, since that is where the Drive lives. Environment values can live in the Coolify UI, but default.yml still has to match them — the file is the source of truth here.",
    steps: [
      "Point DNS at the server and line up HTTPS (Caddy, Traefik, or Coolify). Your domain becomes your members' permanent addresses (@you@yourdomain) and federation signs traffic with it — it is chosen once, so choose it like a tattoo.",
      "Write the config: create .config/default.yml next to the Compose file with the essentials — url: https://social.example.com/ (trailing slash, exactly like that), port: 3000, db: { host: db, port: 5432, db: misskey, user: misskey, pass: the same password as the Compose file }, redis: { host: redis, port: 6379 }. The Misskey repo's .config/example.yml shows every other knob when you want them.",
      "Start the carnival: docker compose up -d and watch docker compose logs -f web — the first boot builds the database and takes a few minutes of noise before it settles. Patience here is a step, not a suggestion.",
      "Open your domain: the very first screen is a setup wizard that creates the administrator account. Do it immediately, with a generated password — the first account through that door owns the carnival, and the door is briefly open to the whole internet.",
      "Set the gates before the crowds: in the admin panel, set registration to invitation-only or approval-required, and set the Drive and remote-media cache limits while you are in there. A carnival that lets anyone in with nobody on staff stops being fun on a schedule measured in days.",
      "Optional but delightful: turn on full-text search by uncommenting the Meilisearch service in the Compose file and adding its block to default.yml. Search across the federation is the feature members ask for second (after 'why is the disk full', which the cache limits from step 5 already answered).",
      "Back up all three legs: a pg_dump of the database, the ./files folder (every member's Drive), and .config/default.yml. The SAFETY DEPOSIT stack does this on a schedule; the NIGHT WATCHMAN stack can watch the front gate.",
    ],
    caveats: [
      "Heavier appetite, honestly: Node.js plus Postgres plus Redis idles well above Akkoma or GoToSocial, and a busy timeline keeps it that way. On a $6 box Misskey will let you know — this one wants the mid-tier VPS and earns it in features.",
      "Not a Mastodon-API server: most Mastodon phone apps will not talk to Misskey. Its own web interface is the main event (and it is genuinely lovely), with Misskey-native apps as the supporting cast. Tell your members before they go app-shopping.",
      "Playful is not unmoderated: reports land on you, Drive abuse is possible the moment uploads exist, and federation blocks work exactly like everywhere else — an unmoderated public Misskey gets defederated on the same schedule as any other instance. Somebody has to run the carnival; that somebody is you.",
      "Federation translates imperfectly: your members see the full show, but some Misskey-only sparkle — the fancier reactions, for instance — arrives at Mastodon instances as a plain like or a line of text. The neighborhood still gets the message; it just gets it in a plainer envelope.",
      "The AGPL, in one breath: Misskey is AGPL-3.0. Running it is unrestricted; modify it and serve the public, and you owe the public your modified source. And because releases are frequent: back up the database before every update, then update — never the other way around.",
    ],
  },
  {
    slug: "the-office",
    name: "The Office — Your Own Web Office Suite",
    codename: "NINE TO FIVE",
    tagline: "Drive, Docs, Calendar, Contacts, Tasks — the whole office, on your server, in your browser.",
    description:
      "A complete web office assembled from the open-source world's best rooms, running on a server you own. Nextcloud is the front hall — files and sharing (the Drive role), plus its Calendar, Contacts, and Tasks apps. ONLYOFFICE Document Server is the workroom — real document, spreadsheet, and presentation editing in the browser, with several people typing in the same file at once, in the Microsoft formats your clients already send you. Chat is deliberately not in this box: it is PARTY LINE, the Matrix stack on this same page — deploy the two side by side and the office has its meeting room too. What this replaces, in the terms everyone actually thinks in: Google Workspace or Microsoft 365, except the documents live on your disk, the rent is a server you already control, and nobody's AI trains on your contracts. This is the heavy collection on the page — the numbers below are the honest floor, not the marketing floor — and because an office holds real documents, its backup step is not garnish. It is the job.",
    category: "Office",
    license: "AGPL-3.0 (Nextcloud, ONLYOFFICE Document Server, and the ONLYOFFICE connector app); PostgreSQL License (database). Documented alternative editor: Collabora Online, MPL-2.0",
    resources: {
      ram: "4 GB floor for a small team; 8 GB comfortable — the document editor alone wants ~2 GB",
      disk: "40 GB to start; your documents are the growth curve",
      monthly: "$24–48/mo VPS class for a small team — or $0 marginal, riding a server with real headroom",
    },
    compose:
`# NINE TO FIVE — Nextcloud + OnlyOffice Document Server (a full web office)
# Two subdomains: office.example.com (Nextcloud, the front hall) and
# docs.example.com (the document editor). The editor is its own web origin
# by design — that is why it gets its own name. Replace every change-me
# value BEFORE the first start, then follow the deploy guide.
services:
  db:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: nextcloud
      POSTGRES_USER: nextcloud
      POSTGRES_PASSWORD: change-me-use-a-long-random-password
    volumes:
      - db-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U nextcloud -d nextcloud"]
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    volumes:
      - redis-data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  nextcloud:
    image: nextcloud:35-apache
    restart: unless-stopped
    depends_on:
      db:
        condition: service_healthy
      redis:
        condition: service_healthy
    environment:
      POSTGRES_HOST: db
      POSTGRES_DB: nextcloud
      POSTGRES_USER: nextcloud
      # Must match POSTGRES_PASSWORD on the db service, exactly.
      POSTGRES_PASSWORD: change-me-use-a-long-random-password
      REDIS_HOST: redis
      NEXTCLOUD_ADMIN_USER: admin
      NEXTCLOUD_ADMIN_PASSWORD: change-me-a-strong-admin-password
      NEXTCLOUD_TRUSTED_DOMAINS: office.example.com
      OVERWRITEPROTOCOL: https
    volumes:
      - nextcloud-data:/var/www/html
    ports:
      - "8080:80"

  # Nextcloud's background jobs — calendar reminders, task nudges, cleanup —
  # need this cron sidecar. Without it they only run when someone happens
  # to load a page, and reminders arrive whenever they feel like it.
  cron:
    image: nextcloud:35-apache
    restart: unless-stopped
    entrypoint: /cron.sh
    depends_on:
      db:
        condition: service_healthy
      redis:
        condition: service_healthy
    volumes:
      - nextcloud-data:/var/www/html

  documentserver:
    image: onlyoffice/documentserver:latest
    restart: unless-stopped
    environment:
      JWT_ENABLED: "true"
      # The shared secret between Nextcloud and the editor. You will paste
      # this into Nextcloud's settings in step 5 — vault it like a password.
      JWT_SECRET: change-me-a-long-random-string-shared-with-nextcloud
    volumes:
      - ds-data:/var/www/onlyoffice/Data
    ports:
      - "8083:80"

volumes:
  db-data:
  redis-data:
  nextcloud-data:
  ds-data:
`,
    coolify:
      "In Coolify: deploy the Compose file as a Docker Compose resource and give TWO services their domains — nextcloud gets office.example.com and documentserver gets docs.example.com. The db, redis, and cron services get no domain; they belong on the internal network and nowhere else. Keep the nextcloud-data volume persistent (it holds the files AND Nextcloud's config), and set the passwords and the JWT secret as environment values in the Coolify UI. The editor wiring in step 5 happens inside Nextcloud's own settings either way — Coolify changes how the office ships, not how it works.",
    steps: [
      "Pick the two names first: office.example.com for the front hall and docs.example.com for the editor, A records for both pointing at your server, and HTTPS in front of both (Caddy, Traefik, or Coolify). Two names is not decoration — the editor is a separate web origin that your browser loads inside Nextcloud's page, and over plain HTTP or a mismatched name it fails in ways that look like bugs: blank frames, refused saves. Names first, then everything else.",
      "Save the Compose file and replace every placeholder: the database password (it appears twice — on db and on nextcloud — and the two copies must match exactly), the admin username and password, and the JWT_SECRET, which should be a long random string you keep in your password manager. That secret is the handshake between Nextcloud and the editor; step 5 needs it again.",
      "Start the office: docker compose up -d. The first boot installs Nextcloud against the database and takes a few minutes — watch docker compose logs -f nextcloud until it settles, then sign in at https://office.example.com with the admin account from the Compose file. Do nothing else until you are in.",
      "Stock the front hall: inside Nextcloud, open Apps and install Calendar, Contacts, and Tasks (they are Nextcloud's own apps — one click each, no new accounts, no new servers). The moment they land, the office has its drive, calendar, address book, and task lists. Then create your people under Users — the admin creates accounts; there is no public sign-up page, and that is deliberate. Keep it that way.",
      "Wire the editor, the vendor-supported way: install the ONLYOFFICE connector app (Apps → Office & text → ONLYOFFICE), then open Settings → ONLYOFFICE and enter the Document Server address https://docs.example.com and the secret — the same JWT_SECRET from step 2. Saving verifies the connection; a green check means the two servers trust each other. One advanced setting on that same page solves the classic hairpin failure: set the internal Document Server address to http://documentserver/ and the internal Nextcloud address to http://nextcloud/, so the servers talk over the Docker network instead of wandering out to the internet and back.",
      "Prove it like an owner: create a .docx from the + menu, and it opens in the editor, in the browser. Type something. Then open the same document from a second account at the same time — two cursors, one file, no copies emailed anywhere. That moment is the whole pitch: it stops being a file server and becomes an office.",
      "Give the office its meeting room and its mailbox: chat is not in this stack on purpose — it is PARTY LINE (the Matrix blueprint at the top of this page); run it alongside, on its own subdomain, and the office has chat and calls. For mail, Nextcloud's Mail app speaks IMAP to the mailbox you already have, so existing email can live in the same window — this stack deliberately does not run a mail server, because running one well is a second job (reputation, spam, deliverability) and nobody should adopt it by accident.",
      "Back up the office — this step is the job, not the garnish: an office holds real documents, the kind you cannot re-download from anywhere. On a schedule (the SAFETY DEPOSIT stack does exactly this), capture three things: a pg_dump of the database, the nextcloud-data volume (the files AND the config), and config/config.php inside that volume in particular — it holds the instance's own secrets, and a restore without it is a locked door with your documents behind it. Rehearse one restore before you need it. Then put updates on the same calendar: Nextcloud ships a new major roughly twice a year — take them one major at a time, backups first, never the other way around.",
    ],
    caveats: [
      "The AGPL, in one breath: Nextcloud and ONLYOFFICE Document Server are both AGPL-3.0 (checked in their source trees; the connector app too). Running them — for yourself, your family, your whole company — is unrestricted. Modify them and offer the result to other people over a network, and the AGPL asks you to share your modified source. Self-hosting your own office is precisely the use the license blesses; building a public Docs service for strangers on top of it is where the homework starts.",
      "The editor choice, honestly: ONLYOFFICE is the primary here because .docx/.xlsx/.pptx fidelity is its home turf — it thinks in Microsoft's formats natively, so documents round-trip through Word with the least formatting drift. The documented alternative is Collabora Online (MPL-2.0, built on LibreOffice's core, ODF-native, and it ships genuine ARM builds — ONLYOFFICE is x86-64 only, so Pis and ARM NAS boxes should stop reading this stack and wire Collabora in via Nextcloud's own Nextcloud Office app instead). Collabora's costs: complex Word documents can shift layout, and its free CODE build is not Collabora's production recommendation — in default mode it shows welcome and feedback popups you cannot switch off, and the popup-free home mode caps you at 20 connections and 10 open documents. ODF shop or ARM hardware: Collabora. Client Word files all day: stay here.",
      "ONLYOFFICE's free edition, positioned plainly: the old hard cap of 20 simultaneous editor connections was removed in the 9.4 release (2026), so nothing technical stops a small team — but ONLYOFFICE still positions the Community Edition for small teams and sells support and clustering as paid editions. For a household or a small practice you will never meet that edge; know it is a commercial edge, not a technical one.",
      "Heavy, said out loud: the Document Server alone idles around 2 GB of RAM and wants more when several people edit at once, and Nextcloud under Apache is not shy either. The 4 GB floor in the table is real — on a $6, 1 GB tier this collection will not be slow, it will fall over. Budget the $24–48 class of server, or a home box with genuine headroom.",
      "You are the IT department now: updates, backups, a filling disk, and the Monday-9-a.m. outage are all yours. That is the honest price of having no landlord — and it is why step 8 is written like a job description instead of a tip.",
      "Not end-to-end encrypted, by design: files sit readable on your server's disk, which is what makes browser editing, sharing links, and search work. Root on the box can read the office — the same model Google Drive runs, minus Google. If one folder needs stronger medicine than that, encrypt it before it arrives; the AMNESIA vault in the toolbox exists for exactly that job.",
    ],
  },
  {
    slug: "sovereign-node",
    name: "Sovereign Node — Bitcoin Core + Electrum Server",
    codename: "THE VAULT",
    tagline: "Your wallet asks YOUR node. Nobody else hears the question.",
    description:
      "The foundation of the Crypto server collection: a full Bitcoin Core node plus electrs, a fast Electrum server, on a box you own. Every wallet in THE SHORTLIST that can point at its own server points at this one — and that changes what the world can learn about you. Ask a stranger's node about your addresses and the stranger learns your balance, your history, and your IP. Ask your own and the question never leaves the house. The honest price of that privacy is storage and patience: a full archival node is roughly 700 GB of blockchain (late 2025) and grows by tens of gigabytes a year, and the first sync takes days, not minutes. This stack is the base layer — THE TILL (payments), THE LOOKOUT (explorer), and EXPRESS LANE (Lightning) all build on it.",
    category: "Crypto",
    license: "MIT (Bitcoin Core and electrs — both verified in their repos)",
    resources: {
      ram: "4 GB minimum, 8 GB comfortable (electrs indexing is the hungry phase)",
      disk: "≈700 GB for the full chain and counting, plus on the order of 100 GB for the electrs index — SSD strongly recommended",
      monthly: "A home server or a storage-heavy VPS: roughly $40–80/mo hosted, or electricity at home",
    },
    compose:
`# THE VAULT — Bitcoin Core + electrs (your own Electrum server)
# electrs needs a NON-pruned Core with txindex on. There is no small
# version of this stack; the disk line in the guide is the real one.
services:
  bitcoind:
    image: lncm/bitcoind:v28.0
    restart: unless-stopped
    command:
      - -server=1
      - -txindex=1
      - -rpcbind=0.0.0.0
      - -rpcallowip=172.16.0.0/12
      - -rpcuser=change-me-user
      - -rpcpassword=change-me-password
      - -zmqpubrawblock=tcp://0.0.0.0:28332
      - -zmqpubrawtx=tcp://0.0.0.0:28333
    volumes:
      - bitcoin-data:/data/.bitcoin
    ports:
      - "8333:8333"

  electrs:
    image: blockstream/electrs:latest
    restart: unless-stopped
    depends_on:
      - bitcoind
    command:
      - --network=bitcoin
      - --daemon-rpc-addr=bitcoind:8332
      - --daemon-p2p-addr=bitcoind:8333
      - --electrum-rpc-addr=0.0.0.0:50001
      - --db-dir=/data
      - --cookie=change-me-user:change-me-password
    volumes:
      - electrs-data:/data
    ports:
      - "50001:50001"

volumes:
  bitcoin-data:
  electrs-data:
`,
    coolify:
      "In Coolify: deploy the Compose file as-is on the biggest-storage server you have, set the RPC credentials in the environment tab, and do NOT give electrs a public domain until you've read the TLS caveat below — wallets connect over your LAN or a VPN by default in this recipe, and that is a deliberate choice, not a missing step.",
    steps: [
      "Before anything: read the disk number out loud. A full archival node is ≈700 GB and growing, electrs adds on the order of 100 GB of index, and a pruned node cannot feed an Electrum server. If the box can't hold it, the honest options are a bigger disk or a pruned Core alone (about 15 GB) with no Electrum layer — this stack is the full build.",
      "Save the Compose file, replace both change-me credentials with generated ones (the same pair in both services — electrs authenticates to Core with them), and start with docker compose up -d. Port 8333 stays open: your node is a citizen of the network, talking to other nodes.",
      "Wait for the sync — really wait. Initial block download verifies every block since 2009: figure one to three days on a modern SSD and a decent connection, longer on spinning disks. Watch with docker compose exec bitcoind bitcoin-cli -rpcuser=… -rpcpassword=… getblockchaininfo and compare blocks to headers; when they meet, you're synced. electrs then builds its index, which takes hours more and is why the RAM line says what it says.",
      "Point a wallet at it: in Electrum, set the server to your box's address, port 50001; in Sparrow, choose the Electrum-server connection and do the same. Load a watch-only wallet first and confirm the balance and history match what a public explorer shows for that address — same numbers, except now no explorer saw you ask.",
      "Decide who may reach electrs. On your LAN or over your own VPN (the pattern this recipe assumes), plain port 50001 is fine. Exposing it to the internet means adding TLS (port 50002 behind a proxy with a real certificate) — do that deliberately, later, or not at all.",
      "Back up the boring parts: the Compose file and credentials go in your password manager. The chain data itself needs no backup — it's the most-copied database on Earth; a rebuild is just another sync.",
    ],
    caveats: [
      "Sync time is real: days of downloading and verifying before the stack is useful, and electrs indexing after that. Anyone selling you a 'ten-minute full node' is selling you trust in their copy of the chain — which defeats the purpose.",
      "Your node still sees the network and the network sees your node's IP when you broadcast. Running your own node removes the wallet-server leak (the big one); Tor is the further step for the broadcast leak, and Core supports it when you're ready.",
      "Storage grows forever, by design. Budget the disk the way you'd budget a subscription: the chain adds tens of gigabytes a year and electrs grows with it.",
      "Keep the RPC port (8332) off the public internet, always. The allowlist in the Compose file limits it to the Docker network; the RPC credentials are the keys to the node's own wallet functions, and this recipe never has a reason to expose them.",
    ],
  },
  {
    slug: "btcpay-server",
    name: "BTCPay Server — Your Own Payment Processor",
    codename: "THE TILL",
    tagline: "Take card-free Bitcoin payments with no middleman percentage — because there's no middleman.",
    description:
      "BTCPay Server is a free, open-source (MIT) payment processor you run yourself: it issues invoices, watches the chain, and credits your store — and the money settles to a wallet only you control. No processor takes a percentage, no platform can freeze your payouts or deplatform your store, and no customer's payment data ever touches a third party. It rides on a Bitcoin node: run THE VAULT first (or point it at any Core node you trust — yours is the point), and its wallet setup happens entirely inside BTCPay's own UI, deriving addresses from a public key or a hardware wallet. This recipe never sees, asks for, or touches a private key or seed phrase — and neither should anything else you ever paste a payment through.",
    category: "Crypto",
    license: "MIT (verified in the btcpayserver/btcpayserver repo)",
    resources: {
      ram: "2 GB for BTCPay + NBXplorer + Postgres, on top of the node's own appetite",
      disk: "≈25 GB for BTCPay's services — the node's chain lives in THE VAULT's budget",
      monthly: "Usually $0 extra: it rides the same box as THE VAULT",
    },
    compose:
`# THE TILL — BTCPay Server + NBXplorer + Postgres
# Needs a Bitcoin Core node with txindex (THE VAULT stack provides one).
# The node is reached at host.docker.internal by default; adjust the
# NBXPLORER_BTCRPCURL / cookie values if your node lives elsewhere.
services:
  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: btcpay
      POSTGRES_USER: btcpay
      POSTGRES_PASSWORD: change-me-db-password
    volumes:
      - postgres-data:/var/lib/postgresql/data

  nbxplorer:
    image: nicolasdorier/nbxplorer:latest
    restart: unless-stopped
    depends_on:
      - postgres
    environment:
      NBXPLORER_POSTGRES: Host=postgres;Database=nbxplorer;Username=btcpay;Password=<MASKED_SECRET_001>
      NBXPLORER_CHAINS: btc
      NBXPLORER_BTCRPCURL: http://host.docker.internal:8332/
      NBXPLORER_BTCNODEENDPOINT: host.docker.internal:8333
    extra_hosts:
      - "host.docker.internal:host-gateway"
    volumes:
      - nbxplorer-data:/datadir

  btcpayserver:
    image: btcpayserver/btcpayserver:latest
    restart: unless-stopped
    depends_on:
      - postgres
      - nbxplorer
    environment:
      BTCPAY_POSTGRES: Host=postgres;Database=btcpay;Username=btcpay;Password=<MASKED_SECRET_001>
      BTCPAY_HOST: https://pay.example.com
    extra_hosts:
      - "host.docker.internal:host-gateway"
    ports:
      - "23000:8080"
    volumes:
      - btcpay-data:/datadir

volumes:
  postgres-data:
  nbxplorer-data:
  btcpay-data:
`,
    coolify:
      "In Coolify: deploy the Compose file, give the btcpayserver service the domain pay.example.com (Coolify's proxy terminates HTTPS and forwards to its 8080), and set BTCPAY_HOST to that exact https address. If your node runs on the same host (THE VAULT via Coolify), host.docker.internal still reaches it; if the node is another machine, replace the NBXplorer RPC values with that machine's LAN address and credentials.",
    steps: [
      "Stand up the node first: THE VAULT in this collection, fully synced, with its RPC credentials handy. BTCPay without a node is a car without an engine — NBXplorer needs Core's transaction index to watch for your payments.",
      "Save the Compose file and replace the change-me database password (it appears twice — both services must agree). Point DNS for pay.example.com at this server and let your reverse proxy (Coolify, Caddy, Traefik) terminate HTTPS for it; the invoice pages your customers see must be HTTPS.",
      "Start the stack: docker compose up -d, then open https://pay.example.com and register the first account — it becomes the server administrator. Do it promptly and then disable public registration in Server Settings → Policies; a payment server is not a social network.",
      "Create your store (Stores → Create Store) and give it your branding and your currency. Then connect the wallet — inside BTCPay's own UI, and only there: either connect a hardware wallet and let BTCPay read its public key, or paste an extended PUBLIC key (xpub) from your existing wallet. BTCPay derives a fresh receive address per invoice from the public key. Your seed phrase never leaves your wallet, is never typed anywhere, and this guide will never ask for it — a setup flow that does is not BTCPay.",
      "Set the invoice rules like an adult: how many confirmations before an invoice counts as settled (1 is common for small sales, more for large), the payment tolerance, and an expiration that matches what you sell. Then run a real end-to-end test with a tiny amount from a phone wallet and watch the invoice flip to settled.",
      "Wire the store to your shop: BTCPay publishes plugins and API keys for the common storefronts (WooCommerce among them) under Greenfield API in your store settings. Generate a key scoped to that store only — the Greenfield screen shows exactly what each key can do; pick the smallest set that works.",
      "Back up the Postgres volume and the Compose file (the SAFETY DEPOSIT stack does this on a schedule). Your money is never in BTCPay — it settles to your wallet — but your invoice history and store config are only here.",
    ],
    caveats: [
      "You are the payment processor now: uptime, updates, and invoice support are yours. If the box sleeps, invoices aren't issued and payments aren't watched (payments still land in your wallet — BTCPay reconciles when it wakes — but customers see a dead page).",
      "Hot-wallet warning, in bold: BTCPay can optionally hold a seed to automate payouts and refunds. Don't. Connect it watch-only (public key / hardware wallet) and keep spending keys in your actual wallet — the whole architecture of this stack exists so the server never needs them.",
      "Lightning is optional and separate: BTCPay can take Lightning payments through your own node — that's the EXPRESS LANE stack's job, and its channel-liquidity caveats apply there.",
      "Taxes and bookkeeping don't automate themselves: every settled invoice is a sale with a date and a dollar value — export them into the same records habit the PAPER TRAIL tool in the Crypto workshop is built around.",
    ],
  },
  {
    slug: "mempool-explorer",
    name: "Mempool Explorer — Your Own Block Explorer",
    codename: "THE LOOKOUT",
    tagline: "The mempool.space experience, on your infrastructure, watching your node.",
    description:
      "A self-hosted instance of the Mempool open-source explorer — the same software behind mempool.space — reading from your own node and Electrum server (THE VAULT). Check fees, watch transactions confirm, and look up addresses without a public explorer logging the query. It is the natural window on the whole Crypto server collection: THE VAULT provides the data, THE TILL's invoices can be watched landing, and EXPRESS LANE's channels are visible on its Lightning pages. License honesty up front: Mempool is AGPL-3.0 — running it for yourself is unrestricted; modify it and serve the public and you owe the public your modified source. This recipe runs it unmodified, which is the posture the license is happiest with.",
    category: "Crypto",
    license: "AGPL-3.0 (verified in the mempool/mempool repo — deploy-it-yourself, unmodified)",
    resources: {
      ram: "2–4 GB (the backend caches fee and mempool data in memory)",
      disk: "≈10 GB for its database, on top of THE VAULT's chain and index",
      monthly: "Usually $0 extra: it rides the same box as THE VAULT",
    },
    compose:
`# THE LOOKOUT — Mempool explorer (frontend + backend + MariaDB)
# Reads from THE VAULT: Core RPC for blocks, electrs for addresses.
# Mirrors the upstream mempool/mempool docker setup in one file.
services:
  db:
    image: mariadb:10.5
    restart: unless-stopped
    environment:
      MYSQL_DATABASE: mempool
      MYSQL_USER: mempool
      MYSQL_PASSWORD: change-me-db-password
      MYSQL_ROOT_PASSWORD: change-me-root-password
    volumes:
      - db-data:/var/lib/mysql

  backend:
    image: mempool/backend:latest
    restart: unless-stopped
    depends_on:
      - db
    environment:
      MEMPOOL_BACKEND: electrum
      CORE_RPC_HOST: host.docker.internal
      CORE_RPC_PORT: 8332
      CORE_RPC_USERNAME: change-me-user
      CORE_RPC_PASSWORD: change-me-password
      ELECTRUM_HOST: host.docker.internal
      ELECTRUM_PORT: 50001
      ELECTRUM_TLS_ENABLED: "false"
      DATABASE_HOST: db
      DATABASE_DATABASE: mempool
      DATABASE_USERNAME: mempool
      DATABASE_PASSWORD: change-me-db-password
    extra_hosts:
      - "host.docker.internal:host-gateway"
    volumes:
      - backend-data:/backend/cache

  frontend:
    image: mempool/frontend:latest
    restart: unless-stopped
    depends_on:
      - backend
    environment:
      FRONTEND_HTTP_PORT: 8080
      BACKEND_MAINNET_HTTP_HOST: backend
    ports:
      - "8080:8080"

volumes:
  db-data:
  backend-data:
`,
    coolify:
      "In Coolify: deploy the Compose file, give the frontend service a domain (lookout.example.com), and leave the backend unpublished — the frontend proxies to it internally. Set the Core RPC credentials to match THE VAULT's, in the environment tab.",
    steps: [
      "Prerequisite, non-negotiable: THE VAULT, synced, with electrs answering. The explorer is a window, not a data source — without the node behind it there is nothing to look at.",
      "Save the Compose file and replace the change-me values: the two database passwords, and the Core RPC pair (they must match THE VAULT's bitcoind credentials exactly).",
      "Start it: docker compose up -d. The backend's first pass indexes recent blocks and builds its fee estimates — give it a few minutes before judging the fee page. Open the frontend and compare a transaction you know against a public explorer: same data, except this time the query stayed home.",
      "Decide its audience. On your LAN or VPN it can stay exactly as-is. Putting it on a public domain makes you the operator of a public explorer — a fine thing to do deliberately (the AGPL note in the caveats is the whole legal story), and a silly thing to do by accident.",
      "Bookmark the fee page before you next send from any wallet: the sat/vbyte estimates here come from your own node's mempool — the same view PLAY MONEY's fee selector teaches, with live numbers.",
    ],
    caveats: [
      "The AGPL, plainly: Mempool is AGPL-3.0. Running it unmodified — this recipe — carries no source obligation. Modify it and offer it to the public over a network, and you must offer your modified source under the same license. That's the deal; it's printed here so nobody discovers it later.",
      "Fee estimates are only as good as the mempool your node can see, which is excellent — but they are estimates of a live auction, and a sudden block-time gap makes every estimator briefly wrong. Treat the numbers as weather, not timetable.",
      "The explorer shows your node the same public data everyone has. The privacy win is about your queries, not the data: looking up your own addresses here doesn't phone them home to a third party's logs.",
    ],
  },
  {
    slug: "lightning-node",
    name: "Lightning Node — LND on Your Own Node",
    codename: "EXPRESS LANE",
    tagline: "Instant, tiny Bitcoin payments — with the grown-up caveats printed on the ticket.",
    description:
      "The optional express lane of the Crypto server collection: an LND Lightning node backed by THE VAULT's Bitcoin Core, so payments that settle in seconds ride on a node you fully control. It plugs straight into THE TILL (BTCPay can offer Lightning checkout through it) and THE LOOKOUT can show its channels. Lightning is the one stack in this collection that holds spendable money on the server by design — channels are live contracts, not cold storage — so its guide treats wallet creation, backups, and channel liquidity with the seriousness that deserves. Start it after the rest of the collection is boring.",
    category: "Crypto",
    license: "MIT (LND — verified in the lightningnetwork/lnd repo)",
    resources: {
      ram: "1–2 GB on top of THE VAULT",
      disk: "≈5 GB plus channel data — the chain still lives in THE VAULT",
      monthly: "Usually $0 extra on the same box; your real cost is the capital sitting in channels",
    },
    compose:
`# EXPRESS LANE — LND backed by THE VAULT's Bitcoin Core
# The node needs ZMQ enabled (THE VAULT's compose already sets it).
# LND creates its own wallet on first run — see step 2, and read the
# caveats before funding anything.
services:
  lnd:
    image: lightningnetwork/lnd:latest
    restart: unless-stopped
    command:
      - --bitcoin.active
      - --bitcoin.mainnet
      - --bitcoin.node=bitcoind
      - --bitcoind.rpchost=host.docker.internal:8332
      - --bitcoind.rpcuser=change-me-user
      - --bitcoind.rpcpass=change-me-password
      - --bitcoind.zmqpubrawblock=tcp://host.docker.internal:28332
      - --bitcoind.zmqpubrawtx=tcp://host.docker.internal:28333
      - --tlsextradomain=lightning.example.com
      - --externalip=lightning.example.com
    extra_hosts:
      - "host.docker.internal:host-gateway"
    volumes:
      - lnd-data:/root/.lnd
    ports:
      - "9735:9735"
      - "10009:10009"

volumes:
  lnd-data:
`,
    coolify:
      "In Coolify: deploy the Compose file, set the RPC credentials to match THE VAULT's node, and publish ports 9735 (peer connections) — 10009 (the RPC your other tools use) stays on the LAN/VPN; Coolify domains are for HTTP, so Lightning peering uses the raw port, not a domain.",
    steps: [
      "Prerequisites: THE VAULT fully synced (LND verifies against it), ZMQ enabled in the node config (THE VAULT's Compose already sets both ZMQ endpoints), and the rest of the collection running boringly. Lightning last, on purpose.",
      "Start LND once (docker compose up -d) and create its wallet with docker compose exec lnd lncli create — inside LND's own command line, on your own server. It shows a seed phrase for the Lightning wallet: write it on paper, offline, exactly like the KEY POINTS guide teaches. This seed guards the node's on-chain funds; it never goes in a website, a ticket, or a chat.",
      "Restart and unlock (lncli unlock — LND asks at every restart; auto-unlock exists and trades safety for convenience, and the default here is: don't). Send a SMALL amount of BTC to the node's deposit address (lncli newaddress p2wkh) and let it confirm. This is working capital, not savings — size it like a cash register's float, not a vault.",
      "Open two or three channels to well-connected, reliable peers (the 1ML and Amboss directories list the big routing nodes; their operators publish connection details). A channel is a two-way street funded from your side: your outbound capacity is what you funded, and inbound capacity — what others can pay you — only appears once you've spent or arranged it. That asymmetry surprises everyone exactly once.",
      "Connect BTCPay (optional): in THE TILL's store settings, add a Lightning connection pointing at this LND (BTCPay's setup screen walks it; the macaroon it asks for is a permission token — use the invoice-only macaroon it offers, never the admin one). Test with a tiny Lightning invoice paid from a phone wallet.",
      "Set up channel backups before you need them: LND writes a channel.backup file inside the lnd-data volume whenever channels change. Copy it off the box on a schedule (the SAFETY DEPOSIT stack's restic pattern fits) — together with the seed phrase, it's the difference between a dead server and a recoverable one.",
    ],
    caveats: [
      "A Lightning node is a hot wallet by design: its keys live on a connected server because signing channel updates is its job. Keep the float sized to what you'd keep in a till, and keep savings in the cold setups from THE SHORTLIST. This is not a defect to engineer around; it's the shape of the thing.",
      "Backups are different here and unforgiving: restoring an old full data directory can broadcast stale channel states and cost you the channel funds (the protocol punishes it automatically). The supported recovery is seed phrase + latest channel.backup. Anything else is gambling.",
      "Inbound liquidity is the hidden curriculum: opening channels gives you the ability to pay, not to be paid. Receiving meaningfully means someone opens a channel to you, you spend first, or you buy inbound from a liquidity provider — budget the lesson cheap by learning it with small amounts.",
      "Uptime is money: a node that's offline can't route, can't receive, and (past a few days) risks peers force-closing channels. If the box naps, leave Lightning for later — the rest of the collection doesn't mind a nap nearly as much.",
    ],
  },
  {
    slug: "pingvin-share",
    name: "Pingvin Share X — Send & Request Files",
    codename: "SPECIAL DELIVERY",
    tagline: "Upload, link, expire: your own WeTransfer — plus reverse shares that let clients send big files to you.",
    description:
      "A private file-delivery service that does one job beautifully: you upload files, you get a link with an expiry date, an optional password, and a view limit — and when the link dies, it dies. Pingvin Share X also runs the flow backwards: a reverse-share link lets a client or collaborator upload big files TO you, no account, no email-attachment gymnastics. It's the store-and-forward sibling of THE HANDOFF tool in the toolbox (which passes files browser-to-browser while both people are online) and the delivery rail the After Dark file cluster points at: package a set with SET PACKAGER, deliver it here with a per-buyer password. Custody, stated once and plainly: the files sit on the operator's server — yours. lousuper.dev never hosts, sees, or holds a single one; this page is a recipe, not a service.",
    category: "Creators",
    license: "BSD 2-Clause (Pingvin Share X — the maintained fork of Pingvin Share; license verified in the project's LICENSE file)",
    resources: {
      ram: "About 350–400 MB in real-world measurements; 512 MB is plenty, 1 GB comfortable",
      disk: "Your shares are the disk — uploads live on your server until they expire",
      monthly: "$6/mo VPS class; storage and bandwidth, not compute, are the bill",
    },
    compose:
`# SPECIAL DELIVERY — Pingvin Share X (maintained fork of Pingvin Share)
# Your own WeTransfer: upload, get a link, set it to expire.
services:
  pingvin-share-x:
    image: smp46/pingvin-share-x:v2.3.0
    restart: unless-stopped
    environment:
      # Set to "true" when a reverse proxy (Coolify, Traefik, Caddy)
      # terminates HTTPS in front of this container.
      TRUST_PROXY: "false"
    volumes:
      - ./data:/opt/app/backend/data
      - ./data/images:/opt/app/frontend/public/img
    ports:
      - "3000:3000"
`,
    coolify:
      "In Coolify: deploy the Compose file as-is, attach the domain (for example share.example.com) to the pingvin-share-x service, and set TRUST_PROXY to \"true\" — Coolify's proxy terminates HTTPS in front of the container, and the app should know it. Keep the ./data bind mount on persistent storage so shares and the database survive redeploys.",
    steps: [
      "Know which project you're installing. The original Pingvin Share (stonith404/pingvin-share) was archived in June 2025 and receives no security fixes — for a service that accepts uploads from the internet, that is disqualifying. This stack runs Pingvin Share X, the fork the original author recommends in his own README: same BSD 2-Clause license, same design, actively maintained. If a tutorial or image name says stonith404, it's the dead one — walk away from it.",
      "Save the Compose file (check the project's releases page and use the newest stable tag in place of v2.3.0), then docker compose up -d. Open port 3000 and create the first account — that account is the admin. Immediately visit the admin settings: turn OFF open registration unless you genuinely run a team dropbox, and set a maximum share size your disk can actually afford.",
      "Put HTTPS and a real domain in front before any real use (Coolify, Traefik, or Caddy), and flip TRUST_PROXY to \"true\" when you do. Share links are bearer <redacted> — anyone holding one can download until it expires — so the connection protecting them gets encrypted, full stop.",
      "To deliver: upload the files, set an expiry measured in hours or days (not months), a share password for anything sensitive, and a view/download limit when the delivery is one-and-done. Send the link and the password over two different channels.",
      "To receive: create a reverse share and send its link to the client or collaborator. They upload through the browser — no account, no app — and the files land on your server. This is the polite replacement for 'just email me the 2 GB video'.",
      "For creators delivering paid sets: one share per buyer (or per batch), each with its own password and expiry. A leaked link then burns one delivery instead of the catalog, and revoking it is one click in the shares list. Pair with the DEAD DROP stack when you also need a browsable archive behind a login — the two solve different halves of delivery.",
      "Keep it current: this is an internet-facing upload service, so updates are part of the deal. Bump the image tag to the newest stable release after reading its release notes, then docker compose pull && docker compose up -d. If strangers upload to you, add the optional ClamAV integration from the project's docs so shares get scanned for malware.",
    ],
    caveats: [
      "Custody is the product and the responsibility: the files live on YOUR server, under YOUR admin account. You can read everything stored there, and keeping it safe — updates, HTTPS, a backup of ./data — is your job. That's the deal that keeps them off someone else's platform; it is not a footnote.",
      "A share link is a key, not an identity check: anyone it's forwarded to can use it until it expires or hits its view limit. Expiry, passwords, and view limits are the controls — use all three for paid work, and send the password separately.",
      "Disk and bandwidth are destiny: every share sits on your storage until it expires, and a 4 GB set downloaded 50 times is 200 GB of transfer. Short expiries are a feature. Set them like you mean it, and audit the shares list monthly for anything that outlived its job.",
      "How this differs from the DEAD DROP stack: FileBrowser is a file manager you log into — your archive, browsable, with share links attached. Pingvin Share X is links-first: no recipient account, expiring shares, reverse shares for receiving. Plenty of people run both and pick per job.",
    ],
  },
  {
    slug: "the-mirror",
    name: "The Mirror — Your Own Forge, Backing Up GitHub",
    codename: "THE MIRROR",
    tagline: "A complete copy of your GitHub, on a server you own, syncing itself. Platforms are weather; your code doesn't have to be.",
    description:
      "Forgejo is a complete code forge — repositories, pull requests, issues, even CI — in a single small program, built by a community under the non-profit Codeberg e.V. (it is the software Codeberg itself runs). This blueprint gives it one job first: insurance. Forgejo's pull mirroring keeps a continuously updated copy of your GitHub repositories — every branch, every tag, every commit — on a server you own, re-syncing on a schedule you set. GitHub outages, a locked account, a surprise suspension, a terms-of-service bonfire: the industry's history says platforms are weather, and the only copy of your work that answers to you is the one on your disk. On the quiet days when nothing is on fire, the same box is a perfectly good private forge for new work. The honest scope, up front: mirroring protects the git data itself. Issues, pull requests, and stars do not sync — the caveats below say exactly what rides along and what does not, because a backup you misunderstand is barely a backup.",
    category: "Indie & Dev",
    license: "GPL-3.0-or-later (Forgejo v9.0 and later; versions through v8.0 were MIT)",
    resources: {
      ram: "512 MB runs a personal forge happily; 1 GB is comfortable — Forgejo is a single small program and famously runs on a Raspberry Pi",
      disk: "Roughly the size of everything you mirror, plus a small database; a decade of personal projects is usually single-digit GB",
      monthly: "$0 on a Pi at home, or room to spare on a $6/mo VPS you already have",
    },
    compose:
`# THE MIRROR — Forgejo, a personal code forge that mirrors GitHub
# Save as docker-compose.yml and replace every git.example.com BEFORE the
# first start — the domain is baked into every clone URL the forge prints.
# SQLite (built in) is the right database at personal scale; Forgejo only
# needs Postgres/MySQL when a forge outgrows one household.
services:
  forgejo:
    image: codeberg.org/forgejo/forgejo:15
    restart: unless-stopped
    environment:
      USER_UID: "1000"
      USER_GID: "1000"
      FORGEJO__server__DOMAIN: git.example.com
      FORGEJO__server__ROOT_URL: https://git.example.com/
      FORGEJO__server__SSH_DOMAIN: git.example.com
      FORGEJO__service__DISABLE_REGISTRATION: "true"
    volumes:
      - forgejo-data:/data
      - /etc/localtime:/etc/localtime:ro
    ports:
      - "3000:3000"
      - "2222:22"

volumes:
  forgejo-data:
`,
    coolify:
      "In Coolify: create a resource from this same Compose file and give the forgejo service the domain git.example.com; Coolify's proxy terminates HTTPS for the web port. The SSH port (2222) only matters if you want git-over-SSH clone URLs from your own forge — a mirror vault that mostly serves HTTPS clones and the restore drill can leave SSH unpublished entirely, and the vault is quieter for it.",
    steps: [
      "Stand up the forge: point DNS at your server (an A record for git.example.com), save the Compose file, replace every git.example.com with your real domain, and start it: docker compose up -d. Put HTTPS in front (Caddy, Traefik, or Coolify). Open https://git.example.com and finish the install screen — SQLite is the honest choice at this scale — creating your admin account as you go. Registration is already disabled in the Compose settings: this forge is a vault, not a public square, and nobody signs up but you. Optional tidy-up: create an organization named mirrors to hold the copies, so mirrored repos never mingle with your own originals.",
      "Make the GitHub token — least privilege, exactly this: on GitHub, go to Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token. Name it after the forge, set an expiry (a token that never expires is how vaults get robbed; put the rotation date on your calendar), set Resource owner to your account, and under Repository access choose 'Only select repositories' and pick the ones you will mirror. Under Permissions → Repository permissions, set Contents: Read-only — and nothing else. No write, no administration, no account permissions. Mirroring private repos needs this token; public repos work without one, but use it anyway — GitHub rate-limits unauthenticated fetching hard, and the token makes syncs boring and reliable.",
      "Add the first mirror — this is the whole recipe, and it happens once per repo: in Forgejo, click + (top right) → New Migration → GitHub. Paste the repository's URL, enter your GitHub username and the token as the authentication, and CHECK the box 'This repository will be a mirror' before clicking Migrate repository. That checkbox only exists at creation — a repository created without it can never become a pull mirror later, so if you forget it, delete the copy and migrate again. The first sync runs immediately.",
      "Set the rhythm and prove a sync landed: open the mirrored repo → Settings → Repository → Mirror Settings. The default interval is 8 hours (the floor is 10 minutes) — for a backup, 8 hours is plenty; freshness is not the point, survival is. Note the 'last sync' timestamp, then press Synchronize Now. Now push any small commit to the repo on GitHub, press Synchronize Now again, and watch the same commit — same hash — appear on your forge. Same hash means same history: the copy is real.",
      "Mirror the rest of your account: repeat the migration for each repo, a few minutes apiece, most personal accounts done in an evening. The honest note about scale: there is no 'mirror everything' checkbox. The grown-up whole-account path is a short loop over Forgejo's API — list your repos from GitHub's API (GET /user/repos), then POST each one to your forge's /api/v1/repos/migrate with mirror set to true and your token as the auth. It is an evening of scripting instead of an evening of clicking; per-repo clicking is the right start either way, because it teaches you what the loop would be doing.",
      "Run the restore drill — the step everyone skips and the only one that makes this a backup: pretend GitHub is gone. From a clean directory on your own machine, clone from the lifeboat: git clone https://git.example.com/you/your-repo (SSH works too, if you published the port). Build the project. Run its tests. Live in it for a minute. If the clone builds, the backup is real; if it doesn't, you just learned something priceless while GitHub was still there to fix it from. Put the drill on a quarterly calendar reminder. A backup you have never restored from is a rumor.",
      "Keep the vault healthy: back up the forgejo-data volume and the /data config with the rest of your server backups (the SAFETY DEPOSIT stack on this page is built for exactly this), rotate the GitHub token when its expiry comes around, and update Forgejo on its quarterly release rhythm — read the release notes first, because a forge holding your only independent copy deserves a deliberate upgrade, not a surprise one.",
    ],
    caveats: [
      "What mirroring does NOT copy, plainly: issues, pull requests, review comments, stars, watchers, project boards, Actions secrets and settings — none of it syncs, ever. What rides along is the git itself: every branch, tag, and commit. A one-time (non-mirror) GitHub migration can snapshot issues and pull requests into Forgejo once, but they never update afterward. If your project's memory lives in its issues, export them separately with GitHub's API on a schedule, and keep that export next to the mirror.",
      "Mirrors are read-only by design: Forgejo refuses pushes to a mirrored repository, which is exactly right for a backup — nothing can accidentally overwrite the lifeboat. Day-to-day work still happens on GitHub. The day it can't, you clone from the forge and push that clone to a fresh, normal repository (on your forge or anywhere else): two commands, and you're working again.",
      "The token is a key to every private repo you selected for it. It is read-only and narrow, but Forgejo stores it to sync unattended — so the forge's own security is now part of your code's security. Keep registration closed, keep the box patched, and treat the token's expiry date as a real appointment.",
      "The GPL, in one breath: Forgejo v9.0 and later is GPL-3.0-or-later (the project relicensed from MIT in 2024; versions through v8.0 were MIT). Running Forgejo unmodified for yourself asks nothing of you — the GPL's terms wake up only if you modify it and hand the modified version to others. Deploying it as-is, which is all this blueprint does, is unrestricted.",
      "Git LFS: if any repo you mirror uses Git LFS, enable LFS on your Forgejo instance and tick the LFS option during that repo's migration — otherwise the mirror faithfully copies the little pointer files and not the large assets they point at, and the restore drill is where you'd find out.",
      "Storage math is the friendliest kind: your mirrors weigh what your repos weigh (git packs are compact), and the forge itself is a rounding error next to them. The disk question is never 'can Forgejo hold my GitHub' — it is only ever 'how big is my GitHub', and for most people the honest answer is: smaller than their photo library.",
    ],
  },
  {
    slug: "umami",
    name: "Umami — Analytics That Mind Their Own Business",
    codename: "THE SCOREBOARD",
    tagline: "Know your numbers — visitors, pages, referrers — without cookies, tracking pixels, or a data broker in the middle.",
    description:
      "Umami is self-hosted web analytics with a privacy spine: it counts what a site owner legitimately needs — pageviews, unique visitors, top pages, referrers, countries, devices, time on page — and nothing else. No cookies are set, no personal data is collected, no visitor is followed across the web, and there is no third party in the loop at all: the numbers live in a database on your server, visible to you and to nobody else. A visitor is recognized by a salted hash that rotates daily, which is a deliberately short memory — enough to count honestly, never enough to build a profile. The dashboard is a single clean page that answers the questions you actually ask ('what did people read this week, and where did they come from?') without a certification course. This is the analytics lousuper.dev runs on itself, and the honest comparison is the pitch: the mainstream alternative is free too, and you pay for it with your visitors' data instead of money.",
    category: "Indie & Dev",
    license: "MIT (Umami)",
    resources: {
      ram: "A few hundred MB total — the app runs in ~200 MB and its Postgres in ~50 MB at small-site scale",
      disk: "A few hundred MB to install; the database grows with your traffic (one small row per visit) — single-digit GB even for a busy small site",
      monthly: "$0 of room on a server you already have, or a $6/mo VPS class if it stands alone",
    },
    compose:
`# THE SCOREBOARD — Umami analytics + Postgres
# Save as docker-compose.yml, replace every change-me value and the
# stats.example.com name BEFORE the first start, then follow the guide.
# Generate HASH_SALT with: openssl rand -hex 32 — it seasons the daily
# visitor hash. Pick a strong one and never change it afterward.
services:
  umami:
    image: ghcr.io/umami-software/umami:postgresql-latest
    restart: unless-stopped
    environment:
      DATABASE_URL: postgresql://umami:change-me-db-password@db:5432/umami
      DATABASE_TYPE: postgresql
      HASH_SALT: change-me-generate-a-long-random-string
    ports:
      - "3000:3000"
    depends_on:
      - db
  db:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: umami
      POSTGRES_USER: umami
      POSTGRES_PASSWORD: change-me-db-password
    volumes:
      - umami-db:/var/lib/postgresql/data

volumes:
  umami-db:
`,
    coolify:
      "In Coolify: create a resource from this same Compose file and give the umami service the domain stats.example.com; Coolify's proxy terminates HTTPS and only the app port is exposed — the database stays internal, exactly as it should. Set the three environment values (database password twice, HASH_SALT once) in the resource's environment instead of the file if you prefer them out of the Compose text.",
    steps: [
      "Stand it up: point DNS at your server (an A record for stats.example.com), save the Compose file, replace every change-me value — generate the HASH_SALT with openssl rand -hex 32 and use a real database password — then docker compose up -d. Put HTTPS in front (Caddy, Traefik, or Coolify). The app answers on port 3000; the database is never published, and that is deliberate.",
      "FIRST LOGIN — do this before anything else, out loud: Umami ships with a factory login, username admin, password umami, printed in its own public documentation, which means every scanner on the internet knows it too. Log in at https://stats.example.com with it exactly once, go straight to your profile, and set a real password (a generated phrase, vaulted). An Umami left on its factory password is not an analytics install; it is a public dashboard of your traffic wearing your name. This step is the whole security model of the first five minutes.",
      "Register your website: in the dashboard, Settings → Websites → Add website. Give it your site's name and domain. Umami issues a tracking script with your site's unique website ID baked in — it looks like a script tag pointing at https://stats.example.com/script.js with a data-website-id attribute. That ID is not a secret (it prints in your page source for the world to see); it is a label, not a key.",
      "Wire the script into your site: paste the tracking tag into your site's <head>, on every page (in a framework site, that's the root layout; in a static site, the shared template). Deploy. That one tag is the entire integration — no SDK, no event plumbing, no consent banner required by Umami itself, because it sets no cookies and collects no personal data. (Your own jurisdiction and other tools on your page may still have opinions; Umami's part is clean.)",
      "Prove it counts: visit your own site in a fresh tab, click a couple of pages, then open the dashboard's Realtime view — you should see your own visit land within seconds, with your country, browser, and the pages you touched. If the Realtime view stays silent, the checklist is short: is the script on the page (view source), does the script URL load (open it directly), and is an ad blocker eating it in your test browser (some blockers block any analytics-shaped script, including honest ones — test in a clean profile).",
      "Read the numbers like an owner, not a gambler: the dashboard answers which pages earn their keep, where visitors arrive from, and what they use to read you. Check it weekly, not hourly — analytics are a compass, not a slot machine. When a page you believed in shows zero love, that is the build list talking; when a referrer surprises you, that is a door worth opening. lousuper.dev pairs this with a search-intelligence list (the searches visitors typed that matched nothing) — the two together say what people wanted and whether they found it.",
      "Keep it healthy: back up the umami-db volume (or pg_dump it) with the rest of your server backups — your history is the asset, and it is small. Update Umami deliberately a few times a year by pulling the new image and restarting; it is a calm piece of software and upgrades are boring, which is the highest praise infrastructure gets. Never change HASH_SALT after day one: it seasons the daily visitor hash, and changing it scrambles continuity for no benefit.",
    ],
    caveats: [
      "The factory password, again, because it is the one sharp edge: admin / umami is public knowledge. Change it in the first login, before you wire the script anywhere. A stats dashboard is a map of your audience; don't leave the map room unlocked.",
      "Aggregate means aggregate: Umami deliberately cannot tell you what one specific person did, where exactly they live, or follow them to another site. That is not a missing feature — it is the product. If a stakeholder asks for per-person trails, the answer this blueprint gives is a polite no and a better question.",
      "Your numbers are a floor, not a census: some visitors' blockers will refuse the script, some traffic is bots wearing trench coats, and a self-hosted dashboard is down when your server is. Read trends and rankings, not decimals — the honest use of the tool is direction, and direction is all a builder needs.",
      "The data stays small but it does grow: every visit is a row. Years of a busy site is still only gigabytes, and Umami has no built-in nag about it — put the database volume in your backup rotation and glance at its size seasonally.",
      "Self-hosted means your uptime is the stats' uptime: if the analytics box sleeps through your biggest traffic day, those visits are simply uncounted, forever. Host it on the most boring, reliable machine you have — which, if you built the rest of this page's stacks, is the same box as everything else.",
    ],
  },
  {
    slug: "web-terminal",
    name: "Web Terminal — ttyd",
    codename: "BREAK GLASS",
    tagline: "A real shell in a browser tab, on YOUR server — behind every lock you own.",
    description:
      "ttyd puts a genuine terminal in a web page: open the URL, sign in, and you are at a shell prompt on your own machine, from any browser — a phone in an airport, a borrowed laptop, a tablet on the couch. That is enormously convenient and enormously dangerous in exactly the same measure: a web terminal is a door into your server with a password for a key, published on the internet. So this blueprint's real product is the safety architecture around it: ttyd bound to localhost only, its own login on top of your reverse proxy's HTTPS and authentication, one client at a time, and a plain instruction to keep it on your VPN or an IP allowlist if you possibly can. The honest framing, up front: SSH is usually the better tool — key-based, battle-tested, no web surface at all. BREAK GLASS is for the moments when a browser is all you have. Build it like the emergency exit it is: present, alarmed, and never the front door. If you want to learn the shell itself first, the Practice Terminal (COMMAND POST) in the toolbox is the same command set with nothing at stake.",
    category: "Homelab",
    license: "MIT (ttyd — Copyright (c) 2016-2026 Shuanglei Tao, verified from the project repository)",
    resources: {
      ram: "A few MB — ttyd itself is a featherweight; the shell session is the cost",
      disk: "Under 100 MB for the container image",
      monthly: "$0 — it rides on a server you already run",
    },
    compose:
`# BREAK GLASS — ttyd web terminal
# READ THIS BEFORE YOU START IT: this compose binds ttyd to 127.0.0.1
# ONLY. The terminal is reachable solely through a reverse proxy on the
# same host (step 5) or an SSH tunnel. Do not change the binding to
# 7681:7681 and publish it — a naked public web terminal is how servers
# get owned. Replace the credential before the first start.
services:
  ttyd:
    image: tsl0922/ttyd:latest
    restart: unless-stopped
    # ttyd is READ-ONLY by default; --writable is what makes it a real
    # shell. --check-origin refuses websocket connections from other
    # sites. --max-clients 1 means one operator at a time.
    command: >
      ttyd --writable --check-origin --max-clients 1
      --credential lou:replace-this-with-a-long-random-password
      bash
    ports:
      - "127.0.0.1:7681:7681"
`,
    coolify:
      "In Coolify: deploy the Compose file, but do NOT keep the 127.0.0.1 port binding — Coolify's own proxy has to reach the service, so remove the ports block and instead attach a domain (for example shell.example.com) to the ttyd service in the Coolify UI and let its proxy terminate HTTPS. The ttyd credential stays in the command (move it into a Coolify environment variable and reference it if your setup allows). Then treat the Coolify domain like the proxy door in step 5: it should be the ONLY door, it must be HTTPS, and it deserves an IP allowlist or VPN-only access in your firewall on top of ttyd's own login. If your Coolify is itself public, understand that your terminal's public face is now that domain — weigh the VPN route in the caveats before you ship it.",
    steps: [
      "Read the caveats first — all of them. You are about to publish a login screen whose prize is a root-adjacent shell on your server. The locks in this guide are not decoration; they are the recipe.",
      "Decide which shell you actually need. This compose gives you a shell INSIDE a throwaway container — good for a utility box and for learning, useless for administering the host. For host administration, install ttyd on the host itself instead (a static binary from the project's releases page, or your distro's package), run it as your normal user under systemd with the same flags from the compose command, still bound to localhost — and apply every remaining step identically. Never 'fix' the container version by mounting the host's / or the Docker socket into it; that hands the web page the whole machine with extra steps.",
      "Set the credential: replace lou:replace-this-with-a-long-random-password in the command with your own username and a long generated password (a four-word passphrase from your password manager is ideal). This password is a server key now — vault it, never reuse it, and never commit the edited compose file to a public repo.",
      "Start it bound to localhost and PROVE the binding: docker compose up -d, then curl http://127.0.0.1:7681 from the server should answer with ttyd's page. Then try http://YOUR-SERVER-PUBLIC-IP:7681 from elsewhere — it must NOT answer. If it does, a firewall or an earlier edit is exposing it; stop and fix that before continuing.",
      "Put the reverse proxy in front, with HTTPS, as the only public door. A minimal Caddy example: shell.example.com { reverse_proxy 127.0.0.1:7681 } — Caddy fetches a certificate automatically. Strongly preferred on top of that: restrict the proxy site to your VPN's address range or your home IP (Caddy's @remote_ip matcher, or your firewall), so the login page is not even visible to the open internet. Two locks minimum: proxy HTTPS plus ttyd's own login; three is better.",
      "Add the burglar alarm: install fail2ban on the host and point a jail at your proxy's access log (repeated 401s on the shell domain = ban), or enable your proxy's rate limiting for that site. Then test the whole path from your phone: open the URL, sign in, run ls, and confirm the shell answers. That phone test is the entire point of the exercise.",
      "Write down the off switch somewhere you will find it at 2 a.m.: docker compose down (or systemctl stop ttyd) closes the door completely. When you stop needing browser access for a while, use it — an emergency exit you can close is better than one that stands open out of habit. Update the image monthly with docker compose pull && docker compose up -d, alongside your other stacks.",
    ],
    caveats: [
      "A NAKED PUBLIC WEB TERMINAL IS HOW SERVERS GET OWNED. If this page teaches one sentence, it is that one. Port 7681 published to the internet with a password as its only defense will be found by scanners within hours and worked on, patiently, forever. Localhost binding plus a proxied, HTTPS, preferably VPN- or allowlist-gated door is not the paranoid version of this recipe — it IS the recipe.",
      "SSH is usually the better tool, and this blueprint says so on purpose: key-based authentication, no web attack surface, and every client already has it. BREAK GLASS earns its place for the specific moments SSH is unavailable — a locked-down work machine, a phone, a borrowed laptop. If you have SSH, prefer SSH.",
      "ttyd is read-only by default for a reason. The --writable flag in this compose is a deliberate choice, made loudly: a read-only terminal is a museum exhibit, but the moment you add --writable, the login password becomes a write key to the machine. Set it like one.",
      "Basic auth is one lock, and browsers are sloppy with it (credentials linger in the tab's session). Pair it with the proxy layer — HTTPS always, an allowlist or VPN where possible — and close the tab when you are done. Never open this page on a machine you do not control, and never through a link someone sent you.",
      "The container shell is not the host shell. The compose version opens a prompt inside a small container with nothing in it; that is a feature for learning and light work. Administering the host means the host install in step 2 — not a container with the host's filesystem mounted in, which is the worst of both worlds.",
      "One client at a time is set on purpose (--max-clients 1). If a session is already open when you connect, that is worth a hard look before you assume it was you.",
    ],
  },,
  {
    slug: "wazuh-watchtower",
    name: "Wazuh — A Watchtower Over Your Own Servers",
    codename: "THE WATCHTOWER",
    tagline: "Real security monitoring — log analysis, file-integrity watching, intrusion alerts — for machines you own, run by you.",
    description:
      "Wazuh is the open-source security monitoring platform descended from OSSEC: lightweight agents on your machines stream logs, file changes, and system events to a central manager that correlates them against thousands of rules and raises alerts that mean something. It watches for brute-force storms, files changing that should never change, rootkits' favorite tricks, vulnerable software inventories, and compliance drift (PCI, HIPAA, GDPR checks are built in). This is the defensive half of security work — the blue team's bench — and it only ever watches systems whose owners pointed it at them: yours. A single-node deployment (manager, indexer, and dashboard in one compose) is the honest starting shape for a home lab or a small fleet; the platform scales to thousands of agents from there, but the blueprint doesn't pretend a weekend box is an enterprise SIEM.",
    category: "Security",
    license: "GPL-2.0 (Wazuh — manager, indexer tooling, dashboard, and agent; verified in the project's LICENSE). OpenSearch, its search engine, is Apache-2.0.",
    resources: {
      ram: "8 GB comfortable for a single node watching a small fleet; 4 GB is the floor and the indexer will let you know it is unhappy",
      disk: "50 GB to start — alerts and indices grow with your fleet and your retention; 100 GB+ if you keep a year",
      monthly: "A $24–48/mo VPS class if it stands alone; $0 of room if you already run a serious home server",
    },
    compose:
`# THE WATCHTOWER — Wazuh single-node (manager + indexer + dashboard)
# Modeled on the official wazuh-docker single-node deployment.
# BEFORE the first start, generate the indexer certificates with the
# certs generator (see the guide, step 2) — the stack will not boot
# without them, by design.
services:
  wazuh.manager:
    image: wazuh/wazuh-manager:4.9.2
    hostname: wazuh.manager
    restart: unless-stopped
    environment:
      - INDEXER_URL=https://wazuh.indexer:9200
      - INDEXER_USERNAME=admin
      - INDEXER_PASSWORD=change-me-indexer-password
      - FILEBEAT_SSL_VERIFICATION_MODE=full
      - SSL_CERTIFICATE_AUTHORITIES=/etc/ssl/root-ca.pem
      - SSL_CERTIFICATE=/etc/ssl/filebeat.pem
      - SSL_KEY=/etc/ssl/filebeat.key
    ports:
      - "1514:1514"   # agent enrollment/events — your machines only; firewall it
      - "1515:1515"   # agent registration — close after enrollment if you like
      - "514:514/udp" # syslog intake (optional)
      - "55000:55000" # Wazuh API — keep behind your VPN/firewall
    volumes:
      - wazuh_api_configuration:/var/ossec/api/configuration
      - wazuh_etc:/var/ossec/etc
      - wazuh_logs:/var/ossec/logs
      - wazuh_queue:/var/ossec/queue
      - wazuh_var_multigroups:/var/ossec/var/multigroups
      - wazuh_integrations:/var/ossec/integrations
      - wazuh_active_response:/var/ossec/active-response/bin
      - wazuh_agentless:/var/ossec/agentless
      - wazuh_wodles:/var/ossec/wodles
      - ./config/wazuh_indexer_ssl_certs/root-ca-manager.pem:/etc/ssl/root-ca.pem
      - ./config/wazuh_indexer_ssl_certs/wazuh-manager.pem:/etc/ssl/filebeat.pem
      - ./config/wazuh_indexer_ssl_certs/wazuh-manager-key.pem:/etc/ssl/filebeat.key
  wazuh.indexer:
    image: wazuh/wazuh-indexer:4.9.2
    hostname: wazuh.indexer
    restart: unless-stopped
    environment:
      - "OPENSEARCH_JAVA_OPTS=-Xms1g -Xmx1g"
    ulimits:
      memlock: { soft: -1, hard: -1 }
      nofile: { soft: 65536, hard: 65536 }
    volumes:
      - wazuh-indexer-data:/var/lib/wazuh-indexer
      - ./config/wazuh_indexer_ssl_certs/root-ca.pem:/usr/share/wazuh-indexer/certs/root-ca.pem
      - ./config/wazuh_indexer_ssl_certs/wazuh.indexer-key.pem:/usr/share/wazuh-indexer/certs/wazuh.indexer.key
      - ./config/wazuh_indexer_ssl_certs/wazuh.indexer.pem:/usr/share/wazuh-indexer/certs/wazuh.indexer.pem
      - ./config/wazuh_indexer_ssl_certs/admin.pem:/usr/share/wazuh-indexer/certs/admin.pem
      - ./config/wazuh_indexer_ssl_certs/admin-key.pem:/usr/share/wazuh-indexer/certs/admin.key
  wazuh.dashboard:
    image: wazuh/wazuh-dashboard:4.9.2
    hostname: wazuh.dashboard
    restart: unless-stopped
    ports:
      - "443:5601"    # put this behind your reverse proxy / VPN — see the guide
    environment:
      - INDEXER_USERNAME=admin
      - INDEXER_PASSWORD=change-me-indexer-password
      - WAZUH_API_URL=https://wazuh.manager
      - DASHBOARD_USERNAME=kibanaserver
      - DASHBOARD_PASSWORD=change-me-dashboard-password
      - API_USERNAME=wazuh-wui
      - API_PASSWORD=change-me-api-password
    volumes:
      - ./config/wazuh_indexer_ssl_certs/wazuh.dashboard.pem:/usr/share/wazuh-dashboard/certs/wazuh-dashboard.pem
      - ./config/wazuh_indexer_ssl_certs/wazuh.dashboard-key.pem:/usr/share/wazuh-dashboard/certs/wazuh-dashboard.key
      - ./config/wazuh_indexer_ssl_certs/root-ca.pem:/usr/share/wazuh-dashboard/certs/root-ca.pem
    depends_on:
      - wazuh.indexer
volumes:
  wazuh_api_configuration:
  wazuh_etc:
  wazuh_logs:
  wazuh_queue:
  wazuh_var_multigroups:
  wazuh_integrations:
  wazuh_active_response:
  wazuh_agentless:
  wazuh_wodles:
  wazuh-indexer-data:
`,
    coolify: "Partial fit, honestly: Coolify can run the compose, but Wazuh's certificate-generation step and its many named volumes make it happier as a plain docker compose deployment on the host (or a dedicated small VM). If you do run it under Coolify, treat it as compose-only — no one-click magic — and keep the dashboard service off any public domain; route it through your VPN instead.",
    steps: [
      "Know whose machines these are — say it out loud before you deploy: THE WATCHTOWER watches systems you own or are explicitly hired to defend. Agents report everything to the manager; installing one on a machine that isn't yours to monitor isn't 'security work,' it's surveillance, and this blueprint is not for that. Within your own fleet, it is the single highest-value defensive tool on this page.",
      "Generate the certificates first: clone the official wazuh-docker repository (github.com/wazuh/wazuh-docker), and in its single-node directory run the certs generator once — docker compose -f generate-indexer-certs.yml run --rm generator. It mints the root CA and per-service certificates into config/wazuh_indexer_ssl_certs/. Copy that config folder beside this compose file.",
      "Set real passwords everywhere the compose says change-me (indexer admin, dashboard, API) — generate them with the Password Generator in the toolbox and vault them in your password manager. The indexer password must match in all three services, character for character.",
      "Start the stack (docker compose up -d) and give the indexer a few minutes to elect itself and load. The dashboard answers on https://your-host/ — the first login is admin / the indexer password you set (the dashboard's own factory defaults, admin/SecretPassword, apply only until you wire your generated certs and passwords; change anything still standing at a default before you enroll a single agent).",
      "Enroll your first agent — your own laptop or a test VM: install the Wazuh agent package for its OS, point it at the manager's address (port 1514/1515), register it in the dashboard (Agents → Deploy new agent gives you the exact commands), and start it. Within a minute the dashboard should show it active, its OS, and its software inventory.",
      "Read your first alerts like an analyst: the Security Events view will already have opinions — failed logins, sudo use, file changes. Tune before you expand: the rules are good out of the box, but every environment has a noisy neighbor (a backup job that looks like tampering, a cron that smells like a brute force). Mark the known-benign, keep the rest loud.",
      "Turn on file-integrity monitoring for the directories that matter (/etc, your web roots, your SSH keys' neighborhood) and vulnerability detection (it cross-references installed packages against CVE feeds). These two modules are why the Watchtower earns its disk: 'what changed' and 'what's exposed' are the two questions every incident starts with.",
      "Back up the wazuh_etc and wazuh-indexer-data volumes with your server backups, and write down where the root CA lives. Losing the indexer is losing your alert history; losing the manager config is re-enrolling every agent. Boring backups are what make the exciting alerts trustworthy.",
    ],
    caveats: [
      "The indexer is a genuine RAM eater — it is OpenSearch under the hood. On a 4 GB box it will run, sullenly, and swap itself sad under load. 8 GB is the honest recommendation for anything beyond a two-machine experiment.",
      "Alert fatigue is the real enemy, not intruders: an untuned Wazuh cries wolf hundreds of times a day and teaches you to ignore it, which is worse than no monitoring. Budget an hour in week one for tuning; the goal is a dashboard whose red rows always deserve your attention.",
      "The dashboard is a map of your entire fleet's weaknesses — file changes, vulnerable packages, failed logins, all in one place. Never expose it to the public internet. VPN or an authenticated reverse proxy, full stop.",
      "GPL-2.0 means the code is yours to run, study, and modify — and if you ever redistribute a modified Wazuh, the same freedoms travel with it. Running it unmodified, as this blueprint does, asks nothing of you but the authorization rule in step 1.",
      "Wazuh watches; it does not fix. An alert about a vulnerable package is the beginning of patching work, not the end of it. Pair the Watchtower with a patching habit or it becomes a very elegant way to watch yourself get owned in high definition.",
    ],
  },
  {
    slug: "greenbone-floodlight",
    name: "Greenbone Community Edition — Vulnerability Scanning for Your Own Network",
    codename: "THE FLOODLIGHT",
    tagline: "The OpenVAS lineage, self-hosted: authenticated, feed-backed vulnerability scans of the network you own — and only that network.",
    description:
      "Greenbone Community Edition is the open-source continuation of OpenVAS — the vulnerability scanner born when Nessus went proprietary in 2005. It probes your systems the way an attacker with a checklist would: thousands of continuously updated vulnerability tests (the Community Feed) run against your hosts, checking for known CVEs, dangerous configurations, default credentials, expired certificates, and services that should not be where they are. Results come back as a prioritized, plain-language report an analyst can act on. This is the one blueprint in the Security stacks that actively touches other machines — which is exactly why it exists as a recipe you run on your own infrastructure, pointed at your own address space, under the authorization rule printed in step 1 and repeated in the caveats. lousuper.dev never scans anything; this software, in your hands, on your network, is a professional instrument.",
    category: "Security",
    license: "Copyleft, per component, verified from source: OpenVAS Scanner GPL-2.0 (C core GPL-2.0-only, Rust components GPL-2.0-or-later); gvmd (the manager) and GSA (the web UI) AGPL-3.0-or-later; gvm-libs GPL-2.0-or-later. Running the stack unmodified, as this blueprint does, is exactly the use those licenses bless.",
    resources: {
      ram: "4 GB floor, 8 GB comfortable — scans are bursty and the feed sync is hungry",
      disk: "20 GB to start; the Community Feed alone is several GB and scan results accumulate — 40 GB is a relaxed fit",
      monthly: "A $12–24/mo VPS class if it stands alone (put it INSIDE the network it scans — a scanner belongs on the LAN, not across the internet from it)",
    },
    compose:
`# THE FLOODLIGHT — Greenbone Community Edition (OpenVAS lineage)
# The official community containers, from Greenbone's own registry.
# The vulnerability feed services download several GB on first run —
# that is normal, and step 3 of the guide is mostly patience.
services:
  vulnerability-tests:
    image: registry.community.greenbone.net/community/vulnerability-tests
    environment:
      STORAGE_PATH: /var/lib/openvas/22.04/vt-data/nasl
    volumes:
      - vt_data_vol:/mnt
  notus-data:
    image: registry.community.greenbone.net/community/notus-data
    volumes:
      - notus_data_vol:/mnt
  scap-data:
    image: registry.community.greenbone.net/community/scap-data
    volumes:
      - scap_data_vol:/mnt
  cert-bund-data:
    image: registry.community.greenbone.net/community/cert-bund-data
    volumes:
      - cert_data_vol:/mnt
  dfn-cert-data:
    image: registry.community.greenbone.net/community/dfn-cert-data
    volumes:
      - cert_data_vol:/mnt
    depends_on:
      - cert-bund-data
  data-objects:
    image: registry.community.greenbone.net/community/data-objects
    volumes:
      - data_objects_vol:/mnt
  report-formats:
    image: registry.community.greenbone.net/community/report-formats
    volumes:
      - data_objects_vol:/mnt
    depends_on:
      - data-objects
  gpg-data:
    image: registry.community.greenbone.net/community/gpg-data
    volumes:
      - gpg_data_vol:/mnt
  redis-server:
    image: registry.community.greenbone.net/community/redis-server
    restart: unless-stopped
    volumes:
      - redis_socket_vol:/run/redis/
  pg-gvm:
    image: registry.community.greenbone.net/community/pg-gvm:stable
    restart: unless-stopped
    environment:
      POSTGRES_USER: gvm
      POSTGRES_PASSWORD: change-me-database-password
      POSTGRES_DB: gvmd
    volumes:
      - psql_data_vol:/var/lib/postgresql
      - psql_socket_vol:/var/run/postgresql
  gvmd:
    image: registry.community.greenbone.net/community/gvmd:stable
    restart: unless-stopped
    environment:
      GVMD_POSTGRESQL_URI: postgresql://gvm:change-me-database-password@pg-gvm:5432/gvmd
    volumes:
      - gvmd_data_vol:/var/lib/gvm
      - scap_data_vol:/var/lib/gvm/scap-data
      - cert_data_vol:/var/lib/gvm/cert-data
      - data_objects_vol:/var/lib/gvm/data-objects/gvmd/22.04
      - gvmd_socket_vol:/run/gvmd
      - psql_data_vol:/var/lib/postgresql
      - psql_socket_vol:/var/run/postgresql
    depends_on:
      - pg-gvm
  ospd-openvas:
    image: registry.community.greenbone.net/community/ospd-openvas:stable
    restart: unless-stopped
    hostname: ospd-openvas.local
    cap_add:
      - NET_ADMIN
      - NET_RAW
    volumes:
      - vt_data_vol:/var/lib/openvas/plugins
      - notus_data_vol:/var/lib/notus
      - redis_socket_vol:/run/redis/
      - openvas_data_vol:/etc/openvas
      - ospd_socket_vol:/run/ospd
    depends_on:
      - redis-server
      - vulnerability-tests
      - notus-data
  openvas-scanner:
    image: registry.community.greenbone.net/community/openvas-scanner:stable
    restart: unless-stopped
    volumes:
      - vt_data_vol:/var/lib/openvas/plugins
      - notus_data_vol:/var/lib/notus
      - redis_socket_vol:/run/redis/
      - openvas_data_vol:/etc/openvas
      - ospd_socket_vol:/run/ospd
    depends_on:
      - redis-server
  gsa:
    image: registry.community.greenbone.net/community/gsa:stable
    restart: unless-stopped
    ports:
      - "9392:80"   # the web UI — reverse-proxy it with TLS, or keep it LAN-only
    volumes:
      - gvmd_socket_vol:/run/gvmd
    depends_on:
      - gvmd
volumes:
  vt_data_vol:
  notus_data_vol:
  scap_data_vol:
  cert_data_vol:
  data_objects_vol:
  gpg_data_vol:
  redis_socket_vol:
  psql_data_vol:
  psql_socket_vol:
  gvmd_data_vol:
  openvas_data_vol:
  ospd_socket_vol:
  gvmd_socket_vol:
`,
    coolify: "Workable but not the happiest fit: the feed-sync one-shot services and the scanner's NET_RAW capability are things Coolify's one-click layer doesn't model. Run it as a plain docker compose deployment on a host inside your network (Coolify can still manage the rest of that box). The scanner must sit on the network it scans — deploying it to a distant cloud VPS to scan your home LAN is backwards and mostly futile behind NAT.",
    steps: [
      "THE AUTHORIZATION RULE, printed first because everything else is plumbing: scan only systems you own, or systems whose owner has hired you — in writing — to test them. A vulnerability scan is indistinguishable from an attack to the receiving network and to the law in many places. Your own LAN, your own servers, your clients' contracted scopes: yes. A neighbor's network, your employer's without a ticket, a stranger's anything: never. If you cannot name the owner and your permission, do not press start.",
      "Stand it up inside the network it will scan: save the compose, set a real database password (change-me-database-password appears twice — match them), and docker compose up -d. The data services will spend their first run downloading the Community Feed — several gigabytes of vulnerability tests. Let them finish; a scanner with an empty feed is a flashlight with no batteries.",
      "Create your administrator: docker compose exec gvmd gvmd --create-user=admin --password='a-long-generated-password' — then open the web UI (https via your reverse proxy, or http://host:9392 on the LAN only) and sign in. Change anything still at a default and vault the credentials.",
      "Prove it on yourself first: create a target containing exactly one host — the machine you're sitting at, or the scanner host itself — and run the 'Full and fast' scan config against it. Read the report end to end. You will learn the interface, the severity language, and probably one true thing about your own setup. This is the correct first scan, always.",
      "Widen carefully, one subnet at a time: add your LAN in pieces, scan at a gentle pace (the default configs are fine; avoid 'Full and very deep' against fragile things like printers, cameras, and ancient IoT, which can fall over when poked — see the caveats), and schedule scans for hours when a knocked-over gadget won't ruin anyone's evening.",
      "Work the report like a professional: sort by severity, but fix by exposure — a medium on an internet-facing service outranks a high on an air-gapped test box. Every finding names the CVE or misconfiguration and the fix. Verify before you panic (scanners flag possibilities; a banner is not a breach) and re-scan after fixing to prove the finding closed.",
      "Put it on a rhythm: feeds update continuously — pull fresh containers and re-sync weekly (the compose's data services make this a pull-and-restart), scan your estate monthly, and keep the reports. A vulnerability practice is a calendar habit with a tool attached, not a tool with a calendar attached.",
      "Back up pg-gvm's data and the gvmd volume with your server backups: your scan history is your evidence of diligence — for clients, for insurers, and for the post-incident question 'when did we know?'",
    ],
    caveats: [
      "The authorization rule bears repeating in the fine print: unauthorized scanning can be a crime (computer-misuse laws are broad), will get your IP reported, and can knock over the target. Professionals scan contracted scope, keep the paperwork, and can prove both. This blueprint trusts you to be one.",
      "Scans are load, and old gear is fragile: printers, IP cameras, smart plugs, and elderly NAS boxes have a documented habit of rebooting, hanging, or printing garbage mid-scan. Inventory first, exempt the fragile, and scan gently — a vulnerability program that causes outages becomes the incident it was hired to prevent.",
      "The Community Feed is excellent and it is not the Enterprise Feed: Greenbone's paid feed adds tests and faster coverage. For a home lab and small-business estate the Community Feed is genuinely sufficient; for client work with contractual teeth, know which one produced your report and say so in it.",
      "A finding is a hypothesis with good evidence, not a verdict: version banners lie, backported patches confuse version checks, and compensating controls exist. Authenticated scans (giving the scanner a login so it can check from inside) cut false positives dramatically — use them on your own machines, where you hold the keys.",
      "The web UI is a catalog of everything soft on your network — treat it like the Watchtower's dashboard: never public. LAN or VPN only, strong password, and the database password you set is part of the crown jewels too.",
      "License honesty, in one breath: the scanner core is GPL-2.0 and the manager/UI are AGPL-3.0-or-later, which for running the stack unmodified on your own infrastructure asks exactly one thing of you — nothing. Redistribute modified versions and the licenses have more to say; the texts ship with the code.",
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
