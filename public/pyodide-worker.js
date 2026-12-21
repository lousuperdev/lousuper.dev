/* Code Lab Studio — Pyodide worker.
 *
 * Runs Python (CPython compiled to WebAssembly) off the main thread.
 * The Pyodide runtime itself is downloaded once from the jsDelivr CDN;
 * user code is posted to this worker and never leaves the browser.
 *
 * Protocol:
 *   in:  { id, code }
 *   out: { id, lines: [{ level: "log" | "error", text }], error: string | null }
 *   in:  { type: "loadPackages", packages: string[] }
 *   out: { type: "packagesLoaded", packages: string[] }
 *        { type: "packagesError", packages: string[], error: string }
 */
/* global loadPyodide */
importScripts("https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.js");

var pyodideReady = null;

function getPyodide() {
  if (!pyodideReady) {
    pyodideReady = loadPyodide({
      indexURL: "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/",
    });
  }
  return pyodideReady;
}

self.onmessage = async function (event) {
  var data = event.data || {};

  // Optional scientific packages (numpy, pandas, matplotlib, …) load on
  // demand from the same jsDelivr CDN Pyodide itself came from.
  if (data.type === "loadPackages") {
    var packages = Array.isArray(data.packages) ? data.packages : [];
    try {
      var pyodideForPackages = await getPyodide();
      await pyodideForPackages.loadPackage(packages);
      self.postMessage({ type: "packagesLoaded", packages: packages });
    } catch (err) {
      self.postMessage({
        type: "packagesError",
        packages: packages,
        error: String(err && err.message ? err.message : err),
      });
    }
    return;
  }

  var id = data.id;
  var code = typeof data.code === "string" ? data.code : "";
  var lines = [];
  try {
    var pyodide = await getPyodide();
    pyodide.setStdout({
      batched: function (text) {
        lines.push({ level: "log", text: text });
      },
    });
    pyodide.setStderr({
      batched: function (text) {
        lines.push({ level: "error", text: text });
      },
    });
    await pyodide.runPythonAsync(code);
    self.postMessage({ id: id, lines: lines, error: null });
  } catch (err) {
    self.postMessage({
      id: id,
      lines: lines,
      error: String(err && err.message ? err.message : err),
    });
  }
};
