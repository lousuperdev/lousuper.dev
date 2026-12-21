import { describe, it, expect } from "vitest";
import { load as loadYaml } from "js-yaml";
import {
  mortgagePayment,
  loanPayment,
  tipCalc,
  salaryConvert,
  compoundInterest,
  gpaCalc,
  ageCalc,
  sleepCycles,
  invoiceTotals,
  shuffle,
  makeTeams,
  rollDice,
  flipCoins,
  parsePageRanges,
} from "@/lib/tools/everyday";
import {
  printSize,
  pixelsForPrint,
  depthOfField,
  ndFilter,
  rule500,
  sunTimes,
  srtToVtt,
  vttToSrt,
  parseSrt,
  atempoChain,
  applyRenamePattern,
  gpsToDecimal,
} from "@/lib/tools/studio";
import {
  buildSamples,
  buildSample,
  compressionRatio,
  houseScore,
  rankResults,
  type BenchResult,
} from "@/lib/tools/compression";
import { chatCost, tierForUsers, chatCostTiers } from "@/lib/tools/chatcost";
import {
  detectExif,
  pricingProjection,
  buildDmcaLetter,
  calendarToCsv,
  calendarToIcs,
  logToCsv,
  uniqueMarkText,
  sanitizeFileName,
} from "@/lib/tools/afterdark";
import { outputMatches, STARTERS, startersFor } from "@/lib/tools/codelab";
import { STACKS } from "@/lib/stacks";
import { TOOLS } from "@/lib/registry";

describe("everyday calculators", () => {
  it("mortgage math matches the standard amortization result", () => {
    const r = mortgagePayment(300000, 6, 30);
    expect(r.monthlyPayment).toBeCloseTo(1798.65, 1);
    expect(r.payments).toBe(360);
    expect(r.totalInterest).toBeGreaterThan(300000);
    expect(loanPayment(300000, 6, 30).monthlyPayment).toBeCloseTo(r.monthlyPayment, 6);
  });
  it("handles a zero rate", () => {
    expect(mortgagePayment(12000, 0, 1).monthlyPayment).toBeCloseTo(1000, 6);
  });
  it("tip splits evenly", () => {
    const t = tipCalc(100, 20, 4);
    expect(t.tip).toBeCloseTo(20);
    expect(t.perPerson).toBeCloseTo(30);
  });
  it("salary converts hourly to annual", () => {
    const s = salaryConvert(25, "hourly", 40);
    expect(s.annual).toBeCloseTo(25 * 40 * 52);
    expect(s.hourly).toBeCloseTo(25);
  });
  it("compound interest grows with contributions", () => {
    const noContrib = compoundInterest(1000, 10, 10, 0);
    const withContrib = compoundInterest(1000, 10, 10, 100);
    expect(noContrib.finalBalance).toBeCloseTo(1000 * Math.pow(1 + 0.1 / 12, 120), -1);
    expect(withContrib.finalBalance).toBeGreaterThan(noContrib.finalBalance);
  });
  it("gpa is credit-weighted", () => {
    expect(gpaCalc([{ credits: 4, gradePoint: 4 }, { credits: 1, gradePoint: 2 }]).gpa).toBeCloseTo(3.6);
    expect(gpaCalc([]).gpa).toBe(0);
  });
  it("age counts years, months, days", () => {
    const a = ageCalc(new Date(2000, 0, 15), new Date(2025, 0, 14));
    expect(a.years).toBe(24);
    expect(a.totalDays).toBeGreaterThan(9000);
  });
  it("sleep cycles step back by 90 minutes plus fall-asleep time", () => {
    const out = sleepCycles("07:00", "wake");
    expect(out.length).toBeGreaterThanOrEqual(4);
    // best option (6 cycles) from a 07:00 wake time with 14 min to fall asleep
    expect(out[0].time).toBe("9:46 PM");
  });
  it("invoice totals apply tax and discount", () => {
    const t = invoiceTotals([{ description: "x", quantity: 2, unitPrice: 50 }], 10, 0);
    expect(t.subtotal).toBeCloseTo(100);
    expect(t.tax).toBeCloseTo(10);
    expect(t.total).toBeCloseTo(110);
  });
  it("shuffle/teams/dice/coins behave", () => {
    const names = ["a", "b", "c", "d", "e"];
    const teams = makeTeams(names, 2);
    expect(teams.flat().sort()).toEqual([...names].sort());
    expect(Math.abs(teams[0].length - teams[1].length)).toBeLessThanOrEqual(1);
    expect(shuffle(names)).toHaveLength(5);
    const rolls = rollDice(20, 6);
    expect(rolls.every((r) => r >= 1 && r <= 6)).toBe(true);
    const flips = flipCoins(10);
    expect(flips).toHaveLength(10);
  });
  it("parses page ranges", () => {
    expect(parsePageRanges("1-3,5", 10)).toEqual([0, 1, 2, 4]);
    expect(parsePageRanges("2, 2, 99", 5)).toEqual([1]);
    expect(parsePageRanges("", 5)).toEqual([]);
  });
});

