import type { ComponentType } from "react";
import { JsonFormatter, JsonCsvConverter, Base64Tool, UuidGenerator, JsonToTs } from "./group-a";
import { UrlTool, JwtDecoder, RegexTester, TimestampConverter } from "./group-b";
import { CronBuilder, SubnetCalculator, ColorConverter, SqlFormatter } from "./group-c";
import { MarkdownEditor, TextDiff, WordCounter, LoremIpsum, QrGenerator, GitignoreGenerator, SemverChecker } from "./group-d";
import { PasswordGenerator, HashGenerator, HashIdentifier, PasswordStrength, EmailHeaderAnalyzer, IocExtractor, CspGenerator } from "./group-e";
import { ErrorDecoder, ApiClient, CsvExplorer, SpeedTest, WhatsMyIp } from "./group-f";
import { PaletteGenerator, ContrastChecker, GradientMaker, FaviconMaker, SocialCardMaker } from "./group-g";
import { GitSimulator, RegexAdventure, LinuxTrainer, TypingRace } from "./group-h";

/** Maps registry slugs to their components. Every registry slug must appear here. */
export const TOOL_COMPONENTS: Record<string, ComponentType> = {
  "json-formatter": JsonFormatter,
  "json-csv-converter": JsonCsvConverter,
  "base64": Base64Tool,
  "uuid-generator": UuidGenerator,
  "json-to-typescript": JsonToTs,
  "url-encoder": UrlTool,
  "jwt-decoder": JwtDecoder,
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
};
