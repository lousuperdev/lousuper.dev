// Cheat Sheets — living documents, stored as structured data.
// Integrity: key combinations are facts, each one verified against the
// vendor's own official documentation (the `source` on every sheet) on the
// `verified` date stamped on the sheet. Every description is original plain
// English written for lousuper.dev — no vendor text is reproduced. When a
// new version of an app ships, updating a sheet is a small diff: adjust the
// changed shortcuts, bump `version`, and re-stamp `verified`.

export interface Shortcut {
  /** What the shortcut does — one original line. */
  do: string;
  /** Windows keys, plain-text names joined with " + " (null if none). */
  win: string | null;
  /** Mac keys, plain-text names joined with " + " (null if none). */
  mac: string | null;
}

export interface ShortcutCategory {
  id: string;
  label: string;
  shortcuts: Shortcut[];
}

export interface CheatSheet {
  slug: string;
  name: string;
  vendor: string;
  /** The software version this sheet covers. */
  version: string;
  /** ISO date (YYYY-MM-DD) the shortcuts were last verified against the source. */
  verified: string;
  /** The vendor's official documentation the shortcuts were verified against. */
  source: string;
  /** One original line about what this sheet is for. */
  blurb: string;
  /** An original note about a quirk of this app's shortcuts, when there is one. */
  note?: string;
  categories: ShortcutCategory[];
}

const s = (doText: string, win: string | null, mac: string | null): Shortcut => ({ do: doText, win, mac });

