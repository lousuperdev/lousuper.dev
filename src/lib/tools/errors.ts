// Error Decoder library: a data-driven pattern library that turns raw
// error messages and stack traces into plain-English explanations,
// likely causes, and concrete fixes. Patterns are ordered — the most
// specific ones come first, broad fallbacks last.

export type ErrorLanguage = "javascript" | "python" | "generic";

export interface ErrorPattern {
  id: string;
  language: ErrorLanguage | "any";
  /** Tested against the full pasted text. */
  match: RegExp;
  title: string;
  summary: string;
  causes: string[];
  fixes: string[];
}

export interface StackFrame {
  raw: string;
  file?: string;
  line?: number;
  column?: number;
  func?: string;
}

export interface ErrorAnalysis {
  language: ErrorLanguage;
  /** The error class/name if one could be read off the text (e.g. "TypeError"). */
  errorName?: string;
  title: string;
  summary: string;
  causes: string[];
  fixes: string[];
  frames: StackFrame[];
  matchedPatternId?: string;
}

export const ERROR_PATTERNS: ErrorPattern[] = [
  // ---------------------------------------------------------- JavaScript
  {
    id: "js-undefined-property",
    language: "javascript",
    match: /Cannot read propert(?:y|ies) of (undefined|null)/,
    title: "Reading a property of nothing",
    summary:
      "Your code tried to read a property (like .name or .length) on a value that is undefined or null. The variable exists, but it holds nothing — so there is nothing to read a property from.",
    causes: [
      "A function returned undefined because a lookup failed (an array .find() with no match is the classic).",
      "Data has not loaded yet — an API call or async function has not finished when the code runs.",
      "A property you expected on an object is missing, so the chain broke one step earlier.",
      "An optional value was never initialized before use.",
    ],
    fixes: [
      "Log the value right before the failing line to see what it actually is.",
      "Use optional chaining (obj?.prop) or a fallback (value ?? default) where the value is legitimately optional.",
      "Guard early: if (!value) return / show a loading state before rendering or using the data.",
      "Check the line in the stack trace — the frame at the top is where the nothing-value was touched.",
    ],
  },
  {
    id: "js-set-property-of-null",
    language: "javascript",
    match: /Cannot set propert(?:y|ies) of (undefined|null)/,
    title: "Setting a property on nothing",
    summary:
      "Your code tried to assign a property on a value that is undefined or null. Usually this is a DOM element that was not found, or an object that was never created.",
    causes: [
      "document.querySelector / getElementById returned null because the element does not exist (yet, or a typo'd selector).",
      "The script ran before the DOM was parsed, so the element was not on the page.",
      "An object you planned to fill in was never initialized.",
    ],
    fixes: [
      "Print the selector result before assigning — confirm the element exists.",
      "Move the script after the element, or wrap it in a DOMContentLoaded listener.",
      "Initialize the object first (const obj = {}) before setting properties on it.",
    ],
  },
  {
    id: "js-not-a-function",
    language: "javascript",
    match: /is not a function/,
    title: "Calling something that is not a function",
    summary:
      "Your code put parentheses after a value that is not callable. The name exists, but what it holds is a string, an object, undefined — anything except a function.",
    causes: [
      "A typo: the method name is close to a real one but not quite (e.g. .foreach instead of .forEach).",
      "You imported the wrong thing — a default import where a named export was needed, or vice versa.",
      "The value is data, not a method: obj.method is a property you defined as a value.",
      "A library API changed between versions and the method moved or was renamed.",
    ],
    fixes: [
      "console.log(typeof thing) right before the call to see what you actually have.",
      "Check the import statement against the library's actual exports.",
      "If it is your own object, confirm the method is defined as a function, not a value.",
    ],
  },
  {
    id: "js-not-defined",
    language: "javascript",
    match: /ReferenceError: .* is not defined/,
    title: "Using a name that does not exist",
    summary:
      "JavaScript met a variable or function name that was never declared in any reachable scope. Unlike reading a missing property, using a bare unknown name is an immediate error.",
    causes: [
      "A typo in the variable or function name.",
      "The declaration is in another scope — inside a block, function, or module that this code cannot see.",
      "A missing import, or a script/library that failed to load.",
      "The variable is used before its let/const declaration line runs (see also the temporal dead zone error).",
    ],
    fixes: [
      "Search your code for the exact name — check spelling and capitalization.",
      "Add the missing import or declaration, or move the declaration into a shared scope.",
      "In the browser, check the Network tab: a 404'd script means everything it defined is missing.",
    ],
  },
  {
    id: "js-tdz",
    language: "javascript",
    match: /Cannot access .* before initialization/,
    title: "Used before its declaration ran (temporal dead zone)",
    summary:
      "A let or const variable was touched before the line that declares it had executed. The name is known to the engine, but it is in a locked 'dead zone' until the declaration runs.",
    causes: [
      "Code earlier in the same scope (often a function called too early) references the variable.",
      "A circular import: module A uses something from module B while B is still initializing A.",
      "A class extends or references another class declared further down the file.",
    ],
    fixes: [
      "Move the declaration above the first use.",
      "If imports are circular, break the cycle — move the shared piece into a third module.",
      "Call the function after the declarations instead of during module setup.",
    ],
  },
  {
    id: "js-const-assign",
    language: "javascript",
    match: /Assignment to constant variable/,
    title: "Reassigning a const",
    summary: "A variable declared with const was given a new value. const bindings cannot be reassigned after creation.",
    causes: [
      "A loop counter or accumulator was declared const out of habit.",
      "Code merged from two places assigns the same name twice.",
    ],
    fixes: [
      "Change const to let for anything that gets reassigned.",
      "If you meant to mutate an object or array held by a const, that is allowed — only reassigning the binding itself is not.",
    ],
  },
  {
    id: "js-call-stack",
    language: "javascript",
    match: /Maximum call stack size exceeded/,
    title: "Infinite recursion",
    summary:
      "Functions kept calling functions until the engine ran out of stack. Almost always something is calling itself — directly or in a loop of calls — without ever reaching a stopping condition.",
    causes: [
      "A recursive function whose base case is missing, wrong, or never reached.",
      "Two functions that call each other endlessly.",
      "A setter/getter or event handler that triggers itself (e.g. setting a property inside its own setter).",
      "A React component that setStates during render, re-rendering forever.",
    ],
    fixes: [
      "Name the function(s) in the repeating stack frames — that is your cycle.",
      "Check the base case: does the input actually shrink toward it on every call?",
      "Add a temporary counter/log at the top of the suspect function to watch the arguments repeat.",
    ],
  },
  {
    id: "js-syntax-unexpected-token",
    language: "javascript",
    match: /SyntaxError: Unexpected (token|end of input|identifier|string)/,
    title: "The parser hit something it did not expect",
    summary:
      "JavaScript could not even parse the file — it found a character or keyword where the grammar says something else belongs. Nothing in the file runs until this is fixed.",
    causes: [
      "A missing or extra bracket, paren, comma, or semicolon somewhere above the reported line.",
      "JSON pasted where JavaScript was expected (or a trailing comma in strict JSON).",
      "JSX written in a plain .js file, or TypeScript syntax in a file the toolchain treats as JavaScript.",
      "Smart quotes or other invisible characters pasted from a rich-text editor.",
    ],
    fixes: [
      "Look a few lines above the reported position — the real mistake is usually just before it.",
      "Count brackets in the enclosing block; an editor's bracket matcher helps.",
      "Retype the line by hand if you pasted it — invisible characters are more common than you'd think.",
    ],
  },
  {
    id: "js-not-iterable",
    language: "javascript",
    match: /is not iterable|not iterable or has no Symbol/,
    title: "Looping or spreading something that is not a list",
    summary:
      "Code used for...of, spread (...), or destructuring on a value that is not iterable — typically undefined, null, a plain object, or a number where an array was expected.",
    causes: [
      "An API returned an object (or nothing) where your code expected an array.",
      "Array-like objects (arguments, NodeList in some contexts, Maps without .values()) need conversion first.",
      "A function returned undefined on an error path and the caller spread the result.",
    ],
    fixes: [
      "Log the value's type before the loop — Array.isArray(x) tells you the truth fast.",
      "Convert with Array.from(x) or [...x] only after confirming x is genuinely list-like.",
      "Default the source: const items = data?.items ?? [].",
    ],
  },
  {
    id: "js-object-keys-null",
    language: "javascript",
    match: /Cannot convert undefined or null to object/,
    title: "Treating nothing as an object",
    summary:
      "Something like Object.keys(), Object.assign(), or destructuring was called on undefined or null. Those helpers need a real object to work on.",
    causes: [
      "The data source returned nothing — a failed fetch, an empty cache, an unset variable.",
      "A function's optional parameter was omitted by the caller.",
    ],
    fixes: [
      "Default the input: Object.keys(value ?? {}) or give the parameter a default of {}.",
      "Trace back to why the value is empty — that is usually the real bug.",
    ],
  },
  {
    id: "js-json-parse",
    language: "javascript",
    match: /(Unexpected (token|end of JSON)|in JSON at position|JSON\.parse|not valid JSON)/,
    title: "Parsing text that is not valid JSON",
    summary:
      "JSON.parse() (or a framework doing it for you) received text that is not well-formed JSON — often an HTML error page, an empty body, or truncated data wearing a JSON costume.",
    causes: [
      "The server returned an HTML error page (check the status code — a 500 page is not JSON).",
      "The response body was empty, or cut off mid-stream.",
      "Single quotes, trailing commas, or unquoted keys — legal in JS objects, illegal in JSON.",
      "The text was already an object and got stringified twice, or parsed twice.",
    ],
    fixes: [
      "Log the raw text before parsing — the first 100 characters usually give it away.",
      "Check the HTTP status and content-type before assuming a body is JSON.",
      "If you control the source, fix its serializer instead of making the parser forgiving.",
    ],
  },
  {
    id: "js-fetch-failed",
    language: "javascript",
    match: /(Failed to fetch|NetworkError|ERR_NETWORK|net::ERR_|Load failed)/,
    title: "The network request never completed",
    summary:
      "The browser (or runtime) could not complete an HTTP request at all. This is not an HTTP error status — the request died on the road: DNS, connection, TLS, CORS, or the server simply was not there.",
    causes: [
      "The server is down, or the URL/port is wrong.",
      "CORS: the target server did not allow your origin, so the browser blocked the response.",
      "Mixed content: an https page trying to call an http URL.",
      "The machine is offline, or a firewall/VPN is eating the connection.",
    ],
    fixes: [
      "Open the URL directly in a browser tab — if it fails there too, it is not your code.",
      "Read the Network tab entry: the status column tells you whether it was CORS, DNS, or a refused connection.",
      "For CORS, the fix lives on the server (Access-Control-Allow-Origin) — no client-side trick bypasses it legitimately.",
    ],
  },
  {
    id: "js-cors",
    language: "javascript",
    match: /(blocked by CORS policy|Access-Control-Allow-Origin|cross-origin request blocked)/i,
    title: "Blocked by CORS",
    summary:
      "Your page's JavaScript tried to read a response from a different origin, and that server did not grant permission. The request may well have succeeded — the browser is refusing to hand the response to your code.",
    causes: [
      "The API does not send Access-Control-Allow-Origin for your origin.",
      "A custom header or a non-simple method triggered a preflight (OPTIONS) the server does not answer correctly.",
      "Credentials mode (cookies) is on but the server allows only a wildcard origin, which browsers reject for credentialed calls.",
    ],
    fixes: [
      "If it is your API: add the CORS headers on the server, including handling OPTIONS preflights.",
      "If it is a third-party API: call it from your own backend, or use a proxy you control — the browser block is by design.",
      "Check for a trailing slash or scheme mismatch in the allowed origin; origins must match exactly.",
    ],
  },
  {
    id: "js-react-child",
    language: "javascript",
    match: /Objects are not valid as a React child/,
    title: "Rendering a raw object in React",
    summary:
      "React was handed a plain object (or an array containing one) where it expected text, a number, or an element. It refuses because it cannot guess how you want the object displayed.",
    causes: [
      "Rendering {user} instead of {user.name}.",
      "A Date or error object dropped straight into JSX.",
      "An API response object used before picking the field you actually want.",
    ],
    fixes: [
      "Render a specific field, or format it first (date.toLocaleString(), JSON.stringify(obj) for debugging).",
      "The error names the keys it found — use them as a map to the value you meant.",
    ],
  },
  {
    id: "js-invalid-hook-call",
    language: "javascript",
    match: /Invalid hook call/,
    title: "React hook called in the wrong place",
    summary:
      "A hook (useState, useEffect, …) ran somewhere React does not allow: outside a component, inside a condition or loop, or in an app with two copies of React loaded.",
    causes: [
      "The hook is called in a plain function, a class, or an event handler instead of a component/custom hook.",
      "The hook sits inside an if or a loop, so it does not run on every render in the same order.",
      "Duplicate React copies in the bundle (a library bundling its own React).",
    ],
    fixes: [
      "Move the hook to the top level of a component or a function whose name starts with use.",
      "Check for duplicate react packages (npm ls react) if the call site looks innocent.",
    ],
  },
  {
    id: "js-cannot-find-module",
    language: "javascript",
    match: /Cannot find module '([^']+)'|Module not found/,
    title: "A module could not be found",
    summary:
      "The import or require named something the resolver cannot locate: the package is not installed, the path is wrong, or the casing does not match the file on disk.",
    causes: [
      "The package was never installed, or node_modules is stale (run the install again).",
      "A relative path typo, or wrong file extension.",
      "Case mismatch: works on macOS/Windows, fails on Linux CI because 'Component' ≠ 'component'.",
      "The package name in package.json differs from the import (scoped names, renames).",
    ],
    fixes: [
      "Reinstall dependencies and confirm the package appears in package.json.",
      "Compare the import path character by character with the real file path, including case.",
      "Delete node_modules and the lockfile only as a last resort — and reinstall from scratch.",
    ],
  },
  {
    id: "js-unhandled-rejection",
    language: "javascript",
    match: /(UnhandledPromiseRejection|Unhandled promise rejection|unhandledrejection)/i,
    title: "A promise failed with nobody listening",
    summary:
      "An async operation rejected and no .catch() or try/catch ever handled it. The original failure is the real story; this error is the smoke alarm, not the fire.",
    causes: [
      "An await without try/catch around code that can fail (network, parsing, file I/O).",
      "A .then() chain with no .catch() at the end.",
      "Fire-and-forget calls where the rejection surfaces later, far from the cause.",
    ],
    fixes: [
      "Find the rejection reason printed alongside this error — fix that first.",
      "Add handling at the call site: try/catch for await, .catch() for chains.",
      "In Node, note that modern versions crash on unhandled rejections by default — handle them deliberately.",
    ],
  },
  {
    id: "ts-cannot-find-name",
    language: "javascript",
    match: /error TS2304: Cannot find name/,
    title: "TypeScript cannot find that name",
    summary:
      "The TypeScript compiler met an identifier it has no declaration for. This is a compile-time error: the code never ran. Either the name is genuinely missing, or its type declarations are not loaded.",
    causes: [
      "A missing import.",
      "A library whose @types package is not installed.",
      "Using a browser/Node global in a file whose tsconfig lib/types do not include it.",
    ],
    fixes: [
      "Import the name, or install the matching @types package.",
      "Check tsconfig 'types'/'lib' if the name is a global like window, process, or describe.",
    ],
  },
  {
    id: "ts-argument-type",
    language: "javascript",
    match: /error TS2345: Argument of type .* is not assignable/,
    title: "TypeScript type mismatch on an argument",
    summary:
      "A value's type does not fit the parameter it is being passed to. TypeScript is refusing at compile time to prevent a runtime surprise. The full message names both types — the difference between them is the bug.",
    causes: [
      "A string where a number/enum/literal union was expected (form inputs and URL params are always strings).",
      "Possibly-undefined value passed where undefined is not allowed.",
      "An object missing a required property, or carrying an extra one in a literal.",
    ],
    fixes: [
      "Read the two types in the message and find the exact property or constituent that differs.",
      "Convert explicitly (Number(x), parseInt) instead of casting with 'as' — the compiler is usually right.",
      "Narrow undefined first: if (x === undefined) return; before the call.",
    ],
  },
  {
    id: "ts-property-missing",
    language: "javascript",
    match: /error TS2339: Property .* does not exist on type/,
    title: "TypeScript: property not on that type",
    summary:
      "Code reads a property that the declared type does not have. Either the type is wrong about reality, or the code is reaching for something that is not there.",
    causes: [
      "The API response type is narrower than the real payload.",
      "The value is a union type and the property exists on only some members — narrow it first.",
      "A typo in the property name.",
    ],
    fixes: [
      "Check the actual shape of the data, then fix the type to match reality.",
      "Narrow unions with a type guard or a discriminant check before reading the property.",
    ],
  },

  // -------------------------------------------------------------- Python
  {
    id: "py-name-error",
    language: "python",
    match: /NameError: name '[^']+' is not defined/,
    title: "Using a name that was never defined",
    summary:
      "Python met a name with no assignment anywhere it can see. The name in the message is the one to hunt for — it was never created, or it lives in a scope this code cannot reach.",
    causes: [
      "A typo — Python names are case-sensitive and one character off is a different name.",
      "The assignment happens later in the code, or inside a branch that did not run.",
      "A missing import (e.g. using json.dumps without import json).",
      "The variable was defined inside a function and used outside it.",
    ],
    fixes: [
      "Search the file for the name and check its spelling everywhere it appears.",
      "Move the assignment before the use, or import the module that provides it.",
      "If it should be shared, pass it as an argument instead of relying on scope.",
    ],
  },
  {
    id: "py-none-attribute",
    language: "python",
    match: /AttributeError: 'NoneType' object has no attribute/,
    title: "Calling a method on None",
    summary:
      "A variable you expected to hold an object actually holds None, and the code tried to use one of its attributes or methods. None has no methods — the real question is why the value is None.",
    causes: [
      "A function that returns None on its failure path (re.search, dict.get, many find-style helpers).",
      "A method that modifies in place and returns None — list.sort() and list.append() are famous for this.",
      "An assignment from a function whose return statement was forgotten.",
    ],
    fixes: [
      "Print the variable just before the failing line to confirm it is None, then trace where it was set.",
      "Never chain off in-place methods: items.sort() sorts items; sorted(items) returns the sorted list.",
      "Add a guard: if value is not None: … or fail early with a clearer message.",
    ],
  },
  {
    id: "py-none-subscript",
    language: "python",
    match: /TypeError: 'NoneType' object is not subscriptable/,
    title: "Indexing into None",
    summary:
      "Code used [ ] on a value that is None — like asking for the first item of a list that does not exist. Something upstream produced None instead of the list/dict/string you expected.",
    causes: [
      "A search or lookup returned None instead of a result.",
      "A JSON/API response was missing the field, and .get() handed back None.",
      "A function fell off the end without a return on some path.",
    ],
    fixes: [
      "Find the last assignment of the variable and check that call's failure behavior.",
      "Use .get(key, default) with a real default, or validate the data right after loading it.",
    ],
  },
  {
    id: "py-module-not-found",
    language: "python",
    match: /(ModuleNotFoundError|ImportError): No module named/,
    title: "Python cannot find that module",
    summary:
      "An import named a package that is not installed in the environment actually running the code — or not installed at all. The interpreter and the environment are the first suspects, not the spelling (though check that too).",
    causes: [
      "The package was never installed (pip install <name>).",
      "It was installed into a different environment — the classic virtualenv/conda/system Python mix-up.",
      "The import name differs from the install name (install pillow, import PIL; install scikit-learn, import sklearn).",
      "A local file shadows the real package (a file named random.py or typing.py in your project).",
    ],
    fixes: [
      "Run python -m pip install <name> using the same python that runs your script.",
      "Check which interpreter is active: print(sys.executable) at the top of the script.",
      "Rename any project file that shares a name with a standard-library or installed module.",
    ],
  },
  {
    id: "py-key-error",
    language: "python",
    match: /KeyError:/,
    title: "Dictionary key that is not there",
    summary:
      "Code asked a dict for a key it does not contain. The key in the message is exactly what was requested — compare it against the keys the dict actually has.",
    causes: [
      "The data source changed shape (an API renamed or nested the field).",
      "A typo or case mismatch in the key.",
      "The dict is empty because an earlier load silently produced nothing.",
    ],
    fixes: [
      "Print list(d.keys()) right before the failing line.",
      "Use d.get(key) or d.get(key, default) when the key is legitimately optional.",
      "Validate incoming data at the boundary so a shape change fails loudly, once.",
    ],
  },
  {
    id: "py-index-error",
    language: "python",
    match: /IndexError: (list|string) index out of range/,
    title: "Index past the end of a list",
    summary:
      "Code asked for an element at a position the sequence does not have — most often index 0 of an empty list, or the last index computed from stale assumptions.",
    causes: [
      "The list is empty (a filter or query returned nothing).",
      "Off-by-one: using len(items) as an index, when the last valid index is len(items) - 1.",
      "The list shrank between measuring it and indexing it.",
    ],
    fixes: [
      "Print len() of the sequence before indexing it.",
      "Guard the empty case explicitly — it usually deserves its own message or branch.",
      "Prefer iteration or slicing (items[:1]) over manual indexes when you can.",
    ],
  },
  {
    id: "py-indentation",
    language: "python",
    match: /(IndentationError|TabError)/,
    title: "Indentation is inconsistent",
    summary:
      "Python reads structure from indentation, and somewhere the spacing does not line up — a block is indented differently from its siblings, or tabs and spaces are mixed. The file cannot run until it is consistent.",
    causes: [
      "A pasted block arrived with different indentation than the surrounding code.",
      "Tabs in one place, spaces in another (editors hide this well).",
      "A line after a colon (:) was not indented, or a block was left empty without pass.",
    ],
    fixes: [
      "Turn on visible whitespace in your editor and compare the flagged block with its neighbors.",
      "Re-indent the whole block by hand with spaces (4 per level is the convention).",
      "Run the file through a formatter (black / ruff format) to normalize everything at once.",
    ],
  },
  {
    id: "py-syntax",
    language: "python",
    match: /SyntaxError:/,
    title: "Python could not parse the file",
    summary:
      "The interpreter found code it cannot parse — a missing colon, an unclosed bracket, or a keyword out of place. The caret in the traceback points near the problem, but the actual mistake is often on the line just before it.",
    causes: [
      "A missing colon after if/for/def/class/try.",
      "An unclosed parenthesis or bracket on the previous line.",
      "Using a reserved word (class, global, async in old code) as a variable name.",
      "Python 2 syntax (print without parentheses) running under Python 3.",
    ],
    fixes: [
      "Check the line above the caret first — unclosed brackets make the next line look guilty.",
      "Count the brackets in the enclosing expression.",
      "If the code came from a tutorial, check which Python version it was written for.",
    ],
  },
  {
    id: "py-attribute-error",
    language: "python",
    match: /AttributeError: '[^']+' object has no attribute/,
    title: "That object does not have that attribute",
    summary:
      "Code asked an object for an attribute or method its type does not define. The type named in the message is what you actually have — compare it with what the code assumed.",
    causes: [
      "The variable holds a different type than expected (a string where an object was assumed, a list where a dict was assumed).",
      "A typo in the attribute name.",
      "A library version changed its API.",
      "The attribute is 'private' by convention and lives under a slightly different name.",
    ],
    fixes: [
      "Print type(value) and, if needed, dir(value) at the failure point.",
      "Check the docs for the version you have installed, not the version the tutorial used.",
    ],
  },
  {
    id: "py-value-error-int",
    language: "python",
    match: /ValueError: invalid literal for int\(\)/,
    title: "Converting non-numeric text to int",
    summary:
      "int() was handed a string that is not a whole number — it contains letters, a decimal point, spaces, or nothing at all. int() is strict: the entire string must be the number.",
    causes: [
      "User input or file data with stray characters ('12a', ' 7 ' with some locales, '').",
      "A float in text form ('3.14') passed to int() instead of float().",
      "A header row or label line from a CSV being treated as data.",
    ],
    fixes: [
      "Print the exact string (repr helps — it shows hidden characters).",
      "Use float() if decimals are possible, then int() the result if you need a whole number.",
      "Validate or clean input at the boundary: .strip() and a try/except with a friendly message.",
    ],
  },
  {
    id: "py-type-error-generic",
    language: "python",
    match: /TypeError: /,
    title: "An operation met the wrong type",
    summary:
      "Python tried an operation on a value whose type does not support it — adding a string to a number, calling something that is not callable, or passing the wrong number of arguments. The second half of the message usually names both sides of the clash.",
    causes: [
      "Mixing str and int in arithmetic or concatenation (input() always returns str).",
      "A missing or extra function argument — check the call against the def line.",
      "Shadowing a builtin: naming a variable list, str, or type breaks later uses of the builtin.",
    ],
    fixes: [
      "Read the full message: it usually says exactly which types collided.",
      "Convert deliberately at the boundary (int(input(...))) instead of sprinkling conversions everywhere.",
      "Rename any variable that shadows a builtin name.",
    ],
  },
  {
    id: "py-zero-division",
    language: "python",
    match: /ZeroDivisionError/,
    title: "Division by zero",
    summary:
      "A division or modulo used zero as the divisor. Usually the divisor is a count or a length that turned out to be zero because the collection it came from was empty.",
    causes: [
      "Averaging an empty list (sum / len with len == 0).",
      "A denominator computed from data that can legitimately be zero.",
    ],
    fixes: [
      "Guard the divisor: if total == 0: handle the empty case explicitly.",
      "Decide what 'average of nothing' should mean in your program — 0, None, or an error with a clear message.",
    ],
  },
  {
    id: "py-file-not-found",
    language: "python",
    match: /FileNotFoundError/,
    title: "The file is not where the path points",
    summary:
      "Python tried to open a path that does not exist — from the perspective of the working directory the process is running in, which is often not the folder the script lives in.",
    causes: [
      "A relative path resolved against a different working directory than you assumed.",
      "A typo in the filename, or the file was never created/downloaded.",
      "Case mismatch on a case-sensitive filesystem.",
    ],
    fixes: [
      "Print os.getcwd() and the absolute version of your path (Path(p).resolve()) at the failure point.",
      "Build paths from the script's location: Path(__file__).parent / 'data.csv'.",
      "Check the file exists with ls/dir in the exact directory named.",
    ],
  },

  // -------------------------------------------------------------- Generic
  {
    id: "generic-enoent",
    language: "generic",
    match: /ENOENT/,
    title: "File or directory does not exist (ENOENT)",
    summary:
      "A program tried to open a path that does not exist. ENOENT is the operating system's way of saying 'no such file or directory' — the path, from the process's working directory, leads nowhere.",
    causes: [
      "A typo in the path, or a relative path resolved from an unexpected working directory.",
      "The file was supposed to be created by an earlier step that failed or never ran.",
      "Case mismatch on Linux (File.txt ≠ file.txt).",
    ],
    fixes: [
      "Print the absolute path the program computed, then look for the file yourself at that exact spot.",
      "List the parent directory — the real filename is usually one glance away.",
    ],
  },
  {
    id: "generic-eacces",
    language: "generic",
    match: /(EACCES|permission denied)/i,
    title: "Permission denied",
    summary:
      "The operating system refused the operation: the user running the process does not have the right to read, write, or execute that path or port.",
    causes: [
      "File ownership or mode bits exclude the current user.",
      "Binding a low port (<1024) without privileges.",
      "A directory in the path lacks execute (search) permission, so nothing under it can be reached.",
      "On Windows: the file is open in another program, or an antivirus is holding it.",
    ],
    fixes: [
      "Check who you are (whoami / $USER) and who owns the file (ls -l).",
      "Fix ownership/permissions deliberately (chown/chmod) rather than reaching for sudo or 777.",
      "For ports, use a high port and let a proxy forward to it.",
    ],
  },
  {
    id: "generic-connrefused",
    language: "generic",
    match: /(ECONNREFUSED|connection refused)/i,
    title: "Connection refused",
    summary:
      "The target machine answered, but nothing is listening on that port — or a firewall is actively rejecting. This is different from a timeout: the door exists and it was slammed, quickly.",
    causes: [
      "The server process is not running, or it crashed at startup.",
      "The service listens on a different port or only on localhost (127.0.0.1) while you connect from outside.",
      "A firewall rule rejects the port.",
    ],
    fixes: [
      "Confirm the service is up and note the exact address it bound to (ss -tlnp / netstat).",
      "Try connecting from the same machine first — if localhost works and remote does not, it is binding or firewall.",
    ],
  },
  {
    id: "generic-timeout",
    language: "generic",
    match: /(ETIMEDOUT|timed out|timeout of \d+ms)/i,
    title: "The operation timed out",
    summary:
      "Something waited longer than its limit and gave up. Timeouts are symptoms: the other side was slow, unreachable, overloaded — or a firewall silently dropped the packets so nothing ever answered.",
    causes: [
      "The host is unreachable (wrong IP, dead network path, silent-drop firewall).",
      "The server is alive but overloaded, answering slower than the limit.",
      "The limit itself is too tight for a legitimately slow operation.",
    ],
    fixes: [
      "Test reachability in layers: ping the host, then the port, then the service.",
      "Look at the server's load and logs at the timestamp of the timeout.",
      "Raise the limit only after you know the other side is healthy — otherwise you are just waiting longer to fail.",
    ],
  },
];

