// The one text file out of a zip, without unpacking the rest: WhatsApp puts the chat and all its pictures in one zip, which can be very big.
// Only the list at the end and the text itself are read. Uses the browser's own DecompressionStream.
const u16 = (v, i) => v.getUint16(i, true), u32 = (v, i) => v.getUint32(i, true), view = async (blob) => new DataView(await blob.arrayBuffer());
export async function textInZip(file) {
  const tail = await view(file.slice(Math.max(0, file.size - 66000))); let e = -1; for (let i = tail.byteLength - 22; i >= 0; i--) if (u32(tail, i) === 0x06054b50) { e = i; break; } if (e < 0) throw new Error('This zip can’t be read');
  const size = u32(tail, e + 12), at = u32(tail, e + 16); if (at === 0xffffffff || size > 5e7) throw new Error('This zip is too big'); const dir = await view(file.slice(at, at + size)), dec = new TextDecoder(), found = [];
  for (let i = 0; i + 46 <= dir.byteLength && u32(dir, i) === 0x02014b50;) { const n = u16(dir, i + 28), x = u16(dir, i + 30), c = u16(dir, i + 32), name = dec.decode(new Uint8Array(dir.buffer, dir.byteOffset + i + 46, n)); if (/\.(txt|json)$/i.test(name) && !/^__MACOSX/.test(name)) found.push({ name, how: u16(dir, i + 10), packed: u32(dir, i + 20), size: u32(dir, i + 24), at: u32(dir, i + 42) }); i += 46 + n + x + c; }
  const f = found.sort((a, b) => (/chat/i.test(b.name) ? 1 : 0) - (/chat/i.test(a.name) ? 1 : 0) || b.size - a.size)[0]; if (!f) throw new Error('There is no chat in this zip'); if (f.size > 1e8) throw new Error('This chat is too big');
  const head = await view(file.slice(f.at, f.at + 30)), from = f.at + 30 + u16(head, 26) + u16(head, 28), part = file.slice(from, from + f.packed);
  if (f.how === 0) return { name: f.name, text: await part.text() }; if (f.how !== 8) throw new Error('This zip can’t be read'); return { name: f.name, text: await new Response(part.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() };
}