export const CHEAT_SHEETS: CheatSheet[] = [
  {
    slug: "google-sheets",
    name: "Google Sheets",
    vendor: "Google",
    version: "Web app (checked December 2026)",
    verified: "2026-12-20",
    source: "https://support.google.com/docs/answer/181110",
    blurb: "The shortcuts that turn a browser spreadsheet from data entry into something closer to flying.",
    note: "Sheets has two shortcut families living side by side: classic spreadsheet combos it shares with Excel, and Chrome-browser combos. Where they collide, the spreadsheet wins while you are editing a sheet.",
    categories: [
      { id: "essentials", label: "Essentials", shortcuts: [
        s("Reverse your last change", "Ctrl + Z", "Cmd + Z"),
        s("Reapply a change you undid", "Ctrl + Y", "Cmd + Y"),
        s("Search and swap text or values anywhere in the sheet", "Ctrl + H", "Cmd + Shift + H"),
        s("Copy the selected cells to the clipboard", "Ctrl + C", "Cmd + C"),
        s("Paste only the results, leaving formulas behind", "Ctrl + Shift + V", "Cmd + Shift + V"),
        s("Open the print preview", "Ctrl + P", "Cmd + P"),
      ] },
      { id: "formatting", label: "Formatting", shortcuts: [
        s("Make the selected text bold", "Ctrl + B", "Cmd + B"),
        s("Make the selected text italic", "Ctrl + I", "Cmd + I"),
        s("Cross out the selected text", "Alt + Shift + 5", "Cmd + Shift + X"),
        s("Show the selected numbers as money", "Ctrl + Shift + 4", "Ctrl + Shift + 4"),
        s("Show the selected numbers as percentages", "Ctrl + Shift + 5", "Ctrl + Shift + 5"),
        s("Strip all styling from the selected cells", "Ctrl + \\", "Cmd + \\"),
      ] },
      { id: "navigation-selection", label: "Navigation & Selection", shortcuts: [
        s("Highlight the whole column of the active cell", "Ctrl + Space", "Ctrl + Space"),
        s("Highlight the whole row of the active cell", "Shift + Space", "Shift + Space"),
        s("Jump to the very first cell of the sheet", "Ctrl + Home", "Cmd + Fn + Left Arrow"),
        s("Jump to the very last cell of the sheet", "Ctrl + End", "Cmd + Fn + Right Arrow"),
        s("Switch to the next sheet tab", "Alt + Down Arrow", "Option + Down Arrow"),
      ] },
      { id: "formulas-data", label: "Formulas & Data", shortcuts: [
        s("Copy the top cell down through the selection", "Ctrl + D", "Cmd + D"),
        s("Copy the leftmost cell across through the selection", "Ctrl + R", "Cmd + R"),
        s("Reveal the formulas behind every cell instead of the results", "Ctrl + ~", "Ctrl + ~"),
        s("Confirm an entry as an array formula", "Ctrl + Shift + Enter", "Cmd + Shift + Enter"),
        s("Cycle a cell reference between relative and absolute while editing", "F4", "Fn + F4"),
        s("Stamp today's date into the cell", "Ctrl + ;", "Cmd + ;"),
      ] },
      { id: "sheets-files", label: "Sheets & Files", shortcuts: [
        s("Add a fresh blank sheet to the file", "Shift + F11", "Shift + Fn + F11"),
        s("See the file's earlier versions", "Ctrl + Alt + Shift + H", "Cmd + Option + Shift + H"),
        s("Add or edit a comment on the selected cell", "Ctrl + Alt + M", "Cmd + Option + M"),
        s("Hide the row of the active cell", "Ctrl + Alt + 9", "Cmd + Option + 9"),
        s("Bundle selected rows or columns into a collapsible group", "Alt + Shift + Right Arrow", "Option + Shift + Right Arrow"),
      ] },
    ],
  },
  {
    slug: "gmail",
    name: "Gmail",
    vendor: "Google",
    version: "Web app (checked December 2026)",
    verified: "2026-12-20",
    source: "https://support.google.com/mail/answer/6594",
    blurb: "Single keys that let you clear an inbox without touching the mouse — once you switch them on.",
    note: "Gmail's shortcuts are off by default: turn them on under Settings → See all settings → General → Keyboard shortcuts. Combos written like “g + i” mean press the keys one after the other, not together.",
    categories: [
      { id: "essentials", label: "Essentials", shortcuts: [
        s("Start a new message", "c", "c"),
        s("Start a new message in its own tab", "d", "d"),
        s("Put the cursor in the mail search box", "/", "/"),
        s("Open the full shortcut help overlay", "?", "?"),
        s("Take back the action you just did", "z", "z"),
        s("Tick the checkbox on the highlighted conversation", "x", "x"),
      ] },
      { id: "compose", label: "Compose", shortcuts: [
        s("Send the message you are writing", "Ctrl + Enter", "Cmd + Enter"),
        s("Reveal the Cc field on a draft", "Ctrl + Shift + C", "Cmd + Shift + C"),
        s("Reveal the Bcc field on a draft", "Ctrl + Shift + B", "Cmd + Shift + B"),
        s("Turn selected draft text into a web link", "Ctrl + K", "Cmd + K"),
        s("Make selected draft text bold", "Ctrl + B", "Cmd + B"),
      ] },
      { id: "navigation", label: "Navigation", shortcuts: [
        s("Jump straight to your inbox", "g then i", "g then i"),
        s("Jump to conversations you starred", "g then s", "g then s"),
        s("Jump to mail you have sent", "g then t", "g then t"),
        s("Jump to your saved drafts", "g then d", "g then d"),
        s("Jump to every message, archived ones included", "g then a", "g then a"),
        s("Return from a message to the message list", "u", "u"),
        s("Move the cursor to a newer conversation", "k", "k"),
        s("Move the cursor to an older conversation", "j", "j"),
      ] },
      { id: "actions-labels", label: "Actions & Labels", shortcuts: [
        s("Archive the selected conversation — file it out of the inbox", "e", "e"),
        s("Send the selected conversation to the trash", "#", "#"),
        s("Flag the selected conversation as spam", "!", "!"),
        s("Flag the selected conversation as already read", "Shift + I", "Shift + I"),
        s("Flag the selected conversation as not yet read", "Shift + U", "Shift + U"),
        s("Open the menu for applying a label", "l", "l"),
        s("Open the menu for moving to a folder or label", "v", "v"),
      ] },
      { id: "reading", label: "Reading", shortcuts: [
        s("Answer the sender of the open message", "r", "r"),
        s("Answer everyone on the open message", "a", "a"),
        s("Pass the open message on to someone else", "f", "f"),
      ] },
    ],
  },
  {
    slug: "excel",
    name: "Microsoft Excel",
    vendor: "Microsoft",
    version: "Microsoft 365 and Office",
    verified: "2026-12-20",
    source: "https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-excel-1798d9d5-842a-42b8-9c99-9b7213f0040f",
    blurb: "For people who live in spreadsheets: formatting, navigation, and formula moves that keep your hands off the mouse.",
    note: "This sheet leads with the Windows list, verified in full against Microsoft's documentation. Mac combos appear only where Microsoft's Mac documentation confirms them — that column grows as verification continues, and an empty Mac cell means unverified, never invented.",
    categories: [
      { id: "essentials", label: "Essentials", shortcuts: [
        s("Open an existing workbook", "Ctrl + O", "Cmd + O"),
        s("Save the workbook", "Ctrl + S", "Cmd + S"),
        s("Close the current workbook", "Ctrl + W", "Cmd + W"),
        s("Copy the selected cells", "Ctrl + C", "Cmd + C"),
        s("Cut the selected cells", "Ctrl + X", "Cmd + X"),
        s("Paste what you copied or cut", "Ctrl + V", "Cmd + V"),
        s("Undo your last action", "Ctrl + Z", "Cmd + Z"),
      ] },
      { id: "formatting", label: "Formatting", shortcuts: [
        s("Make the selection bold, or unbold it", "Ctrl + B", "Cmd + B"),
        s("Make the selection italic, or unitalicise it", "Ctrl + I", null),
        s("Underline the selection, or remove the underline", "Ctrl + U", null),
        s("Open the Format Cells dialog", "Ctrl + 1", "Cmd + 1"),
        s("Format numbers as currency with two decimals", "Ctrl + Shift + $", null),
        s("Format numbers as percentages with no decimals", "Ctrl + Shift + %", null),
        s("Format values as a date with day, month, and year", "Ctrl + Shift + #", null),
        s("Copy the top cell of a range down into the cells below", "Ctrl + D", "Cmd + D"),
      ] },
      { id: "navigation-selection", label: "Navigation & Selection", shortcuts: [
        s("Jump to the start of the worksheet", "Ctrl + Home", null),
        s("Jump to the last used cell on the sheet", "Ctrl + End", null),
        s("Jump to the edge of the current data in an arrow direction", "Ctrl + Arrow Key", null),
        s("Select the whole column of the active cell", "Ctrl + Space", null),
        s("Select the whole row of the active cell", "Shift + Space", null),
        s("Select the whole worksheet, or the current data region", "Ctrl + A", "Cmd + A"),
      ] },
      { id: "formulas-data", label: "Formulas & Data", shortcuts: [
        s("Insert an AutoSum formula", "Alt + =", null),
        s("Open the Insert Function dialog", "Shift + F3", null),
        s("Cycle a selected reference between relative and absolute forms", "F4", null),
        s("Recalculate every worksheet in all open workbooks", "F9", null),
        s("Turn the selected range into a table", "Ctrl + T", null),
        s("Fill the column by recognising a pattern in neighbouring data", "Ctrl + E", null),
        s("Enter today's date in the cell", "Ctrl + ;", null),
      ] },
      { id: "sheets-workbooks", label: "Sheets & Workbooks", shortcuts: [
        s("Move to the next sheet in the workbook", "Ctrl + Page Down", null),
        s("Move to the previous sheet in the workbook", "Ctrl + Page Up", null),
        s("Insert a new worksheet", "Shift + F11", null),
        s("Hide the selected rows", "Ctrl + 9", null),
        s("Hide the selected columns", "Ctrl + 0", null),
      ] },
    ],
  },
  {
    slug: "microsoft-word",
    name: "Microsoft Word",
    vendor: "Microsoft",
    version: "Microsoft 365 and Office",
    verified: "2026-12-20",
    source: "https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2",
    blurb: "Styles, structure, and review shortcuts — the set that separates typing from word processing.",
    categories: [
      { id: "essentials", label: "Essentials", shortcuts: [
        s("Start a new blank document", "Ctrl + N", "Cmd + N"),
        s("Open an existing document", "Ctrl + O", "Cmd + O"),
        s("Save the document", "Ctrl + S", "Cmd + S"),
        s("Close the document", "Ctrl + W", "Cmd + W"),
        s("Print the document", "Ctrl + P", "Cmd + P"),
        s("Undo your last action", "Ctrl + Z", "Cmd + Z"),
        s("Redo an action you undid", "Ctrl + Y", "Cmd + Y"),
      ] },
      { id: "formatting", label: "Formatting", shortcuts: [
        s("Make the selection bold, or unbold it", "Ctrl + B", "Cmd + B"),
        s("Make the selection italic, or unitalicise it", "Ctrl + I", "Cmd + I"),
        s("Underline the selection, or remove the underline", "Ctrl + U", "Cmd + U"),
        s("Centre the paragraph", "Ctrl + E", "Cmd + E"),
        s("Align the paragraph to the left", "Ctrl + L", "Cmd + L"),
        s("Align the paragraph to the right", "Ctrl + R", "Cmd + R"),
        s("Spread the paragraph evenly between both margins", "Ctrl + J", "Cmd + J"),
        s("Open the Font dialog", "Ctrl + D", null),
      ] },
      { id: "navigation", label: "Navigation", shortcuts: [
        s("Search the document from the Navigation pane", "Ctrl + F", "Cmd + F"),
        s("Find text and replace it with something else", "Ctrl + H", "Ctrl + H"),
        s("Jump to a chosen page, bookmark, or other spot", "Ctrl + G", "Cmd + Option + G"),
        s("Jump to the very start of the document", "Ctrl + Home", null),
        s("Jump to the very end of the document", "Ctrl + End", null),
        s("Move the cursor one word to the left", "Ctrl + Left Arrow", "Option + Left Arrow"),
      ] },
      { id: "styles-structure", label: "Styles & Structure", shortcuts: [
        s("Apply the Normal style", "Ctrl + Shift + N", "Cmd + Shift + N"),
        s("Apply the Heading 1 style", "Ctrl + Alt + 1", "Cmd + Option + 1"),
        s("Apply the Heading 2 style", "Ctrl + Alt + 2", null),
        s("Apply the Heading 3 style", "Ctrl + Alt + 3", null),
        s("Set the paragraph to single line spacing", "Ctrl + 1", "Cmd + 1"),
        s("Set the paragraph to double line spacing", "Ctrl + 2", null),
        s("Start a new page at the cursor", "Ctrl + Enter", null),
      ] },
      { id: "review-references", label: "Review & References", shortcuts: [
        s("Add a comment at the cursor or selection", "Ctrl + Alt + M", null),
        s("Switch change tracking on or off", "Ctrl + Shift + E", "Cmd + Shift + E"),
        s("Insert a footnote at the cursor", "Ctrl + Alt + F", null),
        s("Insert an endnote at the cursor", "Ctrl + Alt + D", null),
        s("Insert or edit a hyperlink", "Ctrl + K", "Cmd + K"),
        s("Cycle the selection through upper, lower, and title case", "Shift + F3", "Shift + F3"),
      ] },
    ],
  },
  {
    slug: "vs-code",
    name: "Visual Studio Code",
    vendor: "Microsoft",
    version: "Current release (checked December 2026)",
    verified: "2026-12-20",
    source: "https://code.visualstudio.com/docs/reference/default-keybindings",
    blurb: "The command palette, the terminal, and a second cursor wherever you need one — VS Code's working core.",
    note: "A few Mac bindings genuinely use Ctrl instead of Cmd — going to a line (Ctrl + G) and toggling the terminal (Ctrl + `) among them. Where this sheet shows Ctrl on the Mac side, that is the real binding, not a typo.",
    categories: [
      { id: "essentials", label: "Essentials", shortcuts: [
        s("Open the command palette and run any command", "Ctrl + Shift + P", "Cmd + Shift + P"),
        s("Jump to a file by typing part of its name", "Ctrl + P", "Cmd + P"),
        s("Create a new untitled file", "Ctrl + N", "Cmd + N"),
        s("Save the current file", "Ctrl + S", "Cmd + S"),
        s("Open the settings editor", "Ctrl + ,", "Cmd + ,"),
      ] },
      { id: "editing", label: "Editing", shortcuts: [
        s("Delete the current line", "Ctrl + Shift + K", "Cmd + Shift + K"),
        s("Move the current line down", "Alt + Down Arrow", "Option + Down Arrow"),
        s("Duplicate the current line below", "Shift + Alt + Down Arrow", "Shift + Option + Down Arrow"),
        s("Start a new line below without splitting this one", "Ctrl + Enter", "Cmd + Enter"),
        s("Comment or uncomment the current line", "Ctrl + /", "Cmd + /"),
        s("Format the whole document", "Shift + Alt + F", "Shift + Option + F"),
      ] },
      { id: "navigation", label: "Navigation", shortcuts: [
        s("Jump straight to a line number", "Ctrl + G", "Ctrl + G"),
        s("Jump to where a symbol is defined", "F12", "F12"),
        s("Jump to a symbol in the current file", "Ctrl + Shift + O", "Cmd + Shift + O"),
        s("Show the list of errors and warnings", "Ctrl + Shift + M", "Cmd + Shift + M"),
        s("Go back to the previous editor location", "Alt + Left Arrow", "Ctrl + -"),
      ] },
      { id: "search-replace", label: "Search & Replace", shortcuts: [
        s("Find text in the current file", "Ctrl + F", "Cmd + F"),
        s("Find and replace in the current file", "Ctrl + H", "Option + Cmd + F"),
        s("Search across all files in the workspace", "Ctrl + Shift + F", "Cmd + Shift + F"),
        s("Replace across all files in the workspace", "Ctrl + Shift + H", "Cmd + Shift + H"),
      ] },
      { id: "terminal-panels", label: "Terminal & Panels", shortcuts: [
        s("Show or hide the integrated terminal", "Ctrl + `", "Ctrl + `"),
        s("Show or hide the side bar", "Ctrl + B", "Cmd + B"),
        s("Show the Explorer view", "Ctrl + Shift + E", "Cmd + Shift + E"),
        s("Toggle full screen", "F11", "Ctrl + Cmd + F"),
      ] },
      { id: "multi-cursor-selection", label: "Multi-cursor & Selection", shortcuts: [
        s("Add the next match of the selection as another cursor", "Ctrl + D", "Cmd + D"),
        s("Select every occurrence of the current selection", "Ctrl + Shift + L", "Cmd + Shift + L"),
        s("Add another cursor on the line below", "Ctrl + Alt + Down Arrow", "Option + Cmd + Down Arrow"),
        s("Select the entire current line", "Ctrl + L", "Cmd + L"),
      ] },
    ],
  },
  {
    slug: "windows-11",
    name: "Windows 11",
    vendor: "Microsoft",
    version: "Windows 11",
    verified: "2026-12-20",
    source: "https://support.microsoft.com/en-us/windows/keyboard-shortcuts-in-windows-dcc61a57-8ff0-cffe-9796-cb9706c75eec",
    blurb: "Snap windows, wrangle virtual desktops, and grab screenshots — the whole operating system from the keyboard.",
    note: "Every combo here leans on the Windows key, shown as Win. One first-run quirk: clipboard history (Win + V) asks you to switch it on the first time you call it up.",
    categories: [
      { id: "essentials", label: "Essentials", shortcuts: [
        s("Switch between open windows", "Alt + Tab", null),
        s("Close the active window", "Alt + F4", null),
        s("Open Task Manager directly", "Ctrl + Shift + Esc", null),
        s("Lock your PC", "Win + L", null),
        s("Open File Explorer", "Win + E", null),
        s("Open Settings", "Win + I", null),
        s("Show or hide the desktop", "Win + D", null),
      ] },
      { id: "window-management-snap", label: "Window Management & Snap", shortcuts: [
        s("Snap the window to the left half of the screen", "Win + Left Arrow", null),
        s("Snap the window to the right half of the screen", "Win + Right Arrow", null),
        s("Maximise the active window", "Win + Up Arrow", null),
        s("Open the snap layouts picker", "Win + Z", null),
        s("Move the window to the monitor on the left", "Win + Shift + Left Arrow", null),
        s("Minimise all windows", "Win + M", null),
      ] },
      { id: "virtual-desktops-taskbar", label: "Virtual Desktops & Taskbar", shortcuts: [
        s("Open Task View to see windows and desktops", "Win + Tab", null),
        s("Create a new virtual desktop", "Win + Ctrl + D", null),
        s("Switch to the virtual desktop on the right", "Win + Ctrl + Right Arrow", null),
        s("Close the virtual desktop you are using", "Win + Ctrl + F4", null),
        s("Open or switch to the pinned app in that taskbar position", "Win + Number", null),
      ] },
      { id: "screenshots-clipboard", label: "Screenshots & Clipboard", shortcuts: [
        s("Capture a selected region of the screen", "Win + Shift + S", null),
        s("Capture the full screen and save it as a file", "Win + PrtScn", null),
        s("Open clipboard history to pick a past item", "Win + V", null),
        s("Capture the active window to the clipboard", "Alt + PrtScn", null),
        s("Record a selected region of the screen as video", "Win + Shift + R", null),
      ] },
      { id: "accessibility-input", label: "Accessibility & Input", shortcuts: [
        s("Open the emoji panel", "Win + .", null),
        s("Start voice dictation", "Win + H", null),
        s("Turn on Narrator", "Win + Ctrl + Enter", null),
        s("Zoom in with Magnifier", "Win + +", null),
        s("Open the Accessibility section of Settings", "Win + U", null),
      ] },
    ],
  },
  {
    slug: "macos",
    name: "macOS",
    vendor: "Apple",
    version: "Current macOS (Apple Support)",
    verified: "2026-12-20",
    source: "https://support.apple.com/en-us/HT201236",
    blurb: "The system-wide keys every Mac owner should have in their fingers — Finder, screenshots, and the fastest way around the OS.",
    note: "Apple prints the Command key as a symbol in its own docs; this sheet spells it Cmd so every sheet prints, searches, and reads aloud the same way.",
    categories: [
      { id: "essentials", label: "Essentials", shortcuts: [
        s("Copy the selected item", null, "Cmd + C"),
        s("Paste what you copied or cut", null, "Cmd + V"),
        s("Undo the last action", null, "Cmd + Z"),
        s("Select everything in the current view or document", null, "Cmd + A"),
        s("Save the current document", null, "Cmd + S"),
        s("Print the current document", null, "Cmd + P"),
        s("Quit the current app", null, "Cmd + Q"),
      ] },
      { id: "finder", label: "Finder", shortcuts: [
        s("Create a new folder in Finder", null, "Shift + Cmd + N"),
        s("Duplicate the selected files", null, "Cmd + D"),
        s("Show info for a selected file", null, "Cmd + I"),
        s("Jump straight to a folder by typing its path", null, "Shift + Cmd + G"),
        s("Move the selected item to the Trash", null, "Cmd + Delete"),
      ] },
      { id: "screenshots", label: "Screenshots & Screen Capture", shortcuts: [
        s("Open the screenshot and recording toolbar", null, "Shift + Cmd + 5"),
        s("Capture the whole screen", null, "Shift + Cmd + 3"),
        s("Capture a portion of the screen you select", null, "Shift + Cmd + 4"),
      ] },
      { id: "windows-apps", label: "Windows & Apps", shortcuts: [
        s("Switch to the most recently used open app", null, "Cmd + Tab"),
        s("Cycle through the windows of the app you are using", null, "Cmd + `"),
        s("Minimise the front window to the Dock", null, "Cmd + M"),
        s("Force a stuck app to quit", null, "Option + Cmd + Esc"),
        s("Toggle full screen for the current app", null, "Ctrl + Cmd + F"),
      ] },
      { id: "text-editing", label: "Text Editing", shortcuts: [
        s("Make the selected text bold, or toggle bold", null, "Cmd + B"),
        s("Make the selected text italic, or toggle italics", null, "Cmd + I"),
        s("Underline the selected text, or toggle underlining", null, "Cmd + U"),
        s("Delete the whole word to the left of the cursor", null, "Option + Delete"),
      ] },
      { id: "spotlight-system", label: "Spotlight & System", shortcuts: [
        s("Show or hide Spotlight search", null, "Cmd + Space"),
        s("Lock your screen right away", null, "Ctrl + Cmd + Q"),
        s("Log out of your user account", null, "Shift + Cmd + Q"),
        s("Open the viewer for emoji and symbols", null, "Ctrl + Cmd + Space"),
      ] },
    ],
  },
  {
    slug: "google-chrome",
    name: "Google Chrome",
    vendor: "Google",
    version: "Current Chrome (web)",
    verified: "2026-12-20",
    source: "https://support.google.com/chrome/answer/157179",
    blurb: "Tab-wrangling and page moves for the browser most of the web happens in.",
    categories: [
      { id: "tabs-windows", label: "Tabs & Windows", shortcuts: [
        s("Open a new tab and go to it", "Ctrl + T", "Cmd + T"),
        s("Bring back closed tabs in the order they closed", "Ctrl + Shift + T", "Cmd + Shift + T"),
        s("Open a new Chrome window", "Ctrl + N", "Cmd + N"),
        s("Open a new window in Incognito mode", "Ctrl + Shift + N", "Cmd + Shift + N"),
        s("Close the current tab", "Ctrl + W", "Cmd + W"),
        s("Close the current window", "Ctrl + Shift + W", "Cmd + Shift + W"),
        s("Move to the next open tab", "Ctrl + Tab", "Cmd + Option + Right Arrow"),
      ] },
      { id: "navigation", label: "Navigation", shortcuts: [
        s("Go back to the previous page in this tab", "Alt + Left Arrow", "Cmd + ["),
        s("Go forward to the next page in this tab", "Alt + Right Arrow", "Cmd + ]"),
        s("Open your home page in the current tab", "Alt + Home", "Cmd + Shift + H"),
        s("Stop the page from loading", "Esc", "Esc"),
      ] },
      { id: "page-actions", label: "Page Actions", shortcuts: [
        s("Search for text on the current page", "Ctrl + F", "Cmd + F"),
        s("Print the current page", "Ctrl + P", "Cmd + P"),
        s("Save the current page", "Ctrl + S", "Cmd + S"),
        s("Reload the page without using cached content", "Ctrl + Shift + R", "Cmd + Shift + R"),
        s("Make everything on the page bigger", "Ctrl + +", "Cmd + +"),
        s("Make everything on the page smaller", "Ctrl + -", "Cmd + -"),
        s("Return the page zoom to its default size", "Ctrl + 0", "Cmd + 0"),
      ] },
      { id: "address-bar-search", label: "Address Bar & Search", shortcuts: [
        s("Jump straight to the address bar", "Ctrl + L", "Cmd + L"),
        s("Wrap a typed name in www. and .com and open it", "Ctrl + Enter", "Ctrl + Return"),
      ] },
      { id: "bookmarks-tools", label: "Bookmarks & Tools", shortcuts: [
        s("Bookmark the current page", "Ctrl + D", "Cmd + D"),
        s("Bookmark all open tabs into a new folder", "Ctrl + Shift + D", "Cmd + Shift + D"),
        s("Show or hide the bookmarks bar", "Ctrl + Shift + B", "Cmd + Shift + B"),
        s("Open the bookmark manager", "Ctrl + Shift + O", "Cmd + Option + B"),
        s("Open your history in a new tab", "Ctrl + H", "Cmd + Y"),
        s("Open your downloads in a new tab", "Ctrl + J", "Cmd + Shift + J"),
        s("Open the developer tools", "Ctrl + Shift + J", "Cmd + Option + I"),
        s("Open the options for clearing browsing data", "Ctrl + Shift + Delete", "Cmd + Shift + Delete"),
      ] },
    ],
  },
  {
    slug: "slack",
    name: "Slack",
    vendor: "Slack",
    version: "Desktop & web app (checked December 2026)",
    verified: "2026-12-20",
    source: "https://slack.com/help/articles/201374536-Slack-keyboard-shortcuts",
    blurb: "Jump between channels, clear the unread pile, and run huddles without leaving the keyboard.",
    note: "Slack's single-key shortcuts — T, E, R, P — act on the message in focus. Click a message or arrow to it first; they do nothing while you are typing in the composer.",
    categories: [
      { id: "essentials", label: "Essentials", shortcuts: [
        s("Start writing a new message", "Ctrl + N", "Cmd + N"),
        s("Open your preferences", "Ctrl + ,", "Cmd + ,"),
        s("Set your status", "Ctrl + Shift + Y", "Cmd + Shift + Y"),
        s("Upload a file from your computer", "Ctrl + O", "Cmd + O"),
        s("Open the People view", "Ctrl + Shift + E", "Cmd + Shift + E"),
        s("Toggle full-screen view", "F11", "Ctrl + Cmd + F"),
      ] },
      { id: "navigation", label: "Navigation", shortcuts: [
        s("Jump to the previous unread channel or DM", "Alt + Shift + Up Arrow", "Option + Shift + Up Arrow"),
        s("Jump to the next unread channel or DM", "Alt + Shift + Down Arrow", "Option + Shift + Down Arrow"),
        s("Go to the previous channel or DM in the sidebar", "Alt + Up Arrow", "Option + Up Arrow"),
        s("Browse the channel list", "Ctrl + Shift + L", "Cmd + Shift + L"),
        s("Open the Threads view", "Ctrl + Shift + T", "Cmd + Shift + T"),
        s("Open the All Unreads view", "Ctrl + Shift + A", "Cmd + Shift + A"),
      ] },
      { id: "messages-threads", label: "Messages & Threads", shortcuts: [
        s("Reply to, or open a thread on, the focused message", "T", "T"),
        s("Edit a message you sent", "E", "E"),
        s("Pin or unpin the focused message", "P", "P"),
        s("React to the focused message with an emoji", "R", "R"),
        s("Add a line break without sending", "Shift + Enter", "Shift + Enter"),
        s("Make the selected text bold", "Ctrl + B", "Cmd + B"),
        s("Mark everything in the current conversation as read", "Esc", "Esc"),
        s("Mark all messages everywhere as read", "Shift + Esc", "Shift + Esc"),
      ] },
      { id: "search-mentions", label: "Search & Mentions", shortcuts: [
        s("Start a search", "Ctrl + K", "Cmd + K"),
        s("Search inside the current conversation", "Ctrl + F", "Cmd + F"),
        s("Open the Activity view for mentions and reactions", "Ctrl + Shift + M", "Cmd + Shift + M"),
      ] },
      { id: "calls-huddles", label: "Calls & Huddles", shortcuts: [
        s("Start, join, leave, or end a huddle", "Ctrl + Shift + H", "Cmd + Shift + H"),
        s("Mute or unmute yourself in a huddle", "Ctrl + Shift + Space", "Cmd + Shift + Space"),
      ] },
    ],
  },
  {
    slug: "photoshop",
    name: "Adobe Photoshop",
    vendor: "Adobe",
    version: "Photoshop on desktop (Adobe's list, updated September 2026)",
    verified: "2026-12-20",
    source: "https://helpx.adobe.com/content/dam/help/en/photoshop/using/default-keyboard-shortcuts/photoshop-keyboard-shortcuts.pdf",
    blurb: "Tool keys, layer moves, and selection staples — the core set that makes Photoshop feel like an instrument instead of a menu maze.",
    note: "Photoshop's complete shortcut list runs to hundreds of entries; this sheet is the working core. The full list lives inside Photoshop itself, in its Keyboard Shortcuts dialog — which has its own shortcut, listed under Essentials.",
    categories: [
      { id: "tools", label: "Tools", shortcuts: [
        s("Pick up the Move tool", "V", "V"),
        s("Pick up the Marquee selection tools", "M", "M"),
        s("Pick up the Lasso tools", "L", "L"),
        s("Pick up the Quick Selection and Magic Wand tools", "W", "W"),
        s("Pick up the Crop tool", "C", "C"),
        s("Pick up the Eyedropper tool", "I", "I"),
        s("Pick up the Brush tool", "B", "B"),
        s("Pick up the Type tool", "T", "T"),
      ] },
      { id: "essentials", label: "Essentials", shortcuts: [
        s("Create a new document", "Ctrl + N", "Cmd + N"),
        s("Save the document", "Ctrl + S", "Cmd + S"),
        s("Undo the last command", "Ctrl + Z", "Cmd + Z"),
        s("Free Transform the current layer or selection", "Ctrl + T", "Cmd + T"),
        s("Open the Keyboard Shortcuts dialog", "Alt + Shift + Ctrl + K", "Cmd + Option + Shift + K"),
      ] },
      { id: "layers", label: "Layers", shortcuts: [
        s("Create a new layer", "Ctrl + Shift + N", "Cmd + Shift + N"),
        s("Copy the layer or selection to a new layer", "Ctrl + J", "Cmd + J"),
        s("Group the selected layers", "Ctrl + G", "Cmd + G"),
        s("Create or release a clipping mask", "Ctrl + Alt + G", "Cmd + Option + G"),
        s("Merge all visible layers into one", "Ctrl + Shift + E", "Cmd + Shift + E"),
      ] },
      { id: "selections", label: "Selections", shortcuts: [
        s("Select everything", "Ctrl + A", "Cmd + A"),
        s("Clear the current selection", "Ctrl + D", "Cmd + D"),
        s("Bring back the last selection", "Ctrl + Shift + D", "Cmd + Shift + D"),
        s("Invert the current selection", "Ctrl + Shift + I", "Cmd + Shift + I"),
      ] },
      { id: "views-zoom", label: "Views & Zoom", shortcuts: [
        s("Fit the image to the window", "Ctrl + 0", "Cmd + 0"),
        s("View the image at 100 percent", "Ctrl + 1", "Cmd + 1"),
        s("Zoom in on the image", "Ctrl + +", "Cmd + +"),
        s("Cycle through the screen modes", "F", "F"),
      ] },
      { id: "brushes-painting", label: "Brushes & Painting", shortcuts: [
        s("Make the brush smaller", "[", "["),
        s("Make the brush bigger", "]", "]"),
        s("Reset colors to the default black and white", "D", "D"),
        s("Swap the foreground and background colors", "X", "X"),
      ] },
    ],
  },
];

