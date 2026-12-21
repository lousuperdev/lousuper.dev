import { describe, it, expect } from "vitest";
import {
  cueWarnings, cuesToFormat, cuesToSrt, cuesToVtt, detectSubtitleFormat,
  findReplaceCues, parseSubtitles, shiftCues, type SubtitleCue,
} from "@/lib/tools/subtitles";
import { checkResume, extractKeywords } from "@/lib/tools/ats";
import {
  decodeTxtData, dkimFindings, gradeDkim, gradeDmarc, gradeMx, gradeSpf,
  type DohResponse,
} from "@/lib/tools/emailhealth";
import { buildLateLetter, buildSow, lateFee, scopeCreep, SAMPLE_SOW } from "@/lib/tools/getpaid";
import { audiogramArgs, clampSegment, computePeaks } from "@/lib/tools/audiogram";

// ------------------------------------------------------------- subtitles

const SRT_FIXTURE = `1
00:00:01,000 --> 00:00:03,500
Line one
Line two

2
00:00:04,000 --> 00:00:05,250
Second cue
`;

const VTT_FIXTURE = `WEBVTT - A title

NOTE this is a comment block

cue-identifier-1
00:00:01.000 --> 00:00:02.500
Hello from VTT

00:00:03.000 --> 00:00:04.000
Second VTT cue
`;

describe("subtitle studio", () => {
  it("detects formats", () => {
    expect(detectSubtitleFormat(SRT_FIXTURE)).toBe("srt");
    expect(detectSubtitleFormat(VTT_FIXTURE)).toBe("vtt");
    expect(detectSubtitleFormat("00:00:01.000 --> 00:00:02.000\nHi")).toBe("vtt");
  });

  it("parses SRT incl. multi-line cue text", () => {
    const cues = parseSubtitles(SRT_FIXTURE, "srt");
    expect(cues).toHaveLength(2);
    expect(cues[0]).toMatchObject({ startMs: 1000, endMs: 3500, text: "Line one\nLine two" });
    expect(cues[1]).toMatchObject({ startMs: 4000, endMs: 5250, text: "Second cue" });
  });

  it("parses VTT with header, NOTE block, and cue identifiers", () => {
    const cues = parseSubtitles(VTT_FIXTURE, "vtt");
    expect(cues).toHaveLength(2);
    expect(cues[0]).toMatchObject({ startMs: 1000, endMs: 2500, text: "Hello from VTT" });
  });

  it("round-trips SRT -> VTT -> cues and SRT -> cues", () => {
    const cues = parseSubtitles(SRT_FIXTURE, "srt");
    const vtt = cuesToVtt(cues);
    expect(vtt.startsWith("WEBVTT\n")).toBe(true);
    expect(vtt).toContain("00:00:01.000 --> 00:00:03.500");
    const back = parseSubtitles(vtt, "vtt");
    expect(back.map((c) => [c.startMs, c.endMs, c.text])).toEqual(
      cues.map((c) => [c.startMs, c.endMs, c.text])
    );
    const srt = cuesToSrt(cues);
    expect(srt).toContain("1\n00:00:01,000 --> 00:00:03,500");
    expect(parseSubtitles(srt, "srt")).toHaveLength(2);
    expect(cuesToFormat(cues, "vtt")).toBe(vtt);
    expect(cuesToFormat(cues, "srt")).toBe(srt);
  });

  it("shifts cues both ways and clamps at zero", () => {
    const cues = parseSubtitles(SRT_FIXTURE, "srt");
    const later = shiftCues(cues, 1000);
    expect(later[0].startMs).toBe(2000);
    const earlier = shiftCues(cues, -2000);
    expect(earlier[0].startMs).toBe(0);
    expect(earlier[0].endMs).toBe(1500);
    // original untouched
    expect(cues[0].startMs).toBe(1000);
  });

  it("warns on overlaps, bad durations, and empty text", () => {
    const cues: SubtitleCue[] = [
      { startMs: 0, endMs: 2000, text: "a" },
      { startMs: 1500, endMs: 3000, text: "b" },
      { startMs: 4000, endMs: 4000, text: "" },
    ];
    const kinds = cueWarnings(cues).map((w) => w.kind);
    expect(kinds).toContain("overlap");
    expect(kinds).toContain("nonpositive-duration");
    expect(kinds).toContain("empty-text");
    expect(cueWarnings(parseSubtitles(SRT_FIXTURE, "srt"))).toEqual([]);
  });

  it("find & replace counts changed cues", () => {
    const cues = parseSubtitles(SRT_FIXTURE, "srt");
    const r = findReplaceCues(cues, "Line", "Row");
    expect(r.changed).toBe(1);
    expect(r.cues[0].text).toBe("Row one\nRow two");
    expect(findReplaceCues(cues, "absent", "x").changed).toBe(0);
    expect(findReplaceCues(cues, "", "x").changed).toBe(0);
  });
});

