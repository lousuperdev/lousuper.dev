// Keyword intelligence — the alias dictionary.
//
// People search by the words they already know: generic task words
// ("spreadsheet", "invoice", "resume") and the names of the proprietary
// products they used before ("excel", "photoshop", "zoom"). This map lets
// search answer those words with OUR apps.
//
// LEGAL LINE — absolute: competitor names live ONLY in this file, as
// invisible match keywords. They are never rendered, never shown in a
// result, and never presented as our product. Every surface displays our
// own names and codenames only.
//
// The loop closes with search intelligence (lib/searchStats.ts): queries
// that match nothing — or almost nothing — are exactly this dictionary's
// gap list. The morning digest at /search-intel shows which typed terms
// came up empty; growing this map is how those gaps close.

/** Tool slug → invisible match keywords (generic terms + incumbent names). */
export const TOOL_ALIASES: Record<string, string[]> = {
  "curl-converter": ["curlconverter", "curl to code", "curl to javascript", "convert curl"],
  "ai-crawler-control": ["robots.txt", "robots txt generator", "block ai bots", "gptbot", "ai robots"],
  "secret-scrubber": ["redact", "redactor", "remove secrets", "scrub text", "sanitize log"],
  "csv-explorer": ["excel", "microsoft excel", "spreadsheet", "spreadsheets", "xlsx", "xls", "google sheets", "sheets", "numbers", "libreoffice calc", "openoffice calc"],
  "json-csv-converter": ["excel", "spreadsheet", "xlsx", "google sheets"],
  "image-compressor": ["tinypng", "squoosh", "photoshop", "image optimizer"],
  "image-format-converter": ["photoshop", "convertio", "image converter"],
  "watermarker": ["photoshop", "watermarkly", "canva"],
  "blur-redact": ["photoshop", "redact photo", "blur photo"],
  "meme-maker": ["imgflip", "canva", "meme generator"],
  "social-card-maker": ["canva", "powerpoint", "slides", "presentation", "og image"],
  "comp-card-maker": ["canva"],
  "poster-tiler": ["powerpoint", "poster maker", "rasterbator"],
  "ats-resume-checker": ["resume", "cv", "curriculum vitae", "jobscan", "resume checker", "ats"],
  "invoice-generator": ["invoice", "invoicing", "billing", "quickbooks", "freshbooks", "wave invoice"],
  "receipt-maker": ["invoice", "receipt generator"],
  "get-paid-kit": ["invoice", "freelance contract", "bonsai", "honeybook", "scope of work", "sow"],
  "audiogram-maker": ["podcast", "podcasting", "headliner", "audiogram"],
  "subtitle-studio": ["podcast", "captions", "subtitles", "veed", "kapwing"],
  "subtitle-converter": ["subtitles", "captions", "srt", "vtt"],
  "extract-audio": ["podcast", "rip audio", "video to mp3"],
  "video-trimmer": ["capcut", "kapwing", "video editor", "trim video"],
  "platform-resizer": ["capcut", "kapwing", "tiktok", "reels", "shorts"],
  "thumbnail-previewer": ["youtube", "thumbnail", "thumbnail tester"],
  "video-compressor": ["handbrake", "compress video", "shrink video", "discord video"],
  "gif-maker": ["ezgif", "gif maker", "video to gif"],
  "merge-pdf": ["ilovepdf", "smallpdf", "merge pdf", "combine pdf", "adobe acrobat"],
  "split-pdf": ["ilovepdf", "smallpdf", "split pdf", "adobe acrobat"],
  "compress-pdf": ["ilovepdf", "smallpdf", "compress pdf", "shrink pdf"],
  "rotate-pdf": ["ilovepdf", "smallpdf", "rotate pdf"],
  "images-to-pdf": ["ilovepdf", "smallpdf", "jpg to pdf", "images to pdf"],
  "pdf-to-images": ["ilovepdf", "smallpdf", "pdf to jpg", "pdf to image"],
  "markdown-editor": ["word", "microsoft word", "google docs", "notion", "evernote", "docs", "word processor", "document editor"],
  "word-counter": ["grammarly", "word count", "character count"],
  "readability-reader": ["grammarly", "hemingway", "readability"],
  "password-generator": ["lastpass", "1password", "bitwarden", "password manager", "generate password"],
  "zero-knowledge-vault": ["bitwarden send", "password manager", "encrypt note", "secret note"],
  "password-strength": ["password checker", "how strong is my password"],
  "file-handoff": ["wetransfer", "airdrop", "send files", "file sharing", "snapdrop", "pairdrop"],
  "marketplace-fee-calculator": ["etsy fees", "ebay fees", "seller fees", "erank", "marmalead", "etsy fee", "ebay final value fee", "amazon fees", "selling fees"],
  "profit-pricing-calculator": ["reseller calculator", "margin calculator", "profit margin", "etsy profit calculator", "ebay profit calculator", "pricing formula"],
  "etsy-title-tag-builder": ["etsy seo", "etsy tags", "erank", "marmalead", "etsy keywords", "etsy search"],
  "listing-csv-mapper": ["crosslist", "vendoo", "list perfectly", "cross listing", "shopify import", "move etsy to shopify"],
  "break-even-calculator": ["break even", "breakeven", "break even point"],
  "quote-estimate-builder": ["quote generator", "estimate template", "honeybook", "dubsado", "proposal"],
  "review-response-composer": ["review reply", "respond to negative review", "review response template"],
  "packing-slip-generator": ["packing slip", "packing slip template"],
  "tracking-detective": ["17track", "aftership", "track package", "tracking number", "parcel tracking", "route"],
  "usps-price-lookup": ["pirate ship", "stamps.com", "postage calculator", "usps rates", "shipping rates", "shippo"],
  "dim-weight-calculator": ["dimensional weight", "dim weight", "billable weight"],
  "freight-class-estimator": ["freight class", "nmfc", "ltl class", "density calculator", "freightquote"],
  "customs-helper": ["cn22", "cn23", "customs declaration", "customs form"],
  "transit-time-estimator": ["transit time", "ground transit map", "delivery estimate", "shipping time"],
  "margin-panic": ["seller game", "pricing game", "market game", "arcade game"],
  "stockroom-stacker": ["stacking game", "block game", "falling blocks", "warehouse game", "arcade game"],
  "internet-radio": ["spotify", "tunein", "radio", "pandora"],
  "music-vaults": ["spotify", "archive.org", "free music"],
  "your-shelf": ["spotify", "plex", "vlc", "music player", "navidrome"],
  "typing-race": ["monkeytype", "typeracer", "typing test", "wpm"],
  "concierge": ["chatgpt", "ai assistant", "ask ai", "copilot", "gemini"],
  "screen-recorder": ["loom", "screen recorder", "record screen", "obs"],
  "voice-recorder": ["voice recorder", "vocaroo", "record audio", "dictaphone"],
  "speed-test": ["speedtest", "ookla", "fast.com", "internet speed"],
  "whats-my-ip": ["what is my ip", "my ip", "ip address", "ifconfig"],
  "email-health-check": ["mxtoolbox", "email deliverability", "spf checker", "dmarc checker", "dkim checker"],
  "compression-lab": ["winzip", "7zip", "winrar", "zip", "compression benchmark"],
  "set-packager": ["winzip", "7zip", "zip files", "bundle files"],
  "gitignore-generator": ["gitignore.io", "github", "gitignore"],
  "cron-builder": ["crontab.guru", "cron", "crontab"],
  "hash-generator": ["md5", "sha256", "checksum", "hash"],
  "subnet-calculator": ["subnet", "cidr", "ip calculator"],
  "compound-interest": ["compound interest", "investing", "savings calculator"],
  "mortgage-calculator": ["mortgage", "zillow", "home loan", "bankrate"],
  "tax-lot-helper": ["cointracker", "koinly", "crypto taxes", "capital gains"],
  "portfolio-tracker": ["coingecko", "coinbase", "crypto portfolio"],
  "collections": ["linktree", "bookmarks", "start page"],
  "qr-generator": ["qr code", "qr maker", "wifi qr"],
  "spin-the-wheel": ["wheel of names", "random picker", "spin wheel"],
  "team-picker": ["random teams", "team generator"],
  "sleep-cycle": ["sleepyti.me", "sleep calculator"],
  "golden-hour": ["photopills", "golden hour", "sunset time"],
  "depth-of-field": ["photopills", "dof calculator"],
  "heic-to-jpg": ["heic", "iphone photos", "heic converter"],
  "ocr-extractor": ["ocr", "image to text", "scan text"],
  "exif-viewer": ["exif", "photo metadata", "metadata viewer"],
  "metadata-scrubber": ["exif remover", "remove metadata", "scrub exif"],
  "color-converter": ["color picker", "hex to rgb", "color codes"],
  "palette-generator": ["coolors", "color palette", "colour scheme"],
  "contrast-checker": ["webaim", "contrast checker", "wcag", "accessibility"],
  "favicon-maker": ["favicon generator", "realfavicongenerator"],
  "regex-tester": ["regex101", "regex tester", "regular expression"],
  "jwt-decoder": ["jwt.io", "jwt decoder", "json web token"],
  "api-client": ["postman", "hoppscotch", "api tester", "rest client"],
  "sql-playground": ["db fiddle", "sql fiddle", "run sql"],
  "code-lab": ["stackblitz", "codesandbox", "replit", "online ide", "code editor"],
  "react-playground": ["codesandbox", "stackblitz", "playcode", "react playground"],
  "front-end-studio": ["codepen", "jsfiddle", "playcode"],
  "code-screenshot": ["carbon", "ray.so", "code image"],
  "internet-weather": ["downdetector", "is it down", "outage"],
  "dead-tools-museum": ["snake game", "nostalgia", "retro", "icq", "mirc"],
  "content-calendar": ["later", "planoly", "content planner", "social scheduler"],
  "creator-pricing": ["onlyfans calculator", "income calculator", "rate calculator"],
  "influencer-rate-calculator": ["influencer rates", "brand deal", "sponsorship pricing"],
  "media-kit-generator": ["media kit", "press kit", "beacons"],
  "error-code-universe": ["error codes", "obd2", "check engine", "troubleshoot"],
  "cottage-food-checker": ["cottage food", "bake sale", "home bakery laws"],
  "license-checker": ["business license", "do i need a license", "permits"],
  "have-your-say": ["regulations.gov", "public comment", "federal register"],
};