describe("studio logic", () => {
  it("print size and reverse math agree", () => {
    expect(printSize(3000, 300)).toBeCloseTo(10);
    expect(pixelsForPrint(10, 300)).toBe(3000);
  });
  it("depth of field: hyperfocal focus gives far = Infinity", () => {
    const d = depthOfField(50, 8, 5, 0.029);
    expect(d.nearM).toBeLessThan(5);
    expect(d.farM).toBeGreaterThan(5);
    const h = depthOfField(24, 11, d.hyperfocalM, 0.029);
    expect(h.farM).toBe(Infinity);
  });
  it("nd filter doubles per stop", () => {
    expect(ndFilter(0.01, 10).seconds).toBeCloseTo(10.24, 1);
    expect(ndFilter(1, 0).seconds).toBeCloseTo(1);
  });
  it("rule of 500", () => {
    expect(rule500(50, 1)).toBeCloseTo(10);
    expect(rule500(24, 1.5)).toBeCloseTo(500 / 36, 1);
  });
  it("sun times for Chicago in June are sane and ordered", () => {
    const s = sunTimes(new Date(2026, 5, 21), 41.878, -87.63);
    expect(s.sunrise).not.toBeNull();
    expect(s.sunset).not.toBeNull();
    expect(s.sunrise!.getTime()).toBeLessThan(s.solarNoon!.getTime());
    expect(s.solarNoon!.getTime()).toBeLessThan(s.sunset!.getTime());
    expect(s.goldenHourEvening.end!.getTime()).toBeGreaterThanOrEqual(s.sunset!.getTime() - 60 * 60000);
  });
  it("srt <-> vtt round-trips cues and timestamps", () => {
    const srt = "1\n00:00:01,000 --> 00:00:02,500\nHello world\n\n2\n00:00:03,000 --> 00:00:04,000\nSecond line\n";
    const vtt = srtToVtt(srt);
    expect(vtt.startsWith("WEBVTT")).toBe(true);
    expect(vtt).toContain("00:00:01.000 --> 00:00:02.500");
    const back = vttToSrt(vtt);
    const cues = parseSrt(back);
    expect(cues).toHaveLength(2);
    expect(cues[0].text).toBe("Hello world");
    expect(cues[1].startMs).toBe(3000);
  });
  it("atempo chains stay within 0.5..2 per stage", () => {
    expect(atempoChain(4)).toEqual(["atempo=2.0", "atempo=2"]);
    expect(atempoChain(0.25)).toEqual(["atempo=0.5", "atempo=0.5"]);
    expect(atempoChain(1)).toEqual(["atempo=1"]);
  });
  it("rename pattern applies tokens and gps converts", () => {
    expect(applyRenamePattern("{date}_{index}_{name}", { date: "2026-12-20", time: "10-30-00", index: "3", name: "IMG_1" })).toBe("2026-12-20_3_IMG_1");
    expect(gpsToDecimal([[41, 1], [52, 1], [4080, 100]], "N")).toBeCloseTo(41.878, 3);
  });
});