// ------------------------------------------------------------------- ATS

describe("ats resume checker", () => {
  const posting = "Python role. Python data analysis with SQL. Data analysis and machine learning. Python python.";
  const resume = "I write Python and do data analysis daily.";

  it("extracts weighted keywords incl. bigrams", () => {
    const kws = extractKeywords(posting);
    const byTerm = new Map(kws.map((k) => [k.term, k]));
    expect(byTerm.get("python")?.count).toBe(4);
    expect(byTerm.get("data analysis")?.count).toBe(2);
    expect(byTerm.get("data analysis")?.phrase).toBe(true);
    expect(byTerm.has("role")).toBe(false); // stopword
    expect(byTerm.has("with")).toBe(false);
  });

  it("matches known overlaps and reports the rest missing", () => {
    const r = checkResume(posting, resume);
    const matched = r.matched.map((k) => k.term);
    const missing = r.missing.map((k) => k.term);
    expect(matched).toContain("python");
    expect(matched).toContain("data analysis");
    expect(missing).toContain("machine learning");
    expect(missing).toContain("sql");
    // matched weight 10 of total 18 -> 56%
    expect(r.coveragePct).toBe(56);
  });

  it("handles empty inputs without dividing by zero", () => {
    const r = checkResume("", "");
    expect(r.coveragePct).toBe(0);
    expect(r.keywords).toEqual([]);
  });
});

// ------------------------------------------------------------ email health

function doh(status: number, answers: { type: number; data: string }[]): DohResponse {
  return { Status: status, Answer: answers.map((a) => ({ name: "x", TTL: 300, ...a })) };
}

describe("email health grading", () => {
  it("decodes split TXT strings", () => {
    expect(decodeTxtData('"v=spf1 include:a.com " "include:b.com -all"')).toBe(
      "v=spf1 include:a.com include:b.com -all"
    );
    expect(decodeTxtData('"v=DMARC1; p=reject"')).toBe("v=DMARC1; p=reject");
  });

  it("grades MX", () => {
    expect(gradeMx(doh(0, [{ type: 15, data: "10 mail.example.com." }])).status).toBe("pass");
    expect(gradeMx(doh(0, [])).status).toBe("fail");
    expect(gradeMx(doh(3, [])).status).toBe("fail");
    expect(gradeMx(null).status).toBe("unknown");
  });

  it("grades SPF endings and failure shapes", () => {
    expect(gradeSpf(doh(0, [{ type: 16, data: '"v=spf1 include:_spf.google.com -all"' }])).status).toBe("pass");
    expect(gradeSpf(doh(0, [{ type: 16, data: '"v=spf1 include:_spf.google.com ~all"' }])).status).toBe("warn");
    expect(gradeSpf(doh(0, [{ type: 16, data: '"v=spf1 +all"' }])).status).toBe("fail");
    expect(gradeSpf(doh(0, [{ type: 16, data: '"v=spf1 -all"' }, { type: 16, data: '"v=spf1 ~all"' }])).status).toBe("fail");
    expect(gradeSpf(doh(0, [{ type: 16, data: '"some other txt"' }])).status).toBe("fail");
    const many = `"v=spf1 ${Array.from({ length: 11 }, (_, i) => `include:s${i}.com`).join(" ")} -all"`;
    expect(gradeSpf(doh(0, [{ type: 16, data: many }])).status).toBe("fail");
  });

  it("grades DMARC policies", () => {
    expect(gradeDmarc(doh(0, [{ type: 16, data: '"v=DMARC1; p=reject; rua=mailto:d@e.com"' }])).status).toBe("pass");
    expect(gradeDmarc(doh(0, [{ type: 16, data: '"v=DMARC1; p=quarantine"' }])).status).toBe("warn");
    expect(gradeDmarc(doh(0, [{ type: 16, data: '"v=DMARC1; p=none; rua=mailto:d@e.com"' }])).status).toBe("warn");
    expect(gradeDmarc(doh(0, [])).status).toBe("fail");
  });

  it("grades DKIM honestly: found, revoked, and unverifiable", () => {
    const key = "MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQC7vbqajDw4o6gJy8UtmIbkcpnkO3K wc4SLKfU8IGLwGRKpwFmhLZF";
    const found = dkimFindings([
      { selector: "google", res: doh(0, [{ type: 16, data: `"v=DKIM1; k=rsa; p=${key}"` }]) },
      { selector: "s1", res: doh(0, []) },
    ]);
    expect(found).toHaveLength(1);
    expect(gradeDkim(found, true, null).status).toBe("pass");

    const revoked = dkimFindings([
      { selector: "google", res: doh(0, [{ type: 16, data: '"v=DKIM1; p="' }]) },
    ]);
    expect(gradeDkim(revoked, true, null).status).toBe("warn");

    const none = gradeDkim([], true, null);
    expect(none.status).toBe("unknown");
    expect(none.detail).toContain("can't prove");
  });
});

