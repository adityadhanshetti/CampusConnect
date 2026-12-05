// Test-only stand-in for Clerk. NOT used by the app. It lets the smoke test sign in without a Clerk account.
//   node fake-clerk.mjs serve [port]            serves a JWKS and keeps its private key in the temp folder
//   node fake-clerk.mjs mint <email> <name>     prints a session token the backend accepts
// Start the backend with CLERK_JWKS_URL=http://localhost:9099/jwks and CLERK_ISSUER=https://fake-clerk.test
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'

const ISSUER = 'https://fake-clerk.test'
const keyFile = path.join(os.tmpdir(), 'campusconnect-fake-clerk.pem')
const b64 = (x) => Buffer.from(x).toString('base64url')
const [cmd, a, b] = process.argv.slice(2)

if (cmd === 'serve') {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 })
  fs.writeFileSync(keyFile, privateKey.export({ type: 'pkcs8', format: 'pem' }))
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'fake-1', alg: 'RS256', use: 'sig' }
  http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ keys: [jwk] }))
  }).listen(Number(a) || 9099, () => console.log('fake clerk JWKS on', a || 9099))
} else if (cmd === 'mint') {
  const email = a
  const now = Math.floor(Date.now() / 1000)
  const sub = 'user_' + crypto.createHash('sha1').update(email).digest('hex').slice(0, 20)
  const head = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: 'fake-1' }))
  const body = b64(JSON.stringify({ iss: ISSUER, sub, iat: now - 5, nbf: now - 5, exp: now + 3600, email, name: b || email.split('@')[0] }))
  const sig = crypto.sign('RSA-SHA256', Buffer.from(`${head}.${body}`), fs.readFileSync(keyFile)).toString('base64url')
  process.stdout.write(`${head}.${body}.${sig}`)
} else {
  console.error('usage: node fake-clerk.mjs serve [port] | mint <email> [name]')
  process.exit(2)
}