describe("compression lab", () => {
  it("samples are deterministic and sized as labeled", () => {
    const a = buildSamples();
    const b = buildSamples();
    expect(a.map((s) => s.text)).toEqual(b.map((s) => s.text));
    expect(new TextEncoder().encode(buildSample(30720)).length).toBe(30720);
    const large = a.find((s) => s.id === "large")!;
    expect(new TextEncoder().encode(large.text).length).toBeGreaterThan(150000);
  });
  it("ratio and house score reward ratio and punish time", () => {
    expect(compressionRatio(1000, 250)).toBeCloseTo(4);
    const fast = houseScore(4, 10, 100000);
    const slow = houseScore(4, 10000, 100000);
    const weak = houseScore(1.5, 10, 100000);
    expect(fast).toBeGreaterThan(slow);
    expect(fast).toBeGreaterThan(weak);
  });
  it("failed round-trips rank last regardless of score", () => {
    const good: BenchResult = { codec: "gzip", originalBytes: 100, compressedBytes: 50, ratio: 2, compressMs: 5, decompressMs: 5, score: 10, roundTripOk: true };
    const bad: BenchResult = { codec: "zstd", originalBytes: 100, compressedBytes: 10, ratio: 10, compressMs: 5, decompressMs: 5, score: 9999, roundTripOk: false };
    expect(rankResults([bad, good])[0].codec).toBe("gzip");
  });
});

describe("chat cost calculator", () => {
  it("tiers break at the documented user counts", () => {
    expect(tierForUsers(100)).toBe("small");
    expect(tierForUsers(200)).toBe("small");
    expect(tierForUsers(201)).toBe("medium");
    expect(tierForUsers(5000)).toBe("medium");
    expect(tierForUsers(5001)).toBe("large");
  });
  it("cost grows with users and retention", () => {
    expect(chatCost(100).monthlyUsd).toBeGreaterThanOrEqual(6);
    expect(chatCost(100).monthlyUsd).toBeLessThanOrEqual(12);
    expect(chatCost(100, { mediaRetentionDays: 365 }).storageGb).toBeGreaterThan(chatCost(100, { mediaRetentionDays: 30 }).storageGb);
    expect(chatCostTiers()).toHaveLength(3);
  });
});

describe("after dark logic", () => {
  it("detects EXIF and PNG text markers", () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, 16, 0x45, 0x78, 0x69, 0x66, 0, 0]); // "Exif"
    expect(detectExif(jpeg.buffer).hasExif).toBe(true);
    const plain = new Uint8Array([1, 2, 3, 4]);
    expect(detectExif(plain.buffer).hasExif).toBe(false);
  });
  it("pricing projection applies churn, growth, and platform cut", () => {
    const r = pricingProjection({ subs: 100, price: 10, churnPct: 5, newSubsPerMonth: 10, platformCutPct: 20, hoursPerWeek: 10 });
    expect(r.grossMonthly).toBeCloseTo(1000);
    expect(r.netMonthly).toBeCloseTo(800);
    expect(r.effectiveHourly).toBeCloseTo(800 / (10 * 4.345), 4);
    expect(r.projectedAnnualGross).toBeGreaterThan(1000 * 12 * 0.8);
  });
  it("dmca letter includes the required statements and urls", () => {
    const letter = buildDmcaLetter({ name: "A Creator", contact: "a@example.com", workDescription: "Photo set", originalUrl: "https://example.com/orig", infringingUrls: ["https://bad.example/x"], date: "2026-12-20" });
    expect(letter).toContain("good faith");
    expect(letter).toContain("https://bad.example/x");
    expect(letter).toContain("under penalty of perjury");
  });
  it("calendar exports csv and ics", () => {
    const posts = [{ id: "1", title: "Launch", platform: "Site", date: "2026-12-25" }];
    expect(calendarToCsv(posts)).toContain("2026-12-25");
    expect(calendarToIcs(posts)).toContain("BEGIN:VCALENDAR");
    expect(calendarToIcs(posts)).toContain("20261225");
  });
  it("buyer log csv and unique marks", () => {
    expect(uniqueMarkText("buyer-7", 2)).toContain("buyer-7");
    expect(logToCsv([{ buyer: "b", timestamp: "t", filename: "f.png" }])).toContain("f.png");
    expect(sanitizeFileName('a/b:c*d')).not.toMatch(/[/:*]/);
  });
});

