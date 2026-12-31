// Authenticated public submissions must pass CSRF; anonymous submissions remain allowed.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const source = readFileSync("api/animasipar-api-worker-system-v1.js", "utf8");
const start = source.indexOf("async function v8OptionalSession");
const end = source.indexOf("async function v8DeviceAccounts", start);
assert.ok(start >= 0 && end > start, "optional-session helper must exist");
const resolve = new Function("v8Session", "v8CookieValue", "V8_COOKIE",
  source.slice(start, end) + "return v8OptionalSession;");

const session = { session: { account_id: "usr_test" }, deviceHash: "device" };
const cookieValue = (request) => request.cookie || "";
const request = cookie => ({ cookie });
const run = async (first, second, cookie = "session-token") => {
  const calls = [];
  const v8Session = async (_request, _db, csrf) => {
    calls.push(csrf);
    return csrf ? first : second;
  };
  const helper = resolve(v8Session, cookieValue, "session-cookie");
  const result = await helper(request(cookie), {});
  return { result, calls };
};

let result = await run(session, null);
assert.deepEqual(result.result, { auth: session, csrfInvalid: false });
assert.deepEqual(result.calls, [true]);

result = await run(null, session);
assert.deepEqual(result.result, { auth: null, csrfInvalid: true });
assert.deepEqual(result.calls, [true, false]);

result = await run(null, null);
assert.deepEqual(result.result, { auth: null, csrfInvalid: false });
assert.deepEqual(result.calls, [true, false]);

result = await run(null, null, "");
assert.deepEqual(result.result, { auth: null, csrfInvalid: false });
assert.deepEqual(result.calls, [true]);

const commentStart = source.indexOf('if(p==="/api/v1/comments"&&method==="POST")');
const contributionStart = source.indexOf('if(p==="/api/v1/contributions"&&method==="POST")');
assert.ok(commentStart >= 0 && contributionStart > commentStart);
const commentBlock = source.slice(commentStart, contributionStart);
const contributionEnd = source.indexOf('return null;', contributionStart);
const contributionBlock = source.slice(contributionStart, contributionEnd);
assert.match(commentBlock, /v8OptionalSession\(request,db\)/);
assert.match(commentBlock, /optionalAuth\.csrfInvalid/);
assert.match(contributionBlock, /v8OptionalSession\(request,db\)/);
assert.match(contributionBlock, /optionalAuth\.csrfInvalid/);
console.log("optional-auth CSRF: 4 session cases and 2 route guards passed");
