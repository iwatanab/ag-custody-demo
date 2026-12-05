import * as dagCbor from '@ipld/dag-cbor'
import {sha256} from '@noble/hashes/sha2.js'
import {CID} from 'multiformats/cid'
import * as Digest from 'multiformats/hashes/digest'

function toIpld(v: any): any {
  if (Array.isArray(v)) return v.map(toIpld)
  if (v && typeof v === 'object') {
    if (typeof v.$link === 'string' && Object.keys(v).length === 1) return CID.parse(v.$link)
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toIpld(x)]))
  }
  return v
}

/** The CID of a record: SHA-256 over its DAG-CBOR encoding. */
export function cidForRecord(value: unknown) {
  const bytes = dagCbor.encode(toIpld(value))
  return CID.createV1(dagCbor.code, Digest.create(0x12, sha256(bytes))).toString()
}

/** The CID of a blob: SHA-256 over its bytes, with the raw codec, as a PDS computes it. */
export function cidForBytes(bytes: Uint8Array) {
  return CID.createV1(0x55, Digest.create(0x12, sha256(bytes))).toString()
}