// --------------------------------------------------------------- get paid

describe("get-paid kit", () => {
  it("builds a SOW with the money sections", () => {
    const doc = buildSow(SAMPLE_SOW);
    expect(doc).toContain("STATEMENT OF WORK");
    expect(doc).toContain("includes 2 rounds of revisions");
    expect(doc).toContain("kill fee of 25%");
    expect(doc).toContain("deposit of 50%");
  });

  it("does scope-creep math and writes the sentence", () => {
    const r = scopeCreep(20, 75, [
      { label: "Extra logo concept", hours: 3 },
      { label: "About page rewrite", hours: 2 },
    ]);
    expect(r.addedHours).toBe(5);
    expect(r.addedCost).toBe(375);
    expect(r.originalCost).toBe(1500);
    expect(r.newTotal).toBe(1875);
    expect(r.percentIncrease).toBe(25);
    expect(r.sentence).toContain("Extra logo concept");
    expect(r.sentence).toContain("$375");
    expect(r.sentence).toContain("$1,875");
  });

  it("computes late fees pro-rated by month, and only when terms have one", () => {
    expect(lateFee(1200, 1.5, 30)).toBe(18);
    expect(lateFee(1200, 1.5, 60)).toBe(36);
    expect(lateFee(1200, 0, 90)).toBe(0);
    expect(lateFee(1200, 1.5, 0)).toBe(0);
  });

  it("builds late letters in three tones with totals", () => {
    const base = {
      freelancerName: "Sam", clientName: "Pat", invoiceNumber: "INV-1",
      amount: 1200, dueDate: "2026-01-15", daysOverdue: 30, lateFeePercentPerMonth: 1.5,
    };
    const warm = buildLateLetter({ ...base, tone: "warm" });
    expect(warm.fee).toBe(18);
    expect(warm.totalDue).toBe(1218);
    expect(warm.letter).toContain("friendly nudge");
    expect(warm.letter).toContain("$1,218");
    const firm = buildLateLetter({ ...base, tone: "firm" });
    expect(firm.letter).toContain("arrange payment this week");
    const final = buildLateLetter({ ...base, tone: "final" });
    expect(final.letter).toContain("final notice");
    const noFee = buildLateLetter({ ...base, tone: "warm", lateFeePercentPerMonth: 0 });
    expect(noFee.letter).not.toContain("late fee");
  });
});

// -------------------------------------------------------------- audiogram

describe("audiogram helpers", () => {
  it("computes per-bar peaks from channel data", () => {
    const data = new Float32Array([0, 0.5, -1, 0.25, 0, 0, 0.75, -0.5]);
    expect(computePeaks(data, 0, 8, 4)).toEqual([0.5, 1, 0, 0.75]);
    expect(computePeaks(data, 0, 8, 8)).toHaveLength(8);
  });

  it("clamps segments to the real duration", () => {
    expect(clampSegment(50, 30, 60)).toEqual({ startSec: 50, durationSec: 10 });
    expect(clampSegment(-5, 30, 60)).toEqual({ startSec: 0, durationSec: 30 });
    expect(clampSegment(0, 30, 20)).toEqual({ startSec: 0, durationSec: 20 });
  });

  it("builds the ffmpeg argument list", () => {
    const args = audiogramArgs({
      startSec: 5, durationSec: 30, inputName: "input.mp3", frameName: "frame.png", outputName: "audiogram.mp4",
    });
    expect(args).toContain("-ss");
    expect(args).toContain("5.000");
    expect(args).toContain("libx264");
    expect(args[args.length - 1]).toBe("audiogram.mp4");
    expect(args.indexOf("input.mp3")).toBeLessThan(args.indexOf("frame.png"));
  });
});
