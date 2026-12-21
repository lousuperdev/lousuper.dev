// "Crypto without the casino" — the Crypto workshop's beginner guide track.
// Original, plain-English, education only: no hype, no price predictions,
// no financial advice, and every guide says so. Guides end at the shelf's
// tools — the FIELD GUIDE pattern: read, then go touch the thing safely.

export interface GuideSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  /** Guide 3's per-scam fields. */
  tell?: string;
  habit?: string;
  callout?: string;
}

export interface GuideDef {
  slug: string;
  title: string;
  intro: string;
  sections: GuideSection[];
  endLinks: { slug: string; label: string; blurb: string }[];
}

export const CRYPTO_GUIDES: GuideDef[] = [
  {
    slug: "what-a-coin-is",
    title: "What a Coin Actually Is",
    intro:
      "Strip away the tickers and the shouting and a 'coin' is a simple thing: an entry in a ledger that a network of computers agrees on. This guide explains the four kinds of entries you'll meet, and the one question that decides what any of them is worth.",
    sections: [
      {
        heading: "Start with the ledger",
        paragraphs: [
          "Bitcoin is a list. The list says who owns what, and thousands of computers around the world keep identical copies and argue — politely, in mathematics — about every new line. When you 'own bitcoin', no file sits on your computer. The list simply says an amount belongs to an address your keys control. Everything else in crypto is a variation on that one idea: a shared list nobody single-handedly edits.",
          "That is why there is no Bitcoin company to call, no password reset, and no undo button. The list is the product.",
        ],
      },
      {
        heading: "Coins: the ledger's own money",
        paragraphs: [
          "A coin is the native money of its own ledger. Bitcoin (BTC) belongs to the Bitcoin ledger; ether (ETH) belongs to Ethereum's. Coins pay the ledger's fees and are what its security budget is spent in. There are only ever a handful of ledgers that matter, and each has exactly one coin.",
        ],
      },
      {
        heading: "Tokens: entries inside somebody else's ledger",
        paragraphs: [
          "A token is an entry a program creates inside an existing ledger — most often Ethereum. Anyone can mint one in an afternoon, which is both the point and the problem. Some tokens represent something real (a claim, a membership, a game's currency). Most represent nothing but their own ticker. Creating a token costs almost nothing, so the existence of a token tells you almost nothing.",
        ],
        callout: "Rule of thumb: a coin is a ledger's money. A token is a row in a table somebody added to a ledger — ask who added it and what it claims to be.",
      },
      {
        heading: "NFTs: entries that are deliberately one-of-one",
        paragraphs: [
          "An NFT is a token whose entry is unique instead of interchangeable: not '5 units of X' but 'entry #4821, the only one'. That uniqueness is real; what it buys you is often misunderstood. The NFT usually points at an image or file stored somewhere else entirely — the token is the receipt, not the thing. Receipts can be collectible. They can also be receipts for a link that stops working.",
        ],
      },
      {
        heading: "Stablecoins: tokens that aim at a dollar",
        paragraphs: [
          "A stablecoin is a token designed to trade at exactly one dollar. The honest ones hold a dollar's worth of cash or treasury bills for every token and let auditors check. The fragile ones hold riskier assets, or — in the designs that have already blown up once — hold nothing but an algorithm and confidence. 'Stable' is a goal printed on the label, not a property of the code. Always ask: what, exactly, is behind this one?",
        ],
      },
      {
        heading: "So what makes any of it worth anything?",
        paragraphs: [
          "The same thing that makes anything worth anything: somebody else wanting it after you. Underneath the wanting, the durable drivers are few and unglamorous — a ledger people trust not to be rewritten, a supply schedule nobody can quietly inflate, and actual use (fees paid, collateral needed, a network people build on). Absent those, a price is just the current temperature of a crowd.",
          "Bitcoin's pitch is its supply: 21 million, ever, enforced by the ledger's rules and the crowd of computers that would reject a change. Whether that pitch deserves your money is a judgment this guide deliberately does not make. Understanding the machine is the job here; the casino is next door and we don't work there.",
        ],
      },
      {
        heading: "Market cap vs. price: the cheapest trick in the casino",
        paragraphs: [
          "A coin priced at $0.001 feels 'cheap' next to Bitcoin's tens of thousands. That feeling is the trick. Price per coin is meaningless without the number of coins: price × supply = market cap, the total the crowd is valuing the whole thing at.",
        ],
        bullets: [
          "Coin A: $0.001 each, 500 billion exist → market cap $500 million.",
          "Coin B: $50 each, 10 million exist → market cap $500 million.",
          "Same total value. For Coin A to reach $1, the crowd would have to value it at $500 billion — more than most of the market combined. 'It only has to go to a dollar' is the most expensive sentence in crypto.",
        ],
        callout: "A cheap coin is not a bargain coin. Divide by the supply before you feel anything at all.",
      },
    ],
    endLinks: [
      { slug: "sats-converter", label: "SMALL CHANGE — Sats Converter", blurb: "See how Bitcoin's own smallest unit makes 'cheap vs. expensive' dissolve: a dollar buys thousands of sats." },
      { slug: "dca-backtester", label: "SLOW DRIP — DCA Backtester", blurb: "Watch what slow, boring, regular buying would have done across real price history — math, not prophecy." },
    ],
  },
  {
    slug: "what-a-wallet-does",
    title: "What a Wallet Actually Does",
    intro:
      "The worst-named product in technology: a crypto wallet holds no coins. It holds keys. Understanding that one sentence — really understanding it — is most of staying safe in this world.",
    sections: [
      {
        heading: "The coins never move. The keys are the whole game.",
        paragraphs: [
          "Remember the ledger from the first guide: it lives on thousands of computers and it is where the coins 'are'. Your wallet is a keyring. A private key is a very large secret number; the ledger accepts instructions signed by it as coming from the owner. Whoever holds the key holds the coins — not metaphorically, mechanically. There is no name on an account to appeal to, no fraud department to reverse a signature.",
          "So a wallet app does three humble jobs: it keeps your keys, it shows you what the ledger says you own, and it builds signatures when you spend. That's all. Everything else is furniture.",
        ],
      },
      {
        heading: "Public and private: the mailbox picture",
        paragraphs: [
          "From your private key, math produces a public key, and from that, addresses — the things you hand out to get paid. The picture that works: an address is a mailbox anyone can drop letters into; the private key is the only key that opens it. Sharing the mailbox's location is safe. Sharing the key means anyone can empty it, forever, and the ledger will applaud the signature as valid.",
        ],
        bullets: [
          "Address (public): share freely. It's what SPELL CHECK validates and what watch-only tools read.",
          "Public key: share when asked by your own wallet software; harmless in itself.",
          "Private key / seed phrase: never typed into a website, never photographed, never shared. No exceptions, no 'support agent', no 'verification'.",
        ],
      },
      {
        heading: "The seed phrase: your entire wallet, in twelve words",
        paragraphs: [
          "Modern wallets compress your master key into a recovery phrase — usually 12 or 24 ordinary words, in order. Those words regenerate every key the wallet will ever make. They are not a password for the wallet; they ARE the wallet, in a form humans can write on paper. The app on your phone could burn tomorrow and the words alone would resurrect everything on a new device, in different software, on the other side of the planet.",
          "Which means: anyone who gets the words gets the wallet. Completely, permanently, and from anywhere. This is why the phrase lives on paper or stamped steel, offline, and why the next section is the most important paragraph in this whole track.",
        ],
      },
      {
        heading: "The house rule, now yours",
        paragraphs: [
          "Any website that asks for your seed phrase is stealing from you. Not 'might be'. Is. There is no legitimate verification, migration, validation, sync, unlock, or support procedure that needs it — the phrase exists precisely so that nothing and nobody ever has to ask. Legitimate software generates it on your device and shows it to you once, for you to write down; it never asks you to type it back into a web page.",
          "That is why nothing on this site will ever ask for one — the Crypto shelf was built with no field that could accept one. When you meet a page that has such a field, you have learned everything about that page. Close it.",
        ],
        callout: "Seed phrase = master key = the whole wallet. On paper, offline, never typed into anything with a URL bar.",
      },
      {
        heading: "Hot, cold, and custodial: three shapes of keyring",
        paragraphs: [
          "A hot wallet keeps keys on a connected device (phone, browser) — convenient, exposed. A cold wallet keeps them on a device that stays offline (hardware wallets, in THE SHORTLIST) — slower, far safer for real amounts. A custodial wallet means somebody else holds the keys: an exchange account is this. It feels like a bank and behaves like an IOU — fine for trading, and the coins are theirs in every way the ledger respects until you withdraw them to keys of your own.",
          "The usual grown-up arrangement: small spending money hot, real savings cold, exchange accounts treated as a shop counter you don't leave your wallet on.",
        ],
      },
    ],
    endLinks: [
      { slug: "practice-wallet", label: "PLAY MONEY — Practice Wallet", blurb: "Run the real mechanics — receive, send, fees, confirmations — on test networks with play money, where mistakes are free." },
      { slug: "wallet-directory", label: "THE SHORTLIST — Wallet Directory", blurb: "Real open-source wallets, hardware and software, with the criteria for choosing taught alongside." },
      { slug: "address-validator", label: "SPELL CHECK — Address Validator", blurb: "The public half of the keypair, checked by its checksum before you ever send." },
    ],
  },
  {
    slug: "the-ten-scams",
    title: "The Ten Scams",
    intro:
      "Crypto scams are not clever hacks. They are old confidence games wearing new nouns, and every one of them runs on the same fuel: a moment where you act before you think. Learn the ten shapes and you'll recognize the eleventh on sight. Each entry: how it works, the tell, and the one habit that defeats it.",
    sections: [
      {
        heading: "1. Pig butchering",
        paragraphs: [
          "A friendly stranger — a wrong-number text, a dating app, a comment thread — becomes a weeks-long conversation. Romance or friendship blooms. Eventually they mention, almost shyly, the crypto investing that's been going so well for them, and help you onto a polished platform where your balance climbs beautifully. Deposits work. Small withdrawals work. Then a large deposit lands, a 'tax' or 'unlock fee' appears, and the platform, the money, and the friend evaporate together. The name comes from fattening the pig before the slaughter: the patience is the weapon.",
        ],
        tell: "A relationship that steers, however gently, toward investing — and an investment platform a stranger chose for you.",
        habit: "Never invest through a platform, app, or link that arrived via a personal relationship. Ever. No exceptions for how real they felt.",
      },
      {
        heading: "2. Fake exchanges and apps",
        paragraphs: [
          "A slick exchange or wallet app — an ad, a search result, a link from the pig-butcher above — that looks exactly like the real thing. You deposit; the balance is fiction from the first digit. Withdrawals need 'fees' that are also just more deposits. App-store lookalikes slip through review regularly, and fake sites copy real brands pixel for pixel.",
        ],
        tell: "You found it through an ad, a message, or a search result instead of typing the address yourself — and it asks for a deposit before it asks for anything else.",
        habit: "Reach every financial service by typing its known address yourself (or from your own bookmark), and treat the first deposit to anything new as money already lost: small test, withdrawal test, then decide.",
      },
      {
        heading: "3. Wallet-drainer phishing",
        paragraphs: [
          "A page that apes a real service — an NFT mint, an airdrop claim, a 'wallet validation' — and asks you to connect your wallet and sign. One of the prompts is not a login; it's a signature that hands over your tokens or an unlimited permission to take them. The drain happens in seconds, and because you signed, the ledger considers it authorized.",
        ],
        tell: "Urgency plus a signature request you can't fully read. 'Verify', 'claim', and 'migrate' pages that appeared from a link are the classic costume.",
        habit: "Never sign what you can't read. Keep real funds in a wallet you don't connect to websites, and treat every signature prompt like a contract a stranger slid across a bar.",
      },
      {
        heading: "4. Rug pulls",
        paragraphs: [
          "A new token launches with a logo, a roadmap, and a crowd. The creators hold most of the supply (or a hidden switch in the code that lets them mint or freeze at will). When enough outside money has piled in, they sell everything or pull the liquidity out in one transaction. The price goes to zero in a block or two. The social accounts delete themselves by dinner.",
        ],
        tell: "Anonymous team, most supply in few wallets, code nobody independent has read, and a community where asking questions gets you banned.",
        habit: "If you can't answer 'who can print more of this, and who holds it now?' from public data, you don't own an investment — you own a ticket to someone else's exit.",
      },
      {
        heading: "5. Fake support agents",
        paragraphs: [
          "You post a problem publicly; within minutes a 'support agent' replies or messages you, avatar and all. They direct you to a form, a 'secure validation page', or a screen-share — and the form asks for your seed phrase or the session shares your screen while you type it. Real support for a self-custody wallet cannot exist: the company never had your keys, so it can never need them.",
        ],
        tell: "Support that finds YOU, moves fast, and needs a secret. Any request for a seed phrase, anywhere, from anyone — see the wallet guide; the rule has no exceptions.",
        habit: "Never accept support from an inbound message. Go to the company's real site yourself, and remember that no legitimate process on Earth requires your seed.",
      },
      {
        heading: "6. Celebrity giveaway scams",
        paragraphs: [
          "A livestream or post, apparently from a famous founder or exchange: 'send 1 BTC, receive 2 back — community celebration!' The stream is stolen footage with a new banner; the replies are bots; the address is a hole. Thousands of these run at any time because a trickle of people keep believing them.",
        ],
        tell: "Any 'double your money' offer. That is the entire tell. Nobody's growth strategy is giving away money to people who send money first.",
        habit: "Free money that requires sending money is not free and is not money. Close the tab; report the stream if the platform gives you the button.",
      },
      {
        heading: "7. Clipboard address-swappers",
        paragraphs: [
          "Malware (or a malicious browser extension) watches your clipboard. You copy a Bitcoin address; when you paste, a different address — the thief's — appears, often crafted to share the first and last few characters with yours so a casual glance passes it. You sign, and your payment goes to a stranger with no undo.",
        ],
        tell: "There is no tell at paste time — that's the horror of it. The tell is checking only the first four characters.",
        habit: "Verify the whole address, or at minimum the first six AND last six characters, against the source after pasting. SPELL CHECK validates the checksum — but a swapped address is valid too, just not yours. The comparison is the protection.",
      },
      {
        heading: "8. Fake airdrops",
        paragraphs: [
          "Tokens appear in your wallet you never bought, stamped with a tempting name and a website. Visiting the site (or trying to sell the tokens) leads to a drainer signature — or the token's contract itself is built so that interacting with it costs you. The airdrop is bait; your curiosity is the mechanism.",
        ],
        tell: "Free tokens from nowhere, advertising a website, that you never opted into.",
        habit: "Ignore unsolicited tokens entirely. Don't visit their sites, don't try to sell them, don't 'hide' them through any linked page. Doing nothing is the complete defense.",
      },
      {
        heading: "9. Pump groups",
        paragraphs: [
          "A chat group coordinates: at 19:00 sharp, everyone buys an obscure coin and recruits outsiders to buy after. What the announcement doesn't say: the organizers bought days ago, and the group's own buying is the price spike they sell into. The chart looks like a rocket for four minutes and a cliff for four months. Latecomers are not members; they are the product being sold.",
        ],
        tell: "Coordinated buying with a countdown, and a coin you couldn't have named yesterday.",
        habit: "If a trade requires strangers to arrive after you for it to work, you are not early — you are the inventory. Walk away from anything with a countdown.",
      },
      {
        heading: "10. Too-good APY schemes",
        paragraphs: [
          "A platform offers 40%, 200%, 2,000% annual yield, paid like clockwork — at first, and in its own token, and funded, on inspection, by the deposits of newer users. This is a Ponzi scheme with a yield dashboard. The token-denominated interest is the tell inside the tell: you're paid in something the platform prints, whose price holds only while new money arrives to buy it.",
        ],
        tell: "Yields far above boring market rates (real lending pays single digits), especially paid in the platform's own token, with bonuses for recruiting.",
        habit: "Ask 'who pays this, from what revenue?' until you get an answer a bank would accept. If the yield comes from growth, it's not yield — it's a queue, and you're standing in it.",
      },
      {
        heading: "The pattern underneath all ten",
        paragraphs: [
          "Every scam above needs the same two ingredients: speed and secrecy. It must happen now, and it must happen without you checking with anyone. So the master habit is boring and total: slow down, and verify through a channel you chose. Type the address yourself. Compare the whole string. Ask what pays the yield. Read before you sign. The ledger gives you no undo — which makes the pause before the click the most valuable feature in the entire system.",
        ],
      },
    ],
    endLinks: [
      { slug: "practice-wallet", label: "PLAY MONEY — Practice Wallet", blurb: "Build the pause-and-check reflexes with play money, where a mistake costs nothing but the lesson." },
      { slug: "address-validator", label: "SPELL CHECK — Address Validator", blurb: "Checksum-verify every address — then compare it, character for character, against where you copied it from." },
      { slug: "signature-verifier", label: "JOHN HANCOCK — Signature Verifier", blurb: "See what a signature actually proves — and how little it proves about the page asking for it." },
    ],
  },
  {
    slug: "how-people-lose-money",
    title: "How People Actually Lose Money",
    intro:
      "Set the scams aside and a quieter truth remains: most crypto losses need no thief. They are the ordinary mechanics of a volatile, fee-riddled, tax-relevant market doing exactly what it says on the tin — to people who hadn't read the tin. Education only; nothing here is financial advice.",
    sections: [
      {
        heading: "Volatility: the price of admission, charged daily",
        paragraphs: [
          "Bitcoin has repeatedly lost half its value or more, sometimes in weeks, and the smaller the asset the wilder the ride. This is not a malfunction; an asset with no cash flows, no buyer of last resort, and a fixed supply will price purely on crowd mood, and crowds are moody. The practical consequences are the losses: people buy after a euphoric run because it feels safe, sell in a panic because it feels unbearable, and convert a temporary swing into a permanent loss — twice, once in each direction.",
          "The only structural defenses are position size (never money whose loss changes your life) and time horizon (money you won't need during a winter that could last years). Anyone who tells you they can remove the volatility is selling the eleventh scam.",
        ],
      },
      {
        heading: "Leverage: borrowing a bigger cliff",
        paragraphs: [
          "Exchanges will happily lend you 10×, 50×, 100× your stake. Leverage multiplies outcomes symmetrically, then adds a trapdoor: the liquidation price. At 10× leverage, a 10% move against you doesn't cost 10% — it closes your position at zero, automatically, possibly in a one-minute spike that immediately reverses. Professional market makers harvest liquidation cascades for a living. The amateur's leverage account is, in aggregate, their orchard.",
        ],
        callout: "At 100× leverage, a 1% wobble — a normal Tuesday — ends the position. The math has no mercy setting.",
      },
      {
        heading: "Illiquidity: owning a price nobody will pay",
        paragraphs: [
          "A price on a screen is the last trade, not a standing offer for your whole stack. Small tokens and most NFTs trade so thinly that selling any real amount moves the price against you violently — or finds no buyer at any price. NFT losses specialize in this: the 'floor price' is the cheapest listed item, not a bid for yours, and collections routinely go from daily sales to none. If you can't name the buyer of last resort, assume there isn't one.",
        ],
      },
      {
        heading: "Fees: the small print that eats small accounts",
        paragraphs: [
          "The fee stack is longer than the brochure: exchange trading fees, spread (the quiet gap between buy and sell prices, often larger than the fee), deposit and withdrawal fees, and network fees that spike exactly when everyone rushes for the exit. A small account trading frequently can pay a double-digit percentage of itself per year to the plumbing. This is the house edge of the whole casino, collected from winners and losers alike.",
        ],
        bullets: [
          "Compare the sell price, not the buy price, when judging what a round trip costs.",
          "Frequent small trades are the fee machine's favorite meal.",
          "Network fees are per transaction, not per dollar — consolidation and patience are real savings.",
        ],
      },
      {
        heading: "Taxes: the sale you forgot was a sale",
        paragraphs: [
          "In the US and most similar systems, selling crypto — and also trading one coin for another, and spending it — is a taxable event: you owe tax on the gain between what you paid and what it was worth when it moved. People lose money here in the dumbest way available: a good year of trading, the proceeds reinvested or spent, and then a tax bill arrives for gains that no longer exist as cash. Records are the defense — every trade, with dates and prices, kept from day one. (This is mechanics, not tax advice; your situation wants a professional.)",
        ],
      },
      {
        heading: "Understand before you touch",
        paragraphs: [
          "None of the five mechanics above is hidden. All five are simply easy to ignore while a chart is going up. The two tools below exist to make the mechanics tangible before they're expensive: one reconstructs what your trades actually did (including the tax shape of them), the other lets you watch a slow strategy ride real historical storms without a dollar at risk. Read the tin. Then decide.",
        ],
      },
    ],
    endLinks: [
      { slug: "tax-lot-helper", label: "PAPER TRAIL — Tax-Lot Helper", blurb: "Feed it your exchange CSV and see your realized gains, FIFO and LIFO — the tax shape of your trading, computed on your device." },
      { slug: "dca-backtester", label: "SLOW DRIP — DCA Backtester", blurb: "Run a slow, regular buying plan across real price history — winters included — and see what the mechanics actually felt like." },
      { slug: "practice-wallet", label: "PLAY MONEY — Practice Wallet", blurb: "Fees, confirmations, and sends — rehearsed with play money first." },
    ],
  },
];

export function getGuide(slug: string): GuideDef | undefined {
  return CRYPTO_GUIDES.find((g) => g.slug === slug);
}
