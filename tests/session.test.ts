import {describe, expect, it} from 'vitest'

import pds from '../src/demo/pds.json'
import {checkSignIn} from '#/lib/session'

describe('signing in', () => {
  const hosted = [{did: 'did:plc:a', handle: 'someone.test', password: 'password'}]
  it('takes the handle with or without "@", in any case, or the DID, with the right password', () => {
    expect(checkSignIn(hosted, '@Someone.Test ', 'password')).toEqual({did: 'did:plc:a'})
    expect(checkSignIn(hosted, 'did:plc:a', 'password')).toEqual({did: 'did:plc:a'})
  })
  it('says which part is wrong', () => {
    expect(checkSignIn(hosted, 'someone.test', 'Password')).toEqual({property: 'password', message: 'Incorrect password for @someone.test.'})
    expect(checkSignIn(hosted, 'nobody.test', 'password')).toMatchObject({property: 'handle'})
  })
  it('gives every account the PDS hosts a password', () => {
    const passwords = (pds as {passwords?: Record<string, string>}).passwords ?? {}
    for (const did of pds.accounts) expect(passwords[did]).toBeTruthy()
  })
})
