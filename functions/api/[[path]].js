/* Family Expenses API — Cloudflare Pages Function + D1 (free tier).
   Bindings/secrets (set in Pages project settings): DB (D1), ADMIN_PHONE, ADMIN_PASSWORD, ADMIN_SECRET. */
import { sendPush, PUSH_HOST } from '../_push.js';
const COLS = ['members', 'categories', 'expenses', 'settlements'];
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const fail = (msg, status = 400) => json({ error: msg }, status);
const hex = (n = 24) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
const enc = new TextEncoder();
async function sha(s) { return new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))); }
async function safeEq(a, b) { const x = await sha(String(a)), y = await sha(String(b)); let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0; }
async function hmac(secret, msg) { const k = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(msg)))].map(b => b.toString(16).padStart(2, '0')).join(''); }
const validMobile = m => /^[6-9]\d{9}$/.test(String(m));
const validName = s => typeof s === 'string' && /^[\p{L}][\p{L} .'-]{0,39}$/u.test(s.trim());
const cap = s => s.trim().replace(/\s+/g, ' ').replace(/^\p{L}/u, c => c.toUpperCase());

let pushReady = false;
async function pushTable(env) { if (pushReady) return; await env.DB.prepare('CREATE TABLE IF NOT EXISTS push_subs(endpoint TEXT PRIMARY KEY,family_id TEXT NOT NULL,member_id TEXT NOT NULL,created_at INTEGER)').run(); pushReady = true; }
const inactive = () => json({ error: 'This family is inactive. Please contact the admin.', code: 'inactive' }, 403);
async function authFamily(env, b) {
  if (!b || typeof b.familyId !== 'string' || typeof b.key !== 'string') return null;
  const f = await env.DB.prepare('SELECT * FROM families WHERE id=?').bind(b.familyId).first();
  return f && await safeEq(f.fkey, b.key) ? f : null;
}
async function putDoc(env, familyId, col, doc, del) {
  const r = await env.DB.prepare('UPDATE families SET rev=rev+1 WHERE id=? RETURNING rev').bind(familyId).first();
  await env.DB.prepare('INSERT INTO docs(family_id,col,id,json,rev,deleted) VALUES(?,?,?,?,?,?) ON CONFLICT(family_id,col,id) DO UPDATE SET json=excluded.json,rev=excluded.rev,deleted=excluded.deleted')
    .bind(familyId, col, doc.id, JSON.stringify(doc), r.rev, del ? 1 : 0).run();
  return r.rev;
}
async function allDocs(env, familyId, since = 0) {
  const { results } = await env.DB.prepare('SELECT col,json,rev,deleted FROM docs WHERE family_id=? AND rev>? ORDER BY rev LIMIT 2000').bind(familyId, since).all();
  return results.map(r => ({ c: r.col, d: JSON.parse(r.json), del: !!r.deleted, rev: r.rev }));
}
function cleanDoc(col, d) {
  if (!d || typeof d !== 'object' || typeof d.id !== 'string' || d.id.length > 64) return null;
  if (JSON.stringify(d).length > 20000) return null;
  if (col === 'expenses' && !(typeof d.amount === 'number' && d.amount > 0 && d.amount < 1e9)) return null;
  // no future dates (a day and a half of slack covers every time zone)
  if (col === 'expenses' && !(typeof d.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.date) && d.date <= new Date(Date.now() + 36 * 3600e3).toISOString().slice(0, 10))) return null;
  if (col === 'expenses') {
    if (!['UPI', 'Cash', 'Card', 'Bank'].includes(d.paymentMode)) return null;
    if (!['none', 'equal', 'amount', 'percent'].includes(d.splitType || 'none')) return null;
    if (typeof d.paidBy !== 'string' || typeof d.categoryId !== 'string') return null;
    if (d.note !== undefined && (typeof d.note !== 'string' || d.note.length > 300)) return null;
    if (d.splits !== undefined && (!Array.isArray(d.splits) || d.splits.length > 60 || d.splits.some(x => !x || typeof x.memberId !== 'string' || typeof x.share !== 'number' || !(x.share >= 0) || x.share > 1e9))) return null;
  }
  if (col === 'settlements') {
    if (!(typeof d.amount === 'number' && d.amount > 0 && d.amount < 1e9)) return null;
    if (typeof d.from !== 'string' || typeof d.to !== 'string' || d.from === d.to || typeof d.createdBy !== 'string') return null;
    if (d.status !== undefined && !['pending', 'approved', 'rejected'].includes(d.status)) return null;
    if (!['UPI', 'Cash', 'Card', 'Bank'].includes(d.mode) || !(typeof d.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.date))) return null;
  }
  if (col === 'categories' && !(typeof d.name === 'string' && d.name.trim().length > 0 && d.name.length <= 40 && (d.color === undefined || /^#[0-9a-fA-F]{6}$/.test(d.color)))) return null;
  if (col === 'members' && (!validMobile(d.mobile) || !validName(d.firstName || '') || !validName(d.lastName || '') || !['owner', 'member'].includes(d.role))) return null;
  return d;
}

/* ---------- admin ---------- */
async function adminOk(env, req) {
  const t = (req.headers.get('authorization') || '').replace(/^Bearer /, ''); const [exp, sig] = t.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return safeEq(await hmac(env.ADMIN_SECRET, 'admin.' + exp), sig);
}
async function adminLogin(env, req, b) {
  const ip = req.headers.get('cf-connecting-ip') || 'x', k = 'admin:' + ip, now = Date.now();
  const a = await env.DB.prepare('SELECT * FROM attempts WHERE k=?').bind(k).first();
  if (a && a.n >= 5 && now - a.ts < 15 * 60e3) return fail('Too many attempts. Try again in 15 minutes.', 429);
  const ok = env.ADMIN_PASSWORD && b && await safeEq(env.ADMIN_PHONE, String(b.phone || '')) & await safeEq(env.ADMIN_PASSWORD, String(b.password || ''));
  if (!ok) { await env.DB.prepare('INSERT INTO attempts(k,n,ts) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN ?-ts>900000 THEN 1 ELSE n+1 END,ts=?').bind(k, now, now, now).run(); return fail('Invalid phone or password', 401); }
  await env.DB.prepare('DELETE FROM attempts WHERE k=?').bind(k).run();
  const exp = String(now + 12 * 3600e3); return json({ token: exp + '.' + await hmac(env.ADMIN_SECRET, 'admin.' + exp) });
}

export async function onRequest({ request, env, params }) {
  const path = '/' + (Array.isArray(params.path) ? params.path.join('/') : params.path || '');
  const url = new URL(request.url);
  try {
    if (request.method === 'GET' && path === '/invite/info') {
      const i = await env.DB.prepare('SELECT i.*,f.name,f.active FROM invites i JOIN families f ON f.id=i.family_id WHERE token=?').bind(url.searchParams.get('token') || '').first();
      if (!i || i.revoked || i.expires_at < Date.now()) return fail('This invite link is no longer valid', 404);
      if (!i.active) return inactive();
      return json({ familyName: i.name });
    }
    if (request.method === 'GET' && path === '/ping') return json({ ok: true });
    if (request.method === 'GET' && path === '/manifest') {
      let n = (url.searchParams.get('n') || '').trim(); if (!/^[\p{L}\p{N} .'&-]{1,40}$/u.test(n)) n = 'Family';
      let fromInvite = false;
      const invp = url.searchParams.get('invite');
      if (/^[a-f0-9]{32}$/.test(invp || '')) {
        const iv = await env.DB.prepare('SELECT f.name,f.active,i.expires_at,i.revoked FROM invites i JOIN families f ON f.id=i.family_id WHERE i.token=?').bind(invp).first();
        if (iv && iv.active && !iv.revoked && iv.expires_at > Date.now() && /^[\p{L}\p{N} .'&-]{1,40}$/u.test(iv.name)) { n = iv.name; fromInvite = true; }
      }
      const full = /expenses$/i.test(n) ? n : n + ' Expenses', jo = fromInvite || url.searchParams.get('j') === '1'; // j=1: this app was installed from a family invite link (join only) // iPhone uses short_name for the Add to Home Screen label, so keep the full name (never cut it)
      return new Response(JSON.stringify({ id: '/', name: full, short_name: full, description: 'Track ' + full.toLowerCase() + ' and split bills.', start_url: jo ? '/?source=pwa&join=1' + (/^[a-f0-9]{32}$/.test(url.searchParams.get('t') || '') ? '&t=' + url.searchParams.get('t') : '') : '/?source=pwa', scope: '/', display: 'standalone', orientation: 'portrait',
        background_color: '#F2F2F7', theme_color: '#F2F2F7', categories: ['finance', 'lifestyle'], launch_handler: { client_mode: 'navigate-existing' },
        related_applications: [{ platform: 'webapp', url: url.origin + '/api/manifest?n=' + encodeURIComponent(n) + (jo ? '&j=1' : '') + (jo && /^[a-f0-9]{32}$/.test(url.searchParams.get('t') || '') ? '&t=' + url.searchParams.get('t') : '') }], prefer_related_applications: false,
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }),
        { headers: { 'content-type': 'application/manifest+json', 'cache-control': 'public, max-age=300' } });
    }
    if (request.method !== 'POST') {
      if (path.startsWith('/admin/') && request.method === 'GET') { if (!await adminOk(env, request)) return fail('Unauthorized', 401);
        if (path === '/admin/overview') {
          const { results } = await env.DB.prepare(`SELECT f.id,f.name,f.created_at,f.active,
            (SELECT COUNT(*) FROM docs d WHERE d.family_id=f.id AND d.col='members' AND d.deleted=0) members,
            (SELECT COUNT(*) FROM docs d WHERE d.family_id=f.id AND d.col='expenses' AND d.deleted=0) expenses,
            (SELECT COALESCE(SUM(json_extract(d.json,'$.amount')),0) FROM docs d WHERE d.family_id=f.id AND d.col='expenses' AND d.deleted=0) total
            FROM families f ORDER BY f.created_at DESC`).all();
          return json({ families: results });
        }
        if (path === '/admin/family') { const id = url.searchParams.get('id'); const f = await env.DB.prepare('SELECT id,name,owner_id,created_at,active FROM families WHERE id=?').bind(id).first();
          if (!f) return fail('Not found', 404); return json({ family: f, docs: (await allDocs(env, id, 0)).filter(x => !x.del) }); }
      }
      return fail('Not found', 404);
    }
    const b = await request.json().catch(() => null);
    if (!b) return fail('Bad request');

    if (path === '/family/name') {
      if (!validMobile(b.mobile)) return fail('Enter a valid 10-digit mobile number');
      const p = await env.DB.prepare('SELECT f.name,f.active FROM phones p JOIN families f ON f.id=p.family_id WHERE p.mobile=?').bind(b.mobile).first();
      if (!p) return fail('No family found for this number.', 404);
      if (!p.active) return inactive();
      return json({ name: p.name });
    }
    if (path === '/phone/check') {
      if (!validMobile(b.mobile)) return fail('Enter a valid 10-digit mobile number');
      const p = await env.DB.prepare('SELECT member_id FROM phones WHERE mobile=?').bind(b.mobile).first();
      return json({ taken: !!p && p.member_id !== b.exceptMemberId });
    }
    if (path === '/family/create') {
      const f = b.family, o = b.owner;
      if (!f || typeof f.id !== 'string' || !/^[\p{L}\p{N} .'&-]{1,40}$/u.test(String(f.name || '')) || !o || typeof o.id !== 'string' || !validMobile(o.mobile)) return fail('Invalid details');
      if (await env.DB.prepare('SELECT 1 FROM families WHERE id=?').bind(f.id).first()) return fail('Family exists', 409);
      if (await env.DB.prepare('SELECT 1 FROM phones WHERE mobile=?').bind(o.mobile).first()) return fail('This mobile number is already registered. Use “Join family” instead.', 409);
      const key = hex(24);
      await env.DB.prepare('INSERT INTO families(id,name,owner_id,fkey,rev,created_at) VALUES(?,?,?,?,0,?)').bind(f.id, String(f.name).slice(0, 60), o.id, key, Date.now()).run();
      await env.DB.prepare('INSERT INTO phones(mobile,family_id,member_id) VALUES(?,?,?)').bind(o.mobile, f.id, o.id).run();
      return json({ key });
    }
    if (path === '/push/subscribe') { // this phone wants reminders even when the app is closed
      const f = await authFamily(env, b); if (!f) return fail('Unauthorized', 401);
      if (!f.active) return inactive();
      if (typeof b.endpoint !== 'string' || !PUSH_HOST.test(b.endpoint)) return fail('Unsupported browser');
      if (typeof b.memberId !== 'string' || !await env.DB.prepare('SELECT 1 FROM phones WHERE family_id=? AND member_id=?').bind(f.id, b.memberId).first()) return fail('Unauthorized', 401);
      await pushTable(env);
      await env.DB.prepare('INSERT OR REPLACE INTO push_subs(endpoint,family_id,member_id,created_at) VALUES(?,?,?,?)').bind(b.endpoint, f.id, b.memberId, Date.now()).run();
      return json({ ok: true });
    }
    if (path === '/push/status') { // owner only: which members' phones can get reminders while the app is closed
      const f = await authFamily(env, b); if (!f) return fail('Unauthorized', 401);
      if (!f.active) return inactive();
      if (!b.memberId || b.memberId !== f.owner_id) return fail('Only the family owner can see this', 403);
      await pushTable(env);
      const { results } = await env.DB.prepare('SELECT DISTINCT s.member_id FROM push_subs s JOIN phones p ON p.family_id=s.family_id AND p.member_id=s.member_id WHERE s.family_id=?').bind(f.id).all();
      return json({ on: results.map(r => r.member_id) });
    }
    if (path === '/remind') { // the owner asks everyone to add today's expenses; the message never says who sent it
      const f = await authFamily(env, b); if (!f) return fail('Unauthorized', 401);
      if (!f.active) return inactive();
      if (!b.memberId || b.memberId !== f.owner_id) return fail('Only the family owner can send a reminder', 403);
      const nr = await env.DB.prepare("SELECT json FROM docs WHERE family_id=? AND col='nudge' AND id='n'").bind(f.id).first();
      let last = 0; try { last = nr ? Number(JSON.parse(nr.json).at) || 0 : 0; } catch (e) {}
      if (Date.now() - last < 60000) return fail('A reminder was just sent. Try again in a minute.', 429);
      const at = Date.now();
      await env.DB.prepare("INSERT OR REPLACE INTO docs(family_id,col,id,json,rev,deleted) VALUES(?,?,?,?,0,0)").bind(f.id, 'nudge', 'n', JSON.stringify({ at }), ).run();
      let sent = 0;
      if (env.VAPID_PRIVATE) { // also wake phones where the app is closed (never the owner's own phone)
        await pushTable(env);
        const { results } = await env.DB.prepare('SELECT s.endpoint FROM push_subs s JOIN phones p ON p.family_id=s.family_id AND p.member_id=s.member_id WHERE s.family_id=? AND s.member_id!=? LIMIT 40').bind(f.id, f.owner_id).all();
        const out = await Promise.all(results.map(async r => [r.endpoint, await sendPush(r.endpoint, env.VAPID_PRIVATE)]));
        for (const [ep, st] of out) { if (st === 'ok') sent++; else if (st === 'gone') await env.DB.prepare('DELETE FROM push_subs WHERE endpoint=?').bind(ep).run(); }
      }
      return json({ at, sent });
    }
    if (path === '/sync') {
      const f = await authFamily(env, b); if (!f) return fail('Unauthorized', 401);
      if (!f.active) return inactive();
      const rejected = [];
      for (const ch of (Array.isArray(b.changes) ? b.changes : []).slice(0, 200)) {
        if (!COLS.includes(ch.c)) continue; const d = cleanDoc(ch.c, ch.d); if (!d) { rejected.push({ c: ch.c, id: ch.d?.id, why: 'invalid' }); continue; }
        d.familyId = f.id;
        if (ch.c === 'settlements') {
          // A payment between two people: one side records it (pending), the OTHER side approves or rejects it.
          const who = typeof b.memberId === 'string' ? b.memberId : null;
          const st = x => x.status || 'approved';
          const same = (x, y) => x.from === y.from && x.to === y.to && x.amount === y.amount && x.createdBy === y.createdBy && x.mode === y.mode && x.date === y.date;
          const cur = await env.DB.prepare('SELECT json,deleted FROM docs WHERE family_id=? AND col=? AND id=?').bind(f.id, 'settlements', d.id).first();
          const no = old => { rejected.push({ c: 'settlements', id: d.id, why: 'not_yours', current: old || null }); };
          if (!cur || cur.deleted) {
            if (cur && cur.deleted) continue;                       // already removed: ignore stale re-sends
            if (ch.del) continue;
            // a new payment: must come from one of the two people, as the one recording it, and start as pending
            if (!who || d.createdBy !== who || (d.from !== who && d.to !== who) || d.from === d.to || d.status !== 'pending' || d.decidedBy) { no(null); continue; }
          } else {
            const old = JSON.parse(cur.json), counter = old.createdBy === old.from ? old.to : old.from;
            if (ch.del) { if (!who || who !== old.createdBy || st(old) === 'approved') { no(old); continue; } }          // only the recorder removes it, and never once approved
            else if (st(old) !== 'pending' || !same(d, old)) { no(old); continue; }                                  // approved/rejected records are final; the money details never change
            else if (who && who === counter && (d.status === 'approved' || d.status === 'rejected')) { d.decidedBy = who; d.decidedAt = Date.now(); } // the OTHER person decides
            else if (who && who === old.createdBy && d.status === 'pending') { /* the recorder re-sending the same pending payment: nothing changes */ }
            else { no(old); continue; }
          }
        } else if (ch.c === 'expenses') {
          // An entry belongs to the person who added it. Nobody else may edit or delete it.
          const who = typeof b.memberId === 'string' ? b.memberId : null;
          const cur = await env.DB.prepare('SELECT json,deleted FROM docs WHERE family_id=? AND col=? AND id=?').bind(f.id, ch.c, d.id).first();
          if (cur && !cur.deleted) {
            const old = JSON.parse(cur.json), ownerId = ch.c === 'expenses' ? old.paidBy : (old.createdBy || old.from);
            if (!who || ownerId !== who) { rejected.push({ c: ch.c, id: d.id, why: 'not_yours', current: old }); continue; }
          } else if (cur && cur.deleted) { // already deleted: only its owner may bring it back (Undo); everyone else is ignored
            const old = JSON.parse(cur.json), ownerId = ch.c === 'expenses' ? old.paidBy : (old.createdBy || old.from);
            if (!who || ownerId !== who) continue;
          }
          else if (ch.del) { continue; }                  // deleting something that does not exist
          else if (ch.c === 'expenses' && who && d.paidBy !== who) { rejected.push({ c: ch.c, id: d.id, why: 'not_yours', current: null }); continue; } // cannot add an expense "paid by" someone else
        }
        if (ch.c === 'members') {
          // Only the family owner adds or removes members. A member may edit only their own details (never their role).
          const who = typeof b.memberId === 'string' ? b.memberId : null, isOwner = !!who && who === f.owner_id;
          const mcur = await env.DB.prepare("SELECT json,deleted FROM docs WHERE family_id=? AND col='members' AND id=?").bind(f.id, d.id).first();
          const mno = old => { rejected.push({ c: 'members', id: d.id, why: 'not_yours', current: old || null }); };
          if (!mcur || mcur.deleted) {
            if (mcur && mcur.deleted) continue;
            if (ch.del) continue;
            if (!isOwner) { mno(null); continue; }                   // adding a member: owner only
          } else {
            const old = JSON.parse(mcur.json);
            if (ch.del) { if (!isOwner) { mno(old); continue; } }    // removing a member: owner only
            else if (!(isOwner || who === d.id) || d.role !== old.role) { mno(old); continue; } // editing: the owner, or the member themselves; the role never changes
          }
          if (ch.del) { if (d.role === 'owner' || d.id === f.owner_id) { rejected.push({ c: 'members', id: d.id, why: 'owner', current: mcur && !mcur.deleted ? JSON.parse(mcur.json) : null }); continue; } await env.DB.prepare('DELETE FROM phones WHERE member_id=? AND family_id=?').bind(d.id, f.id).run(); }
          else { const p = await env.DB.prepare('SELECT * FROM phones WHERE mobile=?').bind(d.mobile).first();
            if (p && (p.family_id !== f.id || p.member_id !== d.id)) {
              const cur = await env.DB.prepare("SELECT json,deleted FROM docs WHERE family_id=? AND col='members' AND id=?").bind(f.id, d.id).first();
              rejected.push({ c: 'members', id: d.id, why: 'mobile', current: cur && !cur.deleted ? JSON.parse(cur.json) : null }); continue;
            }
            await env.DB.prepare('DELETE FROM phones WHERE member_id=? AND family_id=?').bind(d.id, f.id).run();
            await env.DB.prepare('INSERT OR REPLACE INTO phones(mobile,family_id,member_id) VALUES(?,?,?)').bind(d.mobile, f.id, d.id).run(); }
        }
        await putDoc(env, f.id, ch.c, d, !!ch.del);
      }
      const cur = await env.DB.prepare('SELECT rev FROM families WHERE id=?').bind(f.id).first();
      const docs = await allDocs(env, f.id, Number(b.since) || 0);
      const nr = await env.DB.prepare("SELECT json FROM docs WHERE family_id=? AND col='nudge' AND id='n'").bind(f.id).first();
      let nudge = 0; try { nudge = nr ? Number(JSON.parse(nr.json).at) || 0 : 0; } catch (e) {}
      return json({ rev: docs.length ? docs[docs.length - 1].rev : Math.max(Number(b.since) || 0, 0), head: cur.rev, docs, rejected, nudge });
    }
    if (path === '/login') {
      if (!validMobile(b.mobile)) return fail('Enter a valid 10-digit mobile number');
      const p = await env.DB.prepare('SELECT * FROM phones WHERE mobile=?').bind(b.mobile).first();
      if (!p) return fail('No family found for this number. Ask the owner to add you first.', 404);
      const f = await env.DB.prepare('SELECT * FROM families WHERE id=?').bind(p.family_id).first();
      if (!f.active) return inactive();
      return json({ family: { id: f.id, name: f.name, ownerId: f.owner_id, createdAt: f.created_at }, memberId: p.member_id, key: f.fkey });
    }
    if (path === '/login/token') {
      const t = String(b.token || ''); if (!/^[a-f0-9]{32}$/.test(t)) return fail('This sign-in link is not valid', 404);
      const lt = await env.DB.prepare('SELECT * FROM login_tokens WHERE token=?').bind(t).first();
      if (!lt) return fail('This sign-in link is not valid', 404);
      const ph = await env.DB.prepare('SELECT 1 FROM phones WHERE member_id=? AND family_id=?').bind(lt.member_id, lt.family_id).first();
      if (!ph) return fail('This member is no longer in the family', 404);
      const f = await env.DB.prepare('SELECT * FROM families WHERE id=?').bind(lt.family_id).first();
      if (!f) return fail('This sign-in link is not valid', 404);
      if (!f.active) return inactive();
      return json({ family: { id: f.id, name: f.name, ownerId: f.owner_id, createdAt: f.created_at }, memberId: lt.member_id, key: f.fkey });
    }
    if (path === '/invite/create') {
      const f = await authFamily(env, b); if (!f) return fail('Unauthorized', 401);
      if (!f.active) return inactive();
      if (b.memberId !== f.owner_id) return fail('Only the owner can invite', 403);
      const token = hex(16); await env.DB.prepare('INSERT INTO invites(token,family_id,created_at,expires_at) VALUES(?,?,?,?)').bind(token, f.id, Date.now(), Date.now() + 7 * 864e5).run();
      return json({ token });
    }
    if (path === '/invite/join') {
      const i = await env.DB.prepare('SELECT i.*,f.name,f.active FROM invites i JOIN families f ON f.id=i.family_id WHERE token=?').bind(String(b.token || '')).first();
      if (!i || i.revoked || i.expires_at < Date.now()) return fail('This invite link is no longer valid', 404);
      if (!i.active) return inactive();
      if (!validName(b.firstName || '') || !validName(b.lastName || '')) return fail('Enter your first and last name (letters only)');
      if (!validMobile(b.mobile)) return fail('Enter a valid 10-digit mobile number');
      const ph = await env.DB.prepare('SELECT family_id,member_id FROM phones WHERE mobile=?').bind(b.mobile).first();
      if (ph && ph.family_id === i.family_id) {
        const fam = await env.DB.prepare('SELECT owner_id FROM families WHERE id=?').bind(i.family_id).first();
        if (fam && fam.owner_id !== ph.member_id) { // returning member (reinstalling): sign them in, never create a second entry
          let rt = /^[a-f0-9]{32}$/.test(String(b.loginToken || '')) ? b.loginToken : null;
          if (rt && await env.DB.prepare('SELECT 1 FROM login_tokens WHERE token=?').bind(rt).first()) rt = null;
          if (!rt) rt = hex(16);
          await env.DB.prepare('INSERT INTO login_tokens(token,family_id,member_id,created_at) VALUES(?,?,?,?)').bind(rt, i.family_id, ph.member_id, Date.now()).run();
          return json({ familyName: i.name, memberId: ph.member_id, token: rt, returning: true });
        }
      }
      if (ph) return ph.family_id === i.family_id
        ? json({ error: 'This number is already part of ' + i.name + '.', code: 'same_family', familyName: i.name }, 409)
        : json({ error: 'This mobile number is already registered with another family.', code: 'other_family' }, 409);
      const m = { id: hex(8), familyId: i.family_id, firstName: cap(b.firstName), lastName: cap(b.lastName), mobile: b.mobile, role: 'member', createdAt: Date.now() };
      await env.DB.prepare('INSERT INTO phones(mobile,family_id,member_id) VALUES(?,?,?)').bind(m.mobile, m.familyId, m.id).run();
      await putDoc(env, i.family_id, 'members', m, false);
      let lt = /^[a-f0-9]{32}$/.test(String(b.loginToken || '')) ? b.loginToken : null;
      if (lt && await env.DB.prepare('SELECT 1 FROM login_tokens WHERE token=?').bind(lt).first()) lt = null;
      if (!lt) lt = hex(16);
      await env.DB.prepare('INSERT INTO login_tokens(token,family_id,member_id,created_at) VALUES(?,?,?,?)').bind(lt, i.family_id, m.id, Date.now()).run();
      return json({ familyName: i.name, memberId: m.id, token: lt });
    }
    if (path === '/admin/login') return adminLogin(env, request, b);
    if (path.startsWith('/admin/')) {
      if (!await adminOk(env, request)) return fail('Unauthorized', 401);
      if (path === '/admin/save') { if (!COLS.includes(b.col) || !b.doc?.id || !b.familyId) return fail('Bad request'); b.doc.familyId = b.familyId; b.doc.updatedAt = Date.now();
        if (b.col === 'members') { const fo = await env.DB.prepare('SELECT owner_id FROM families WHERE id=?').bind(b.familyId).first();
          if (fo && ((b.doc.id === fo.owner_id && b.doc.role !== 'owner') || (b.doc.id !== fo.owner_id && b.doc.role === 'owner'))) return fail('A family has exactly one owner and the owner cannot be changed here.', 400); }
        if (b.col === 'members') {
          if (!validMobile(b.doc.mobile)) return fail('Invalid mobile number');
          const p = await env.DB.prepare('SELECT * FROM phones WHERE mobile=?').bind(b.doc.mobile).first();
          if (p && (p.family_id !== b.familyId || p.member_id !== b.doc.id)) return fail('That mobile number already belongs to another member', 409);
          await env.DB.prepare('DELETE FROM phones WHERE member_id=? AND family_id=?').bind(b.doc.id, b.familyId).run();
          await env.DB.prepare('INSERT INTO phones(mobile,family_id,member_id) VALUES(?,?,?)').bind(b.doc.mobile, b.familyId, b.doc.id).run();
        }
        await putDoc(env, b.familyId, b.col, b.doc, false); return json({ ok: true }); }
      if (path === '/admin/setactive') { if (typeof b.familyId !== 'string') return fail('Bad request'); await env.DB.prepare('UPDATE families SET active=? WHERE id=?').bind(b.active ? 1 : 0, b.familyId).run(); return json({ ok: true }); }
      if (path === '/admin/delete') {
        if (b.col && b.id) { const r = await env.DB.prepare('SELECT json FROM docs WHERE family_id=? AND col=? AND id=?').bind(b.familyId, b.col, b.id).first(); if (!r) return fail('Not found', 404);
          if (b.col === 'members') { const fo = await env.DB.prepare('SELECT owner_id FROM families WHERE id=?').bind(b.familyId).first(); if ((fo && fo.owner_id === b.id) || JSON.parse(r.json).role === 'owner') return fail('The owner cannot be deleted. Delete the whole family instead.', 400); }
          if (b.col === 'members') await env.DB.prepare('DELETE FROM phones WHERE member_id=? AND family_id=?').bind(b.id, b.familyId).run();
          await putDoc(env, b.familyId, b.col, JSON.parse(r.json), true); return json({ ok: true }); }
        await env.DB.batch([env.DB.prepare('DELETE FROM docs WHERE family_id=?').bind(b.familyId), env.DB.prepare('DELETE FROM phones WHERE family_id=?').bind(b.familyId), env.DB.prepare('DELETE FROM invites WHERE family_id=?').bind(b.familyId), env.DB.prepare('DELETE FROM login_tokens WHERE family_id=?').bind(b.familyId), env.DB.prepare('DELETE FROM families WHERE id=?').bind(b.familyId)]);
        return json({ ok: true });
      }
    }
    return fail('Not found', 404);
  } catch (e) { return fail('Server error', 500); }
}
