// .gitignore template library (common stacks).

export interface GitignoreTemplate {
  id: string;
  label: string;
  entries: string[];
}

export const GITIGNORE_TEMPLATES: GitignoreTemplate[] = [
  {
    id: "node",
    label: "Node.js",
    entries: ["node_modules/", "npm-debug.log*", "yarn-debug.log*", "yarn-error.log*", ".npm", ".pnpm-store/", "dist/", "build/", ".next/", ".env", ".env.local", "coverage/", ".turbo/"],
  },
  {
    id: "python",
    label: "Python",
    entries: ["__pycache__/", "*.py[cod]", "*$py.class", ".venv/", "venv/", "env/", "*.egg-info/", ".pytest_cache/", ".mypy_cache/", ".ruff_cache/", "dist/", "build/", ".env"],
  },
  {
    id: "java",
    label: "Java / Maven / Gradle",
    entries: ["target/", "*.class", "*.jar", "*.war", ".gradle/", "build/", "out/", "*.iml", ".settings/", ".classpath", ".project"],
  },
  {
    id: "go",
    label: "Go",
    entries: ["*.exe", "*.exe~", "*.dll", "*.so", "*.dylib", "*.test", "*.out", "vendor/"],
  },
  {
    id: "rust",
    label: "Rust",
    entries: ["/target", "Cargo.lock", "**/*.rs.bk", "*.pdb"],
  },
  {
    id: "dotnet",
    label: ".NET / C#",
    entries: ["[Bb]in/", "[Oo]bj/", "[Ll]og/", "*.user", "*.suo", "*.userosscache", ".vs/", "packages/", "*.nupkg"],
  },
  {
    id: "php",
    label: "PHP",
    entries: ["/vendor/", "composer.phar", ".env", "*.log", ".phpunit.result.cache"],
  },
  {
    id: "ruby",
    label: "Ruby",
    entries: ["*.gem", "*.rbc", "/.config", "/coverage/", "/spec/reports/", ".bundle/", "vendor/bundle", "*.log"],
  },
  {
    id: "macos",
    label: "macOS",
    entries: [".DS_Store", ".AppleDouble", ".LSOverride", "Icon\r\r", "._*", ".Spotlight-V100", ".Trashes"],
  },
  {
    id: "windows",
    label: "Windows",
    entries: ["Thumbs.db", "Thumbs.db:encryptable", "ehthumbs.db", "Desktop.ini", "*.lnk", "$RECYCLE.BIN/"],
  },
  {
    id: "linux",
    label: "Linux",
    entries: ["*~", ".fuse_hidden*", ".directory", ".Trash-*", ".nfs*"],
  },
  {
    id: "editors",
    label: "Editors & IDEs",
    entries: [".idea/", ".vscode/*", "!.vscode/extensions.json", "*.swp", "*.swo", "*~", ".project", ".classpath"],
  },
  {
    id: "terraform",
    label: "Terraform",
    entries: ["**/.terraform/*", "*.tfstate", "*.tfstate.*", "*.tfvars", "*.tfvars.json", "override.tf", "*_override.tf", ".terraformrc", "terraform.rc"],
  },
  {
    id: "docker",
    label: "Docker",
    entries: [".dockerignore notes", "*.log"],
  },
  {
    id: "flutter",
    label: "Flutter / Dart",
    entries: [".dart_tool/", ".packages", "build/", ".pub-cache/", ".pub/", "*.lock"],
  },
];

export function buildGitignore(selectedIds: string[]): string {
  const sections: string[] = [];
  for (const t of GITIGNORE_TEMPLATES) {
    if (selectedIds.includes(t.id)) {
      const entries = t.entries.filter((e) => e !== ".dockerignore notes");
      sections.push(`### ${t.label} ###\n${entries.join("\n")}`);
    }
  }
  return sections.join("\n\n") + (sections.length ? "\n" : "");
}
