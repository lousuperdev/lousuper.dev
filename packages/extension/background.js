// POCKET KNIFE background service worker — right-click menus.
// A popup cannot be opened programmatically, so the selection menu opens
// the matching full tool on lousuper.dev in a new tab instead.
"use strict";

const SITE = "https://lousuper.dev";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "lousuper-open-selection",
    title: "Open in lousuper.dev",
    contexts: ["selection"],
  });
  chrome.contextMenus.create({
    id: "lousuper-open-site",
    title: "Open lousuper.dev",
    contexts: ["action", "page"],
  });
});

function slugForSelection(text) {
  const trimmed = (text || "").trim();
  // JWT: three base64url segments separated by dots, header starts with eyJ.
  if (/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(trimmed)) {
    return "jwt-decoder";
  }
  // JSON: starts with { or [ and parses.
  if (/^[{[]/.test(trimmed)) {
    try {
      JSON.parse(trimmed);
      return "json-formatter";
    } catch {
      // Fall through to the default.
    }
  }
  return "hash-generator";
}

chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId === "lousuper-open-selection") {
    const slug = slugForSelection(info.selectionText);
    chrome.tabs.create({ url: `${SITE}/tools/${slug}` });
  } else if (info.menuItemId === "lousuper-open-site") {
    chrome.tabs.create({ url: SITE });
  }
});
