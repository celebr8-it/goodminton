#!/usr/bin/env node
/**
 * Create a login for every player who doesn't have one yet.
 *
 * Each login gets the SAME id as the player row, so the person signs in
 * straight into their own history (matches, titles, recap). Players who
 * already have a login are left alone. Nobody gets admin rights: what a
 * player may do is decided by migration_player_accounts.sql.
 *
 * Skipped and listed at the end, for you to fix by hand:
 *   - emails that don't look valid ("name@gmail", "name@gmail.copm")
 *   - one email shared by several players (only one person can own it)
 *   - an email that already belongs to a different login
 *
 * Usage (from the project folder):
 *   1. Put these in .env.local (git-ignored; NEVER in .env, which is committed):
 *        SUPABASE_SERVICE_ROLE_KEY=...   (Supabase → Project Settings → API)
 *        TEMP_PASSWORD=...               (first password for everyone, 8+ chars)
 *   2. Dry run, changes nothing:   node scripts/create-player-logins.mjs
 *   3. Create the logins:          node scripts/create-player-logins.mjs --apply
 */

import { readFileSync, existsSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

// ---------- settings: .env (URL) + .env.local (secrets) + the shell ----------

function loadEnvFile(path) {
    if (!existsSync(path)) return {};
    const out = {};
    for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
        if (m) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
    }
    return out;
}

const env = { ...loadEnvFile('.env'), ...loadEnvFile('.env.local'), ...process.env };
const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
const tempPassword = env.TEMP_PASSWORD;
const apply = process.argv.includes('--apply');

function fail(message) {
    console.error(`\n✖ ${message}\n`);
    process.exit(1);
}

if (!url) fail('No Supabase URL. Set VITE_SUPABASE_URL in .env or SUPABASE_URL.');
if (!serviceKey) fail('No SUPABASE_SERVICE_ROLE_KEY. Add it to .env.local (never to .env).');
if (apply && (!tempPassword || tempPassword.length < 8)) {
    fail('Set TEMP_PASSWORD (8+ characters) in .env.local before running with --apply.');
}

const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
});

// ---------- read players and existing logins ----------

const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const KNOWN_TYPOS = /@gmail\.(copm|con|cmo|co)$|@gmail$/i;

async function allPlayers() {
    const { data, error } = await supabase
        .from('players')
        .select('id, full_name, email')
        .order('full_name');
    if (error) fail(`Could not read players: ${error.message}`);
    return data;
}

async function allLogins() {
    const users = [];
    for (let page = 1; ; page++) {
        const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) fail(`Could not list logins: ${error.message}`);
        users.push(...data.users);
        if (data.users.length < 1000) return users;
    }
}

const players = await allPlayers();
const logins = await allLogins();

const loginIds = new Set(logins.map((u) => u.id));
const loginByEmail = new Map(logins.filter((u) => u.email).map((u) => [u.email.toLowerCase(), u]));
const playersByEmail = new Map();
for (const p of players) {
    const key = (p.email || '').trim().toLowerCase();
    if (!key) continue;
    playersByEmail.set(key, [...(playersByEmail.get(key) || []), p]);
}

// ---------- decide what to do with each player ----------

const plan = { create: [], hasLogin: [], skipped: [] };
const nameOf = (p) => (p.full_name || '').trim() || '(no name)';

for (const p of players) {
    const email = (p.email || '').trim().toLowerCase();
    if (loginIds.has(p.id)) {
        plan.hasLogin.push(p);
    } else if (!email) {
        plan.skipped.push({ p, why: 'no email' });
    } else if (!EMAIL.test(email) || KNOWN_TYPOS.test(email)) {
        plan.skipped.push({ p, why: `email looks wrong (${email})` });
    } else if (playersByEmail.get(email).length > 1) {
        const others = playersByEmail.get(email).filter((o) => o.id !== p.id).map(nameOf).join(', ');
        plan.skipped.push({ p, why: `email shared with ${others}` });
    } else if (loginByEmail.has(email)) {
        plan.skipped.push({ p, why: 'email already used by another login' });
    } else {
        plan.create.push({ p, email });
    }
}

// ---------- report, then create ----------

console.log(`\nPlayers: ${players.length} · already have a login: ${plan.hasLogin.length} · to create: ${plan.create.length} · skipped: ${plan.skipped.length}\n`);

if (plan.create.length) {
    console.log(apply ? 'Creating logins:' : 'Would create logins for (dry run, add --apply to do it):');
}

let created = 0;
const failed = [];
for (const { p, email } of plan.create) {
    if (!apply) {
        console.log(`  · ${nameOf(p)}  <${email}>`);
        continue;
    }
    const { error } = await supabase.auth.admin.createUser({
        id: p.id, // same id as the player row: their history stays theirs
        email,
        password: tempPassword,
        email_confirm: true, // they can sign in straight away
        user_metadata: { full_name: nameOf(p) },
    });
    if (error) {
        failed.push({ p, why: error.message });
        console.log(`  ✖ ${nameOf(p)}  <${email}>  ${error.message}`);
    } else {
        created++;
        console.log(`  ✔ ${nameOf(p)}  <${email}>`);
    }
}

if (plan.skipped.length) {
    console.log('\nSkipped (fix the email in the players table, then run again):');
    for (const { p, why } of plan.skipped) console.log(`  – ${nameOf(p)}: ${why}`);
}

if (apply) {
    console.log(`\nDone: ${created} created, ${failed.length} failed, ${plan.skipped.length} skipped.`);
    if (created) console.log('Everyone new signs in with their email and the TEMP_PASSWORD you set.');
} else {
    console.log('\nNothing was changed. Run with --apply to create these logins.');
}
console.log('');
