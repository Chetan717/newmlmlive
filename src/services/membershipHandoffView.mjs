// Standalone bootstrap UI: no React mount or Firebase subscriptions needed.
const COPY = {
  loading: { title: 'Signing you in…', description: 'We’re securely connecting your MLM LIVE account. No PIN required.' },
  conflict: { title: 'Another account is signed in', description: 'This browser is connected to a different MLM LIVE account. To protect both accounts, we haven’t changed your sign-in.', note: 'Open MLM LIVE, sign out of the browser account, then tap Access Membership again in your app.', action: 'Open MLM LIVE' },
  expired: { title: 'Your secure link has expired', description: 'For your protection, each sign-in link is valid for a short time and can only be used once.', note: 'Return to the MLM LIVE app and tap Access Membership to create a fresh link.', action: 'Open MLM LIVE' },
  unavailable: { title: 'Unable to connect securely', description: 'We couldn’t complete your automatic sign-in. You can still open MLM LIVE normally.', note: 'Check your connection and open a fresh link from the app, or sign in on the website.', action: 'Open MLM LIVE' },
};
export function membershipHandoffErrorKind(error) {
  const code = String(error?.code || '');
  const message = String(error?.message || '');
  if (/different account|browser account changed/i.test(message)) return 'conflict';
  if (code === 'functions/permission-denied' || /expired|link is unavailable/i.test(message)) return 'expired';
  return 'unavailable';
}
export function renderMembershipHandoff(root, state = 'loading') {
  const kind = Object.hasOwn(COPY, state) ? state : 'unavailable';
  const copy = COPY[kind];
  const doc = root.ownerDocument;
  const make = (tag, cls, text) => {
    const el = doc.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  };
  const shell = make('main', 'mlm-handoff-shell');
  const card = make('section', 'mlm-handoff-card');
  card.setAttribute('aria-labelledby', 'mlm-handoff-title');
  card.setAttribute('aria-busy', String(kind === 'loading'));
  const brand = make('div', 'mlm-handoff-brand');
  const logo = make('img', 'mlm-handoff-logo');
  logo.src = '/mlmboo2l.png'; logo.alt = 'MLM LIVE'; logo.width = 72; logo.height = 72;
  brand.append(logo, make('span', 'mlm-handoff-wordmark', 'MLM LIVE'));
  const secure = make('div', 'mlm-handoff-eyebrow', 'SECURE ACCOUNT ACCESS');
  const status = make('div', `mlm-handoff-status mlm-handoff-status--${kind}`);
  status.setAttribute('aria-hidden', 'true');
  if (kind !== 'loading') status.textContent = kind === 'conflict' ? '!' : '↻';
  const title = make('h1', 'mlm-handoff-title', copy.title); title.id = 'mlm-handoff-title';
  const message = make('p', 'mlm-handoff-message', copy.description);
  const body = make('div', 'mlm-handoff-content');
  body.setAttribute('role', kind === 'loading' ? 'status' : 'alert');
  body.append(status, title, message);
  card.append(brand, secure, body);
  if (copy.note) {
    card.append(make('p', 'mlm-handoff-note', copy.note));
    const action = make('a', 'mlm-handoff-action', copy.action); action.href = '/';
    card.append(action);
    card.append(make('p', 'mlm-handoff-footer', 'Your account security comes first.'));
  } else {
    card.append(make('p', 'mlm-handoff-footer', 'Please keep this page open.'));
  }
  shell.append(card);
  root.replaceChildren(shell);
}
