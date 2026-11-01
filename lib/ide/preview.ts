export function previewDocument(files: Record<string, string>) {
  const html = files["index.html"] ?? "";
  const css = (files["style.css"] ?? "").replace(/<\/style/gi, "<\\/style");
  const js = (files["main.js"] ?? "").replace(/<\/script/gi, "<\\/script");
  return `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'; worker-src 'none'"><style>${css}</style></head><body>${html}<script>${js}</script></body></html>`;
}
