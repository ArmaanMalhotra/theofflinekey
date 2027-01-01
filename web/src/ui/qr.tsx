import qrcode from "qrcode-generator";
import { formatCode } from "../core/keys";
import { t } from "../core/words";

function modules(text: string): boolean[][] {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
}

export function Qr({ text, label }: { text: string; label: string }) {
  const grid = modules(text);
  const size = grid.length + 8;
  const d = grid.flatMap((row, r) => row.map((dark, c) => (dark ? `M${c + 4} ${r + 4}h1v1h-1z` : ""))).join("");
  return (
    <svg class="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shape-rendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={d} fill="#14213d" />
    </svg>
  );
}

/** A picture of the key card, for people who print from another device. */
export async function keyPicture(link: string, code: string, name: string): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = 1000;
  canvas.height = 1240;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 1000, 1240);
  const grid = modules(link);
  const cell = Math.floor(820 / grid.length);
  const left = Math.round((1000 - cell * grid.length) / 2);
  ctx.fillStyle = "#14213d";
  grid.forEach((row, r) => row.forEach((dark, c) => { if (dark) ctx.fillRect(left + c * cell, 90 + r * cell, cell, cell); }));
  ctx.textAlign = "center";
  ctx.font = "700 60px system-ui, sans-serif";
  ctx.fillText(name.slice(0, 26), 500, 1020, 900);
  ctx.font = "44px ui-monospace, monospace";
  ctx.fillText(formatCode(code), 500, 1095, 900);
  ctx.font = "32px system-ui, sans-serif";
  ctx.fillText(t`The Offline Key. Keep this away from your phone.`, 500, 1170, 900);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no picture"))), "image/png"));
}

/** Four identical cards on one page. Only visible in print. */
export function KeySheet({ link, code, name }: { link: string; code: string; name: string }) {
  return (
    <section class="key-sheet">
      <h1>{name}</h1>
      <p>{t`Four copies of the same key. Cut them out and leave them somewhere you have to walk to.`}</p>
      <div class="cards">
        {[0, 1, 2, 3].map((i) => (
          <div class="key-card" key={i}>
            <Qr text={link} label={t`Key`} />
            <strong>{name}</strong>
            <code>{formatCode(code)}</code>
            <small>{t`Point a phone camera here to start or end a session.`}</small>
          </div>
        ))}
      </div>
    </section>
  );
}