const JS_FRAME = /^\s*at\s+(?:(.+?)\s+\()?(.+?):(\d+):(\d+)\)?\s*$/;
const PY_FRAME = /^\s*File "(.+?)", line (\d+)/;

export function parseStackFrames(input: string): StackFrame[] {
  const frames: StackFrame[] = [];
  for (const line of input.split("\n")) {
    const js = line.match(JS_FRAME);
    if (js && !line.includes("node:internal") && frames.length < 12) {
      frames.push({ raw: line.trim(), func: js[1]?.trim(), file: js[2], line: Number(js[3]), column: Number(js[4]) });
      continue;
    }
    const py = line.match(PY_FRAME);
    if (py && frames.length < 12) {
      frames.push({ raw: line.trim(), file: py[1], line: Number(py[2]) });
    }
  }
  return frames;
}

export function detectLanguage(input: string): ErrorLanguage {
  if (/Traceback \(most recent call last\)|\.py", line \d+|Error:.*\n.*File "/.test(input)) return "python";
  if (/\w+Error:/.test(input) && /(Traceback|File ")/.test(input)) return "python";
  if (/^\s*at\s+.+\(.+:\d+:\d+\)/m.test(input)) return "javascript";
  if (/(TypeError|ReferenceError|SyntaxError|RangeError):/.test(input)) return "javascript";
  if (/error TS\d+:/.test(input)) return "javascript";
  if (/(NameError|KeyError|IndexError|IndentationError|ModuleNotFoundError|ZeroDivisionError):/.test(input)) return "python";
  return "generic";
}

const ERROR_NAME = /\b([A-Z][A-Za-z]*(?:Error|Exception|Warning))\b/;

export function analyzeError(input: string): ErrorAnalysis {
  const text = input.trim();
  const language = detectLanguage(text);
  const frames = parseStackFrames(text);
  const nameMatch = text.match(ERROR_NAME);
  const errorName = nameMatch?.[1];

  for (const pattern of ERROR_PATTERNS) {
    // Skip a language-specific pattern only when a *different* specific
    // language was confidently detected. When detection is unsure
    // ("generic"), every pattern gets its chance — the regexes are
    // distinctive enough to speak for themselves.
    if (
      pattern.language !== "any" &&
      pattern.language !== "generic" &&
      language !== "generic" &&
      pattern.language !== language
    ) {
      continue;
    }
    if (pattern.match.test(text)) {
      return {
        language,
        errorName,
        title: pattern.title,
        summary: pattern.summary,
        causes: pattern.causes,
        fixes: pattern.fixes,
        frames,
        matchedPatternId: pattern.id,
      };
    }
  }

  // Fallback: explain by error class, generically but honestly.
  const prettyName = errorName ?? "Unknown error";
  return {
    language,
    errorName,
    title: `${prettyName} — no exact match in the library`,
    summary:
      "This exact message is not in the pattern library yet, so here is the honest general playbook: the first line of the message is the error's name and claim; the stack trace below it is the path the code took to get there. The top frame is where it died; the frames below are who called it.",
    causes: [
      "Something the code assumed to be true was not — a value, a file, a service, a permission.",
      "The real trigger is usually a few frames up the stack from where the error was finally raised.",
    ],
    fixes: [
      "Read the top stack frame and open that file at that line — that is the exact moment of failure.",
      "Print the values of the variables on that line; one of them is not what the code expected.",
      "Search the exact error message in quotes — for library errors, someone has almost always hit it before.",
    ],
    frames,
  };
}
