// Stored ZIP (no compression). Browser-native Blobs keep the archive out of
// the Vercel response-size limit. UTF-8 names, CRC32 and central directory.
const CRC = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC[n] = c >>> 0;
}
export function crc32(bytes: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
type Entry = { name: string; bytes: Uint8Array<ArrayBuffer> };
export function buildZip(entries: Entry[]): Blob {
  if (entries.length > 65535) throw new Error("Demasiados ficheiros.");
  const parts: BlobPart[] = [], central: BlobPart[] = [];
  let offset = 0, centralSize = 0;
  const encoder = new TextEncoder();
  const names = new Set<string>();
  for (const { name, bytes } of entries) {
    if (!name || name.startsWith("/") || name.includes("\\") ||
      name.split("/").some(x => !x || x === "." || x === "..") || names.has(name))
      throw new Error("Nome de ficheiro inválido ou duplicado.");
    names.add(name);
    const n = encoder.encode(name);
    const checksum = crc32(bytes);
    if (n.length > 65535 || bytes.length > 0xffffffff || offset + bytes.length + n.length + 30 > 0xffffffff)
      throw new Error("Arquivo demasiado grande.");
    const local = new Uint8Array(30 + n.length);
    const l = new DataView(local.buffer);
    l.setUint32(0, 0x04034b50, true);
    l.setUint16(4, 20, true); l.setUint16(6, 0x800, true);
    l.setUint16(12, 0x21, true);
    l.setUint32(14, checksum, true); l.setUint32(18, bytes.length, true);
    l.setUint32(22, bytes.length, true); l.setUint16(26, n.length, true);
    local.set(n, 30);
    const cd = new Uint8Array(46 + n.length);
    const v = new DataView(cd.buffer);
    v.setUint32(0, 0x02014b50, true);
    v.setUint16(4, 20, true); v.setUint16(6, 20, true); v.setUint16(8, 0x800, true);
    v.setUint16(14, 0x21, true);
    v.setUint32(16, checksum, true); v.setUint32(20, bytes.length, true);
    v.setUint32(24, bytes.length, true); v.setUint16(28, n.length, true);
    v.setUint32(42, offset, true); cd.set(n, 46);
    parts.push(local, bytes); central.push(cd);
    offset += local.length + bytes.length; centralSize += cd.length;
  }
  if (offset + centralSize + 22 > 0xffffffff) throw new Error("Arquivo demasiado grande.");
  const end = new Uint8Array(22), v = new DataView(end.buffer);
  v.setUint32(0, 0x06054b50, true);
  v.setUint16(8, entries.length, true); v.setUint16(10, entries.length, true);
  v.setUint32(12, centralSize, true); v.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], { type: "application/zip" });
}
