import type { ComponentType } from "react";
import { JsonFormatter, JsonCsvConverter, Base64Tool, UuidGenerator, JsonToTs } from "./group-a";
import { UrlTool, JwtDecoder, RegexTester, TimestampConverter } from "./group-b";
import { CronBuilder, SubnetCalculator, ColorConverter, SqlFormatter } from "./group-c";
import { MarkdownEditor, TextDiff, WordCounter, LoremIpsum, QrGenerator, GitignoreGenerator, SemverChecker } from "./group-d";
import { PasswordGenerator, HashGenerator, HashIdentifier, PasswordStrength, EmailHeaderAnalyzer, IocExtractor, CspGenerator } from "./group-e";
import { ErrorDecoder, ApiClient, CsvExplorer, SpeedTest, WhatsMyIp } from "./group-f";
import { PaletteGenerator, ContrastChecker, GradientMaker, FaviconMaker, SocialCardMaker } from "./group-g";
import { GitSimulator, RegexAdventure, LinuxTrainer, TypingRace } from "./group-h";
import { CheatSheetsHub, ShortcutFinderTool } from "./group-cheatsheets";
import { MetadataScrubber, Watermarker, BlurRedact, CreatorPricing, ContentCalendar, DmcaGenerator, VideoCompressor, GifMaker, BatchImageResizer, SetPackager, BuyerWatermarks } from "./group-afterdark";
import { NegotiationChecklist, TipMenuBuilder, RecordsAssistant, AfterHoursDice, AgeGateKit } from "./group-afterdark-apps";
import { MergePdf, SplitPdf, RotatePdf, ImagesToPdf, PdfToImages, CompressPdf, ImageCompressor, MemeMaker, MicTest, WebcamTest, KeyboardTest, SpeakerTest, DeadPixelTest, ReactionTime } from "./group-everyday";
import { MortgageCalculator, LoanCalculator, TipCalculator, SalaryConverter, CompoundInterest, GpaCalculator, AgeCalculator, SleepCycle, InvoiceGenerator, ReceiptMaker, SpinTheWheel, DiceCoin, TeamPicker, ScreenRecorder, VoiceRecorder } from "./group-everyday2";
import { ExifViewer, CopyrightStamper, PrintSizeCalculator, DepthOfField, NdFilterCalculator, Rule500, GoldenHour, BatchRenameExif, ContactSheet, BeforeAfterSlider, CompCardMaker, ModelReleaseGenerator } from "./group-studio";
import { HeicToJpg, GridSplitter, OcrExtractor, ImageFormatConverter, PosterTiler, VideoTrimmer, ExtractAudio, FrameGrabber, VideoSpeedChanger, PlatformResizer, SubtitleConverter } from "./group-studio2";
import { CompressionLab } from "./group-compression";
import { CodeLabStudio } from "./group-codelab";
import { ChatCostCalculator } from "./group-chat";
import { OpenKitchenDocs } from "./group-kitchen";
import { SqlPlayground, AstExplorer, SortingVisualizer } from "./group-codelab2";
import { FrontEndStudio, CodeScreenshot, BlocklyBuilder, SnippetSharer } from "./group-codelab3";
import { PracticeTerminal } from "./group-terminal";
import { ReactPlayground } from "./group-codelab4";
import { CodeExaminer, FixMyCode, BreakMyCode } from "./group-debug";
import { ColorVisionSimulator, ReadabilityReader, FocusTimer } from "./group-access";
import { ZeroKnowledgeVault } from "./group-vault";
import { ErrorCodeUniverse, InternetWeather } from "./group-frontiers";
import { DeadToolsMuseum } from "./group-museum";
import { CollectionsBuilder } from "./group-collections";
import { MusicRadio, MusicVaults, MusicShelf } from "./group-music";
import { MediaKitGenerator, InfluencerRateCalculator } from "./group-creators";
import { ThumbnailPreviewer } from "./group-creators2";
import { AudiogramMaker, SubtitleStudio } from "./group-studio3";
import { AtsResumeChecker, EmailHealthCheck, GetPaidKit } from "./group-yesall";
import { TaxLotHelper, DcaBacktester, PortfolioTracker, AddressValidator, SatsConverter } from "./group-crypto";
import { PracticeWallet, TransactionInspector, SignatureVerifier, WalletDirectory } from "./group-crypto2";
import { GuideWhatACoinIs, GuideWhatAWalletDoes, GuideTheTenScams, GuideHowPeopleLoseMoney } from "./group-cryptoguides";
import { CoinLab, TokenomicsWorksheet } from "./group-crypto3";
import { CottageFoodChecker, LicenseChecker, HaveYourSay } from "./group-redtape";
import { LogAnalyzer, ScanReportReader, CertInspector, PasswordPolicyBuilder } from "./group-seclab";
import { TheCheckup } from "./group-checkup";
import { FileHandoff } from "./group-handoff";
import { Concierge } from "./group-concierge";
import { CsvProfiler, DataCleaner, AbTestCalculator, SampleSizeCalculator, RegressionPlayground, ChartBuilder } from "./group-data";
import { SpreadsheetStudio, PivotTableBuilder, CsvToSql, TableDiff, SchemaSketcher } from "./group-spreadsheet";
import { JourneyMapBuilder, ServiceBlueprint, PersonaBuilder, EmpathyMap, StakeholderMap } from "./group-servicedesign";
import { LinkInBioBuilder, ContentPlanner, CaptionStudio, RepurposeEngine, GiveawayPicker, ThreadSplitter, BrandDealTracker } from "./group-social";
import { RiceBoard, PrdBuilder, UserStoryStudio, RoadmapBuilder, ProductMetrics, LaunchChecklist } from "./group-product";
import { PercentageCalculator, UnitConverter, CaseConverter, YamlJsonConverter, DnsLookup, ExpenseSplitter } from "./group-nightshift";
import { AiCrawlerControl, SecretScrubber, CurlConverter } from "./group-nightly2026";
import { BatchRenamer, FileChecksum, FileSplitterJoiner, ArchiveStudio, FileInspector } from "./group-filetools";
import { EmailSignature, MeetingKit, OutOfOffice, MailMergeLite, LabelPrinter, BusinessDays, TimesheetBuilder } from "./group-office";
import { FormulaTranslator, ChatFormatters, NotionFormulaBuilder, BankCsvShaper, CalendarStudio, VCardStudio } from "./group-companions";
import { MockDataGenerator, NameGenerator, FancyTextGenerator, TextTransformer } from "./group-textgen";
import { MarketplaceFeeCalculator, ProfitPricingCalculator, EtsyTitleTagBuilder, ListingCsvMapper, BreakEvenCalculator, QuoteEstimateBuilder, ReviewResponseComposer, PackingSlipGenerator } from "./group-sellers";
import { TrackingDetective, UspsPriceLookup, DimWeightCalculator, FreightClassEstimator, CustomsHelper, TransitTimeEstimator } from "./group-shipping";
import { MarginPanic, StockroomStacker } from "./group-sellers-games";
import { KlondikeSolitaire, FreeCell, ThreePeaksSolitaire, PyramidSolitaire, Blackjack, VideoPoker } from "./group-arcade-cards";
import { Checkers, Reversi, FourInARow, Mancala, PegSolitaire } from "./group-arcade-board";
import { Sudoku, Minefield, DarkRoom, Codebreaker, MemoryMatch, TileMerge } from "./group-arcade-puzzles";
import { Snake, BrickBreaker, PixelPaddle, Echo } from "./group-arcade-action";
import { Hangman, AnagramScramble, WordSearch } from "./group-arcade-words";
import TrophyShelf from "@/components/arcade/TrophyShelf";