/** "2026-12-20" → "December 20, 2026" (parsed by hand — no timezone drift). */
export function formatVerified(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${months[(m ?? 1) - 1]} ${d}, ${y}`;
}

export function getCheatSheet(slug: string): CheatSheet | undefined {
  return CHEAT_SHEETS.find((sheet) => sheet.slug === slug);
}

export function sheetShortcutCount(sheet: CheatSheet): number {
  return sheet.categories.reduce((n, c) => n + c.shortcuts.length, 0);
}

export function totalShortcutCount(): number {
  return CHEAT_SHEETS.reduce((n, sheet) => n + sheetShortcutCount(sheet), 0);
}

export interface ShortcutHit {
  sheetSlug: string;
  sheetName: string;
  category: string;
  shortcut: Shortcut;
}

/** The Shortcut Finder's engine: type what you want to DO ("archive", "bold",
    "new tab") or the keys themselves ("ctrl shift") and get matching
    shortcuts across every sheet. Pure and testable. */
export function searchShortcuts(query: string, limit = 40): ShortcutHit[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const terms = q.split(/\s+/).filter(Boolean);
  const hits: ShortcutHit[] = [];
  for (const sheet of CHEAT_SHEETS) {
    for (const category of sheet.categories) {
      for (const shortcut of category.shortcuts) {
        const haystack = [
          shortcut.do,
          shortcut.win ?? "",
          shortcut.mac ?? "",
          sheet.name,
          category.label,
        ].join(" ").toLowerCase();
        if (terms.every((t) => haystack.includes(t))) {
          hits.push({ sheetSlug: sheet.slug, sheetName: sheet.name, category: category.label, shortcut });
          if (hits.length >= limit) return hits;
        }
      }
    }
  }
  return hits;
}