describe("code lab starters", () => {
  it("ships starters per language with check strings, including NumPy and pandas", () => {
    expect(STARTERS).toHaveLength(14);
    for (const lang of ["javascript", "typescript", "python"] as const) {
      expect(startersFor(lang).length).toBeGreaterThanOrEqual(4);
      for (const s of startersFor(lang)) expect(s.check).toBeTruthy();
    }
    const py = startersFor("python").map((s) => s.code).join("\n");
    expect(py).toContain("import numpy");
    expect(py).toContain("import pandas");
  });
  it("output matching is substring-based", () => {
    expect(outputMatches("hello\nFizzBuzz\n", "FizzBuzz")).toBe(true);
    expect(outputMatches("hello", "nope")).toBe(false);
    expect(outputMatches("anything", undefined)).toBe(true);
    expect(outputMatches("", undefined)).toBe(false);
  });
});

describe("stacks registry", () => {
  it("every stack compose parses as YAML with services", () => {
    expect(STACKS).toHaveLength(19);
    for (const s of STACKS) {
      const parsed = loadYaml(s.compose) as { services?: Record<string, unknown> };
      expect(parsed, `compose for ${s.slug}`).toBeTruthy();
      expect(Object.keys(parsed.services ?? {}).length, `services in ${s.slug}`).toBeGreaterThan(0);
      expect(s.steps.length).toBeGreaterThanOrEqual(4);
      expect(s.caveats.length).toBeGreaterThanOrEqual(2);
      expect(s.resources.monthly).toBeTruthy();
    }
    expect(STACKS.filter((s) => s.featured)).toHaveLength(1);
    expect(STACKS.find((s) => s.featured)?.slug).toBe("party-line");
  });
  it("stack slugs are unique and tool-free", () => {
    const slugs = STACKS.map((s) => s.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    const toolSlugs = new Set(TOOLS.map((t) => t.slug));
    for (const s of slugs) expect(toolSlugs.has(s)).toBe(false);
  });
});

describe("code lab expansion logic", () => {
  it("sorting step generators end sorted and count ops", async () => {
    const { sortingSteps, countOps, resultsEqual, SAMPLE_DATASETS, SQL_CHALLENGES } = await import("@/lib/tools/codelab2");
    for (const algo of ["bubble", "selection", "insertion", "quick", "merge"] as const) {
      const steps = sortingSteps(algo, [5, 2, 9, 1, 7]);
      const last = steps[steps.length - 1].array;
      expect(last).toEqual([1, 2, 5, 7, 9]);
      const ops = countOps(steps);
      expect(ops.comparisons).toBeGreaterThan(0);
    }
    expect(resultsEqual([[1, "a"]], [[1, "a"]])).toBe(true);
    expect(resultsEqual([[1]], [[2]])).toBe(false);
    expect(SAMPLE_DATASETS).toHaveLength(3);
    expect(SQL_CHALLENGES).toHaveLength(6);
  });
  it("snippet sharer round-trips through the fragment encoding", async () => {
    const { encodeSnippet, decodeSnippet, snippetFromHash } = await import("@/lib/tools/codelab3");
    const code = "const x = 'héllo ✓';\nconsole.log(x);";
    const enc = encodeSnippet(code, "javascript");
    expect(enc).not.toMatch(/[+/=]/);
    expect(decodeSnippet(enc)).toEqual({ code, language: "javascript" });
    expect(snippetFromHash(`#s=${enc}`)?.code).toBe(code);
    expect(snippetFromHash("#other")).toBeNull();
  });
  it("ide helpers map extensions to languages and validate paths", async () => {
    const { languageForPath, isValidPath, normalizePath, fileName } = await import("@/lib/tools/ide");
    expect(languageForPath("src/app.tsx")).toBe("typescript");
    expect(languageForPath("main.py")).toBe("python");
    expect(languageForPath("q.sql")).toBe("sql");
    expect(isValidPath("a/b.ts")).toBe(true);
    expect(isValidPath("/abs.ts")).toBe(false);
    expect(isValidPath("a/../b.ts")).toBe(false);
    expect(normalizePath("a//b.ts")).toBe("a/b.ts");
    expect(fileName("a/b.ts")).toBe("b.ts");
  });
});

describe("debugging trio logic", () => {
  it("line stats, smells, safe fixes, and grading behave", async () => {
    const { computeLineStats, detectSmells, applySafeFixes, gradeCode, ATTACK_INPUTS, isSuspicious } = await import("@/lib/tools/debugtrio");
    const code = "function f(a) {\n  if (a == 1) { console.log('x'); } // TODO fix\n  try { g(); } catch (e) {}\n  var y = eval('1');\n}\n";
    const stats = computeLineStats(code);
    expect(stats.totalLines).toBe(6);
    const smells = detectSmells(code, "javascript");
    const ids = smells.map((s) => s.id);
    expect(ids).toContain("loose-equality");
    expect(ids).toContain("empty-catch");
    expect(ids).toContain("console-leftovers");
    expect(ids).toContain("eval-usage");
    const fixed = applySafeFixes("a  \n b\t\n", "spaces2");
    expect(fixed.output.endsWith("\n")).toBe(true);
    expect(fixed.output).not.toContain("  \n");
    expect(gradeCode({ syntaxOk: true, lintErrors: 0, lintWarnings: 0, smells: [] }).letter).toBe("A");
    expect(gradeCode({ syntaxOk: false, lintErrors: 3, lintWarnings: 0, smells }).score).toBeLessThan(50);
    expect(ATTACK_INPUTS).toHaveLength(24);
    expect(isSuspicious("NaN")).toBe(true);
    expect(isSuspicious("42")).toBe(false);
  });
  it("js ast metrics count functions and nesting", async () => {
    const { analyzeJsAst } = await import("@/lib/tools/debugtrio");
    const acorn = await import("acorn");
    const ast = acorn.parse("function a(){ if(x){ for(;;){ while(y){} } } } function b(){}", { ecmaVersion: "latest" });
    const m = analyzeJsAst(ast);
    expect(m.functionCount).toBe(2);
    expect(m.maxNestingDepth).toBe(3);
  });
});

describe("save anywhere (workstream L)", () => {
  it("sigv4 matches the published AWS test vector", async () => {
    const { signS3Request } = await import("@/lib/tools/saveanywhere");
    const headers = await signS3Request({
      method: "GET",
      url: "https://iam.amazonaws.com/?Action=ListUsers&Version=2010-05-08",
      region: "us-east-1",
      service: "iam",
      accessKey: "AKIDEXAMPLE",
      secretKey: "wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY",
      headers: { "content-type": "application/x-www-form-urlencoded; charset=utf-8" },
      date: new Date("2015-08-30T12:36:00Z"),
    });
    expect(headers.Authorization ?? headers.authorization).toContain("Signature=5d672d79c15b13162d9279b0855cfba6789a8edb4c82c400e06b5924a6f2b5d7");
  });
  it("github payloads and webdav urls are well-formed", async () => {
    const { base64EncodeUtf8, githubContentsPayload, githubGistPayload, webdavUrl, parsePropfind } = await import("@/lib/tools/saveanywhere");
    expect(base64EncodeUtf8("héllo")).toBe(Buffer.from("héllo", "utf8").toString("base64"));
    expect(githubContentsPayload("x", "msg").content).toBe(base64EncodeUtf8("x"));
    const gist = githubGistPayload([{ path: "a/b.ts", content: "1" }], "d", false);
    expect(gist.files["a/b.ts"].content).toBe("1");
    expect(webdavUrl("https://cloud.example/remote.php/dav/files/u/", "/proj/a b.zip")).toBe("https://cloud.example/remote.php/dav/files/u/proj/a%20b.zip");
    const entries = parsePropfind('<?xml version="1.0"?><d:multistatus xmlns:d="DAV:"><d:response><d:href>/dav/files/u/proj/</d:href><d:propstat><d:prop><d:resourcetype><d:collection/></d:resourcetype></d:prop></d:propstat></d:response><d:response><d:href>/dav/files/u/proj/a.zip</d:href><d:propstat><d:prop><d:resourcetype/></d:prop></d:propstat></d:response></d:multistatus>');
    expect(entries[0].isCollection).toBe(true);
    expect(entries[1].isCollection).toBe(false);
  });
});

describe("access shelf + vault (workstream M)", () => {
  it("cvd matrices mutate pixels and keep alpha", async () => {
    const { CVD_MATRICES, applyMatrixToImageData, readabilityStats } = await import("@/lib/tools/access");
    const data = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 128]);
    applyMatrixToImageData(data, CVD_MATRICES.achromatopsia);
    // pure red and pure green collapse to their luminance values; alpha untouched
    expect(data[3]).toBe(255);
    expect(data[7]).toBe(128);
    expect(Math.abs(data[0] - data[1])).toBeLessThanOrEqual(1);
    expect(Object.keys(CVD_MATRICES)).toHaveLength(7);
    const stats = readabilityStats("The cat sat on the mat. The dog ran to the log. Simple words make reading easy for everyone.");
    expect(stats.fleschReadingEase).toBeGreaterThan(80);
    expect(stats.wordCount).toBe(19);
  });
  it("vault encrypts and decrypts round-trip, and rejects wrong passphrases", async () => {
    const { encryptVault, decryptVault, isVaultEnvelope } = await import("@/lib/tools/vault");
    const envelope = await encryptVault("the launch codes are friendship", "correct horse battery staple");
    expect(isVaultEnvelope(envelope)).toBe(true);
    expect(envelope).not.toContain("launch codes");
    await expect(decryptVault(envelope, "correct horse battery staple")).resolves.toBe("the launch codes are friendship");
    await expect(decryptVault(envelope, "wrong passphrase")).rejects.toThrow(/Wrong passphrase/);
    const second = await encryptVault("the launch codes are friendship", "correct horse battery staple");
    expect(second).not.toBe(envelope); // fresh salt + IV every time
  });
});