/** Stack slug → invisible match keywords. Stacks are apps too — the app
 *  drawer and the Command-K palette match these. */
export const STACK_ALIASES: Record<string, string[]> = {
  "the-office": ["excel", "word", "powerpoint", "spreadsheet", "microsoft office", "office 365", "google docs", "google drive", "dropbox", "office suite", "documents", "nextcloud", "onlyoffice"],
  "party-line": ["zoom", "discord", "whatsapp", "telegram", "slack", "video call", "chat server", "matrix", "teamspeak", "group chat"],
  "the-mirror": ["github", "gitlab", "bitbucket", "code backup", "git server", "forgejo"],
  "navidrome": ["spotify", "plex", "music server", "navidrome", "subsonic"],
  "pingvin-share": ["wetransfer", "dropbox", "file sharing", "send large files", "pingvin"],
  "private-file-delivery": ["wetransfer", "file sharing", "expiring links", "send files"],
  "btcpay-server": ["stripe", "paypal", "payments", "btcpay", "accept bitcoin", "checkout"],
  "sovereign-node": ["bitcoin node", "electrum server", "umbrel"],
  "mempool-explorer": ["mempool", "block explorer", "bitcoin explorer"],
  "lightning-node": ["lightning node", "lnd", "umbrel"],
  "mastodon": ["mastodon", "twitter", "social network", "fediverse"],
  "gotosocial": ["mastodon", "fediverse", "gotosocial"],
  "akkoma": ["mastodon", "akkoma", "fediverse"],
  "misskey": ["misskey", "mastodon", "fediverse"],
  "link-in-bio": ["linktree", "link in bio"],
  "umami-analytics": ["google analytics", "analytics", "plausible"],
  "uptime-kuma": ["uptimerobot", "uptime monitoring", "status page"],
  "creator-backup": ["backups", "3-2-1 backup", "restic"],
};

/** Does a query match this alias list? Mirrors searchTools' semantics:
 *  the query may be a substring of an alias ("excel" in "microsoft
 *  excel") or contain one ("open excel file" contains "excel"). */
export function aliasMatches(aliases: string[] | undefined, q: string): boolean {
  if (!aliases || !q) return false;
  return aliases.some((a) => a.includes(q) || q.includes(a));
}