/** Maps registry slugs to their components. Every registry slug must appear here. */
export const TOOL_COMPONENTS: Record<string, ComponentType> = {
  "mock-data-generator": MockDataGenerator,
  "name-generator": NameGenerator,
  "fancy-text-generator": FancyTextGenerator,
  "text-transformer": TextTransformer,
  "marketplace-fee-calculator": MarketplaceFeeCalculator,
  "profit-pricing-calculator": ProfitPricingCalculator,
  "etsy-title-tag-builder": EtsyTitleTagBuilder,
  "listing-csv-mapper": ListingCsvMapper,
  "break-even-calculator": BreakEvenCalculator,
  "quote-estimate-builder": QuoteEstimateBuilder,
  "review-response-composer": ReviewResponseComposer,
  "packing-slip-generator": PackingSlipGenerator,
  "tracking-detective": TrackingDetective,
  "usps-price-lookup": UspsPriceLookup,
  "dim-weight-calculator": DimWeightCalculator,
  "freight-class-estimator": FreightClassEstimator,
  "customs-helper": CustomsHelper,
  "transit-time-estimator": TransitTimeEstimator,
  "margin-panic": MarginPanic,
  "stockroom-stacker": StockroomStacker,
  "klondike-solitaire": KlondikeSolitaire,
  "freecell": FreeCell,
  "three-peaks-solitaire": ThreePeaksSolitaire,
  "pyramid-solitaire": PyramidSolitaire,
  "blackjack": Blackjack,
  "video-poker": VideoPoker,
  "checkers": Checkers,
  "reversi": Reversi,
  "four-in-a-row": FourInARow,
  "mancala": Mancala,
  "peg-solitaire": PegSolitaire,
  "sudoku": Sudoku,
  "minefield": Minefield,
  "dark-room": DarkRoom,
  "codebreaker": Codebreaker,
  "memory-match": MemoryMatch,
  "tile-merge": TileMerge,
  "snake": Snake,
  "brick-breaker": BrickBreaker,
  "pixel-paddle": PixelPaddle,
  "echo": Echo,
  "hangman": Hangman,
  "anagram-scramble": AnagramScramble,
  "word-search": WordSearch,
  "trophy-shelf": TrophyShelf,

  "batch-file-renamer": BatchRenamer,
  "file-checksum": FileChecksum,
  "file-splitter-joiner": FileSplitterJoiner,
  "archive-studio": ArchiveStudio,
  "file-inspector": FileInspector,
  "email-signature-generator": EmailSignature,
  "meeting-kit": MeetingKit,
  "out-of-office-composer": OutOfOffice,
  "mail-merge-lite": MailMergeLite,
  "label-envelope-printer": LabelPrinter,
  "business-days-calculator": BusinessDays,
  "timesheet-builder": TimesheetBuilder,
  "formula-translator": FormulaTranslator,
  "chat-message-formatters": ChatFormatters,
  "notion-formula-builder": NotionFormulaBuilder,
  "bank-csv-shaper": BankCsvShaper,
  "calendar-file-studio": CalendarStudio,
  "vcard-studio": VCardStudio,
  "percentage-calculator": PercentageCalculator,
  "unit-converter": UnitConverter,
  "case-converter": CaseConverter,
  "yaml-json-converter": YamlJsonConverter,
  "dns-lookup": DnsLookup,
  "expense-splitter": ExpenseSplitter,
  "ai-crawler-control": AiCrawlerControl,
  "secret-scrubber": SecretScrubber,
  "curl-converter": CurlConverter,

  "json-formatter": JsonFormatter,
  "json-csv-converter": JsonCsvConverter,
  "base64": Base64Tool,
  "uuid-generator": UuidGenerator,
  "json-to-typescript": JsonToTs,
  "url-encoder": UrlTool,
  "jwt-decoder": JwtDecoder,
  "the-checkup": TheCheckup,
  "log-analyzer": LogAnalyzer,
  "scan-report-reader": ScanReportReader,
  "cert-inspector": CertInspector,
  "password-policy-builder": PasswordPolicyBuilder,
  "regex-tester": RegexTester,
  "timestamp-converter": TimestampConverter,
  "cron-builder": CronBuilder,
  "subnet-calculator": SubnetCalculator,
  "color-converter": ColorConverter,
  "sql-formatter": SqlFormatter,
  "markdown-editor": MarkdownEditor,
  "text-diff": TextDiff,
  "word-counter": WordCounter,
  "lorem-ipsum": LoremIpsum,
  "qr-generator": QrGenerator,
  "gitignore-generator": GitignoreGenerator,
  "semver-checker": SemverChecker,
  "password-generator": PasswordGenerator,
  "hash-generator": HashGenerator,
  "hash-identifier": HashIdentifier,
  "password-strength": PasswordStrength,
  "email-header-analyzer": EmailHeaderAnalyzer,
  "ioc-extractor": IocExtractor,
  "csp-generator": CspGenerator,
  "error-decoder": ErrorDecoder,
  "api-client": ApiClient,
  "csv-explorer": CsvExplorer,
  "speed-test": SpeedTest,
  "whats-my-ip": WhatsMyIp,
  "palette-generator": PaletteGenerator,
  "contrast-checker": ContrastChecker,
  "gradient-maker": GradientMaker,
  "favicon-maker": FaviconMaker,
  "social-card-maker": SocialCardMaker,
  "git-simulator": GitSimulator,
  "regex-adventure": RegexAdventure,
  "linux-trainer": LinuxTrainer,
  "typing-race": TypingRace,
  "cheat-sheets": CheatSheetsHub,
  "shortcut-finder": ShortcutFinderTool,
  "chat-cost-calculator": ChatCostCalculator,
  "open-kitchen": OpenKitchenDocs,
  "metadata-scrubber": MetadataScrubber,
  "watermarker": Watermarker,
  "blur-redact": BlurRedact,
  "creator-pricing": CreatorPricing,
  "content-calendar": ContentCalendar,
  "dmca-generator": DmcaGenerator,
  "video-compressor": VideoCompressor,
  "gif-maker": GifMaker,
  "batch-image-resizer": BatchImageResizer,
  "set-packager": SetPackager,
  "buyer-watermarks": BuyerWatermarks,
  "boundaries-checklist": NegotiationChecklist,
  "tip-menu-builder": TipMenuBuilder,
  "records-2257": RecordsAssistant,
  "after-hours-dice": AfterHoursDice,
  "age-gate-kit": AgeGateKit,
  "merge-pdf": MergePdf,
  "split-pdf": SplitPdf,
  "rotate-pdf": RotatePdf,
  "images-to-pdf": ImagesToPdf,
  "pdf-to-images": PdfToImages,
  "compress-pdf": CompressPdf,
  "image-compressor": ImageCompressor,
  "meme-maker": MemeMaker,
  "mic-test": MicTest,
  "webcam-test": WebcamTest,
  "keyboard-test": KeyboardTest,
  "speaker-test": SpeakerTest,
  "dead-pixel-test": DeadPixelTest,
  "reaction-time": ReactionTime,
  "mortgage-calculator": MortgageCalculator,
  "loan-calculator": LoanCalculator,
  "tip-calculator": TipCalculator,
  "salary-converter": SalaryConverter,
  "compound-interest": CompoundInterest,
  "gpa-calculator": GpaCalculator,
  "age-calculator": AgeCalculator,
  "sleep-cycle": SleepCycle,
  "invoice-generator": InvoiceGenerator,
  "receipt-maker": ReceiptMaker,
  "spin-the-wheel": SpinTheWheel,
  "dice-coin": DiceCoin,
  "team-picker": TeamPicker,
  "screen-recorder": ScreenRecorder,
  "voice-recorder": VoiceRecorder,
  "exif-viewer": ExifViewer,
  "copyright-stamper": CopyrightStamper,
  "print-size-calculator": PrintSizeCalculator,
  "depth-of-field": DepthOfField,
  "nd-filter-calculator": NdFilterCalculator,
  "rule-500-calculator": Rule500,
  "golden-hour": GoldenHour,
  "batch-rename-exif": BatchRenameExif,
  "contact-sheet": ContactSheet,
  "before-after-slider": BeforeAfterSlider,
  "comp-card-maker": CompCardMaker,
  "model-release-generator": ModelReleaseGenerator,
  "heic-to-jpg": HeicToJpg,
  "instagram-grid-splitter": GridSplitter,
  "ocr-extractor": OcrExtractor,
  "image-format-converter": ImageFormatConverter,
  "poster-tiler": PosterTiler,
  "video-trimmer": VideoTrimmer,
  "extract-audio": ExtractAudio,
  "frame-grabber": FrameGrabber,
  "video-speed-changer": VideoSpeedChanger,
  "platform-resizer": PlatformResizer,
  "subtitle-converter": SubtitleConverter,
  "compression-lab": CompressionLab,
  "code-lab": CodeLabStudio,
  "sql-playground": SqlPlayground,
  "ast-explorer": AstExplorer,
  "sorting-visualizer": SortingVisualizer,
  "front-end-studio": FrontEndStudio,
  "code-screenshot": CodeScreenshot,
  "blockly-builder": BlocklyBuilder,
  "snippet-sharer": SnippetSharer,
  "practice-terminal": PracticeTerminal,
  "react-playground": ReactPlayground,
  "code-examiner": CodeExaminer,
  "fix-my-code": FixMyCode,
  "break-my-code": BreakMyCode,
  "color-vision-simulator": ColorVisionSimulator,
  "readability-reader": ReadabilityReader,
  "focus-timer": FocusTimer,
  "zero-knowledge-vault": ZeroKnowledgeVault,
  "error-code-universe": ErrorCodeUniverse,
  "internet-weather": InternetWeather,
  "dead-tools-museum": DeadToolsMuseum,
  "collections": CollectionsBuilder,
  "internet-radio": MusicRadio,
  "music-vaults": MusicVaults,
  "your-shelf": MusicShelf,
  "tax-lot-helper": TaxLotHelper,
  "dca-backtester": DcaBacktester,
  "portfolio-tracker": PortfolioTracker,
  "address-validator": AddressValidator,
  "sats-converter": SatsConverter,
  "practice-wallet": PracticeWallet,
  "transaction-inspector": TransactionInspector,
  "signature-verifier": SignatureVerifier,
  "wallet-directory": WalletDirectory,
  "what-a-coin-is": GuideWhatACoinIs,
  "what-a-wallet-does": GuideWhatAWalletDoes,
  "the-ten-scams": GuideTheTenScams,
  "how-people-lose-money": GuideHowPeopleLoseMoney,
  "coin-lab": CoinLab,
  "tokenomics-worksheet": TokenomicsWorksheet,
  "cottage-food-checker": CottageFoodChecker,
  "license-checker": LicenseChecker,
  "have-your-say": HaveYourSay,
  "file-handoff": FileHandoff,
  "concierge": Concierge,
  "spreadsheet-studio": SpreadsheetStudio,
  "pivot-table-builder": PivotTableBuilder,
  "csv-to-sql": CsvToSql,
  "table-diff": TableDiff,
  "schema-sketcher": SchemaSketcher,
  "csv-profiler": CsvProfiler,
  "data-cleaner": DataCleaner,
  "ab-test-calculator": AbTestCalculator,
  "sample-size-calculator": SampleSizeCalculator,
  "regression-playground": RegressionPlayground,
  "chart-builder": ChartBuilder,
  "journey-map-builder": JourneyMapBuilder,
  "service-blueprint": ServiceBlueprint,
  "persona-builder": PersonaBuilder,
  "empathy-map": EmpathyMap,
  "stakeholder-map": StakeholderMap,
  "link-in-bio-builder": LinkInBioBuilder,
  "content-planner": ContentPlanner,
  "caption-studio": CaptionStudio,
  "repurpose-engine": RepurposeEngine,
  "giveaway-picker": GiveawayPicker,
  "thread-splitter": ThreadSplitter,
  "brand-deal-tracker": BrandDealTracker,
  "media-kit-generator": MediaKitGenerator,
  "influencer-rate-calculator": InfluencerRateCalculator,
  "thumbnail-previewer": ThumbnailPreviewer,
  "audiogram-maker": AudiogramMaker,
  "subtitle-studio": SubtitleStudio,
  "ats-resume-checker": AtsResumeChecker,
  "email-health-check": EmailHealthCheck,
  "get-paid-kit": GetPaidKit,
  "rice-scorer": RiceBoard,
  "prd-builder": PrdBuilder,
  "user-story-studio": UserStoryStudio,
  "roadmap-builder": RoadmapBuilder,
  "product-metrics": ProductMetrics,
  "launch-checklist": LaunchChecklist,
};