describe("error codes + internet weather (workstream M)", () => {
  it("the error-code library holds 61 verified codes across 4 categories", async () => {
    const { countEntries, findCode, searchAll } = await import("@/lib/tools/errorcodes");
    expect(countEntries()).toEqual({ codes: 61, categories: 4 });
    const p0420 = findCode("obd", "standard", "P0420");
    expect(p0420).toHaveLength(1);
    expect(p0420[0].title).toMatch(/Catalyst/i);
    const samsung4c = findCode("laundry", "samsung", "4c");
    expect(samsung4c).toHaveLength(1);
    // LE is a cross-brand collision and must exist in both brand buckets
    expect(searchAll("LE").length).toBeGreaterThanOrEqual(2);
  });
  it("weather normalization maps Statuspage indicators honestly", async () => {
    const { normalizeStatus, SERVICES } = await import("@/lib/tools/weather");
    expect(normalizeStatus({ status: { indicator: "none", description: "All Systems Operational" }, incidents: [] }).state).toBe("operational");
    expect(normalizeStatus({ status: { indicator: "critical", description: "Major outage" }, incidents: [{ status: "investigating" }, { status: "resolved" }] })).toEqual({ state: "major", label: "Major outage", activeIncidents: 1, incidentTitles: [], affectedComponents: [] });
    expect(normalizeStatus(null).state).toBe("unknown");
    expect(normalizeStatus({ garbage: true }).state).toBe("unknown");
    expect(SERVICES.filter((s) => s.feedUrl)).toHaveLength(9);
    expect(SERVICES.filter((s) => !s.feedUrl)).toHaveLength(3);
  });
});

