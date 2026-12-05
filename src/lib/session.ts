/**
 * Signing in to this app's PDS: an account it hosts, named by handle (with or
 * without "@", in any case) or by DID, and that account's password. Pure,
 * with tests.
 */
export type HostedAccount = {did: string; handle: string; password: string}
export type SignInProblem = {property: 'handle' | 'password'; message: string}

export function checkSignIn(hosted: HostedAccount[], handle: string, password: string): {did: string} | SignInProblem {
  const h = handle.trim().replace(/^@/, '').toLowerCase()
  const account = hosted.find(x => x.handle === h || x.did === h)
  if (!account) return {property: 'handle', message: `No account with the handle @${h} is hosted on this PDS.`}
  if (password !== account.password) return {property: 'password', message: `Incorrect password for @${account.handle}.`}
  return {did: account.did}
}
