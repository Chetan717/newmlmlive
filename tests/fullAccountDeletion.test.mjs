import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Run against isolated, in-memory dependencies. No Firebase calls or credentials.
const uid = "mobile_9000000001";
const mocks = {
  "@firebase-config": "export const auth = globalThis.fixture.auth",
  "firebase/auth": "export const signOut = () => globalThis.fixture.signOut()",
  "./authService": "export const deleteAccount = (...args) => globalThis.fixture.deleteAccount(...args)",
  "../utils/authStorage": `
    export const getUser = () => globalThis.fixture.user;
    export const markManualLogout = () => globalThis.fixture.marked = true;
    export const removeUser = () => globalThis.fixture.user = null;
    export const clearCachedPii = () => globalThis.fixture.pii = false;`,
  "../utils/companyStorage": "export const clearCompanyScopedStorage = () => globalThis.fixture.company = null",
  "../utils/companySelectionStorage": "export const clearPendingCompanySelection = uid => globalThis.fixture.cleared.push(uid)",
  "../utils/mlmProfileVerification": "export const invalidateVerifiedMlmProfileCache = () => globalThis.fixture.cached = false",
};
let next = 0;
async function setup(t) {
  const f = globalThis.fixture = {
    user: { uid, mobileNo: "9000000001" }, auth: { currentUser: { uid } },
    deleted: 0, exits: 0, marked: false, pii: true, cached: true, company: "A", cleared: [],
    async deleteAccount(mobile, pin) {
      assert.equal(mobile, this.user.mobileNo);
      assert.equal(pin, "0123");
      this.deleted++;
      if (this.failure) throw this.failure;
      return this.result;
    },
    async signOut() {
      this.exits++;
      if (this.failExit) throw Error("Offline");
      this.auth.currentUser = null;
    },
    result: { status: "ok" },
  };
  t.after(() => { delete globalThis.fixture; });
  const id = ++next;
  const hooks = registerHooks({
    resolve(specifier, context, resolve) {
      if (!Object.hasOwn(mocks, specifier)) return resolve(specifier, context);
      return { shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(mocks[specifier]) + "#" + id };
    },
  });
  try {
    const flow = await import("../src/services/accountDeletion.js?test=" + id);
    return { f, ...flow };
  } finally { hooks.deregister(); }
}

test("requires matching verified account and a four-digit PIN", async t => {
  const { f, confirmAccountDeletion } = await setup(t);
  await assert.rejects(confirmAccountDeletion("another", "0123"));
  await assert.rejects(confirmAccountDeletion(uid, "123"));
  assert.equal(f.deleted, 0);
});

test("repeated taps send one request and only the confirmed UID is cleared", async t => {
  const { f, confirmAccountDeletion, finishDeletedAccountExit, getDeletedAccountExit } = await setup(t);
  const results = await Promise.all([confirmAccountDeletion(uid, "0123"), confirmAccountDeletion(uid, "0123")]);
  assert.deepEqual(results, [true, false]);
  assert.equal(f.deleted, 1);
  assert.equal(f.company, "A");
  assert.equal(f.exits, 0);
  assert.deepEqual(f.cleared, [uid]);
  const exit = getDeletedAccountExit();
  await Promise.all([finishDeletedAccountExit(exit), finishDeletedAccountExit(exit)]);
  assert.equal(f.exits, 1);
  assert.ok(f.marked && !f.cached && !f.pii && !f.user && !f.company);
  assert.equal(getDeletedAccountExit(), null);
});

test("wrong PIN, network failure or an unconfirmed response leaves the login intact", async t => {
  const { f, confirmAccountDeletion, getDeletedAccountExit } = await setup(t);
  for (const failure of [Error("PIN"), Error("Network"), null]) {
    f.failure = failure;
    f.result = {};
    await assert.rejects(confirmAccountDeletion(uid, "0123"));
    assert.equal(getDeletedAccountExit(), null);
    assert.ok(f.company && f.user && !f.marked && f.pii);
    assert.equal(f.exits, 0);
    assert.deepEqual(f.cleared, []);
  }
});

test("late success cannot sign out a new account", async t => {
  const { f, confirmAccountDeletion, getDeletedAccountExit } = await setup(t);
  const request = confirmAccountDeletion(uid, "0123");
  f.auth.currentUser = { uid: "mobile_9000000002" };
  assert.equal(await request, false);
  assert.equal(getDeletedAccountExit(), null);
  assert.equal(f.exits, 0);
  assert.ok(!f.marked && f.pii);
});

test("failed sign-out retries without another account deletion", async t => {
  const { f, confirmAccountDeletion, finishDeletedAccountExit, getDeletedAccountExit } = await setup(t);
  await confirmAccountDeletion(uid, "0123");
  const exit = getDeletedAccountExit();
  f.failExit = true;
  await assert.rejects(finishDeletedAccountExit(exit));
  assert.ok(f.marked);
  f.failExit = false;
  await finishDeletedAccountExit(exit);
  assert.equal(f.deleted, 1);
  assert.equal(f.exits, 2);
  assert.equal(getDeletedAccountExit(), null);
});