describe("museum, collections, kits (workstream M)", () => {
  it("snake steps, grows on food, and never reverses into itself", async () => {
    const { initialSnakeState, stepSnake } = await import("@/lib/museum");
    const s = initialSnakeState(() => 0);
    const moved = stepSnake(s, "right", () => 0);
    expect(moved.snake[0].x).toBe(s.snake[0].x + 1);
    const reversed = stepSnake(moved, "left", () => 0);
    expect(reversed.alive).toBe(true);
    expect(reversed.snake[0].x).toBe(moved.snake[0].x + 1); // reversal ignored
  });
  it("the museum now holds five exhibits, two of them chat-shaped", async () => {
    const { MUSEUM_EXHIBITS, ICQ_CONTACTS } = await import("@/lib/museum");
    expect(MUSEUM_EXHIBITS.map((e) => e.id)).toEqual(["snake", "pet", "homepage", "icq", "irc"]);
    for (const e of MUSEUM_EXHIBITS) {
      expect(e.placard.length).toBeGreaterThan(100);
      expect(e.epitaph.length).toBeGreaterThan(50);
    }
    // The roster's joke is also its history: the lowest UIN was there first.
    const uins = ICQ_CONTACTS.map((c) => c.uin);
    expect(Math.min(...uins)).toBe(100214);
    expect(ICQ_CONTACTS.find((c) => c.uin === 100214)?.nick).toBe("LowUinLarry");
  });
  it("icq chat: she answers, goes Away mid-conversation, and comes back", async () => {
    const { initialIcqState, icqUserSend, icqPartnerRespond } = await import("@/lib/museum");
    let s = initialIcqState();
    expect(s.messages.some((m) => m.from === "them")).toBe(true);
    expect(s.partnerStatus).toBe("online");
    // Empty sends are a no-op — same object back.
    expect(icqUserSend(s, "   ")).toBe(s);
    // The scripted beats play in order; the fourth exchange is the Away interlude.
    for (let i = 0; i < 4; i++) {
      s = icqPartnerRespond(icqUserSend(s, `plain message ${i}`));
    }
    expect(s.partnerStatus).toBe("away");
    expect(s.messages.some((m) => m.from === "system" && m.text.includes("Away"))).toBe(true);
    // And the next exchange brings her back.
    s = icqPartnerRespond(icqUserSend(s, "you there?"));
    expect(s.partnerStatus).toBe("online");
    expect(s.messages[s.messages.length - 1].text).toContain("BACK");
    // Keyword lines answer the moment without consuming the script.
    const before = s.step;
    const kw = icqPartnerRespond(icqUserSend(s, "ok so... a/s/l?"));
    expect(kw.step).toBe(before);
    expect(kw.messages[kw.messages.length - 1].text).toContain("door that locks");
    // When the script runs out, fallback small talk keeps her talking forever.
    let drained = kw;
    for (let i = 0; i < 12; i++) drained = icqPartnerRespond(icqUserSend(drained, "still here"));
    expect(drained.messages[drained.messages.length - 1].from).toBe("them");
    expect(drained.step).toBeGreaterThan(12); // beats + fallbacks all consumed steps
  });
  it("the uh-oh is a synthesized WAV: valid header, two tones, the first higher", async () => {
    const { uhOhWavBytes, UHOH_TONES, UHOH_SAMPLE_RATE } = await import("@/lib/museum");
    const bytes = uhOhWavBytes();
    const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
    expect(ascii(0, 4)).toBe("RIFF");
    expect(ascii(8, 12)).toBe("WAVE");
    const totalSec = Math.max(...UHOH_TONES.map((t) => t.start + t.dur));
    const frames = Math.ceil(totalSec * UHOH_SAMPLE_RATE);
    expect(bytes.length).toBe(44 + frames * 2);
    expect(UHOH_TONES[0].freq).toBeGreaterThan(UHOH_TONES[1].freq);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const crossingsPerFrame = (fromFrame: number, toFrame: number) => {
      let crossings = 0;
      let prev = 0;
      for (let f = fromFrame; f < toFrame; f++) {
        const v = view.getInt16(44 + f * 2, true);
        if ((prev < 0 && v >= 0) || (prev >= 0 && v < 0)) crossings++;
        if (v !== 0) prev = v;
      }
      return crossings / (toFrame - fromFrame);
    };
    const first = crossingsPerFrame(0, Math.floor(UHOH_TONES[0].dur * UHOH_SAMPLE_RATE));
    const secondStart = Math.ceil(UHOH_TONES[1].start * UHOH_SAMPLE_RATE);
    const second = crossingsPerFrame(secondStart, frames);
    expect(first).toBeGreaterThan(0.03); // the first tone is really sounding
    expect(first).toBeGreaterThan(second); // ...and pitched above the second
  });
  it("irc: the netsplit empties half the room and the rejoin heals it", async () => {
    const { initialIrcState, ircAmbientStep } = await import("@/lib/museum");
    let s = initialIrcState();
    expect(s.nicks.find((x) => x.name === "ChanKeeper")?.mode).toBe("@");
    const fullCount = s.nicks.length;
    for (let i = 0; i < 7; i++) s = ircAmbientStep(s); // step 7 is the netsplit
    expect(s.nicks.some((x) => x.name === "NetsplitNina")).toBe(false);
    expect(s.nicks.length).toBeLessThan(fullCount);
    expect(s.lines.some((l) => l.kind === "quit" && l.text.includes("irc.north.net irc.south.net"))).toBe(true);
    s = ircAmbientStep(ircAmbientStep(s)); // hold… heal
    expect(s.nicks.some((x) => x.name === "NetsplitNina")).toBe(true);
    expect(s.lines.some((l) => l.text.includes("Netsplit healed"))).toBe(true);
  });
  it("irc: the visitor can talk, /me acts, and the room answers", async () => {
    const { initialIrcState, ircUserSay, IRC_YOU } = await import("@/lib/museum");
    const s0 = initialIrcState();
    expect(ircUserSay(s0, "  ")).toBe(s0);
    const acted = ircUserSay(s0, "/me waves at the fossils");
    const actionLine = acted.lines.find((l) => l.kind === "action" && l.nick === IRC_YOU);
    expect(actionLine?.text).toBe("waves at the fossils");
    const greeted = ircUserSay(s0, "hello everyone");
    expect(greeted.lines.some((l) => l.nick === "NetsplitNina" && l.text.includes("load-bearing"))).toBe(true);
    const listed = ircUserSay(s0, "!list");
    expect(listed.lines.some((l) => l.kind === "notice" && l.nick === "FileFerret")).toBe(true);
    expect(listed.lines.some((l) => l.text.includes("do NOT take files"))).toBe(true);
    const groaned = ircUserSay(s0, "a/s/l");
    expect(groaned.lines.some((l) => l.text.includes("groaned in unison"))).toBe(true);
  });
  it("irc: mIRC color codes parse into styled segments", async () => {
    const { ircColorSegments, ircNickColor, ircLagLabel } = await import("@/lib/museum");
    expect(ircColorSegments("plain text")).toEqual([{ text: "plain text" }]);
    const free = ircColorSegments("\x034FREE\x03 now");
    expect(free[0]).toEqual({ text: "FREE", color: "#ff0000" });
    expect(free[1].text).toBe(" now");
    expect(free[1].color).toBeUndefined();
    const bold = ircColorSegments("\x02hey\x02 ho");
    expect(bold[0]).toMatchObject({ text: "hey", bold: true });
    expect(bold[1]).toMatchObject({ text: " ho" });
    expect(bold[1].bold).toBeFalsy();
    const rainbow = ircColorSegments("\x034r\x037a\x038i\x039n\x0311b\x0312o\x036w\x03");
    expect(rainbow.map((s) => s.text).join("")).toBe("rainbow");
    expect(new Set(rainbow.map((s) => s.color)).size).toBe(7);
    expect(ircNickColor("ModemMaggie")).toBe(ircNickColor("ModemMaggie"));
    expect(ircLagLabel(0)).toContain("ms");
    expect(ircLagLabel(3)).toBe(ircLagLabel(3));
  });
  it("collections encode and decode through the fragment payload", async () => {
    const { encodeCollection, decodeCollection } = await import("@/lib/collections");
    const frag = encodeCollection("My Shelf", ["hash-generator", "qr-generator"]);
    expect(decodeCollection(frag)).toEqual({ name: "My Shelf", slugs: ["hash-generator", "qr-generator"] });
    expect(decodeCollection("not-a-collection")).toBeNull();
  });
  it("every kit references tools that exist in the registry", async () => {
    const { KITS } = await import("@/lib/kits");
    const { TOOLS } = await import("@/lib/registry");
    const slugs = new Set(TOOLS.map((t) => t.slug));
    expect(KITS).toHaveLength(5);
    for (const kit of KITS) {
      expect(kit.checklist.length).toBeGreaterThanOrEqual(8);
      for (const ref of kit.toolSlugs) expect(slugs.has(ref), `${kit.slug} -> ${ref}`).toBe(true);
    }
  });
});

describe("search-asset coverage", () => {
  it("every tool carries howTo steps and at least one faq", () => {
    const missing = TOOLS.filter((t) => !t.howTo?.length || !t.faq?.length).map((t) => t.slug);
    expect(missing).toEqual([]);
  });
});
