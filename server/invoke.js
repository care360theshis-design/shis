import { Readable } from "node:stream";
import app from "./app.js";

function invoke(method, url, body, headers) {
  const payload = body ? Buffer.from(body) : Buffer.alloc(0);
  const normalized = {};
  for (const [key, value] of Object.entries(headers || {})) {
    normalized[key.toLowerCase()] = value;
  }
  if (payload.length) normalized["content-length"] = String(payload.length);
  normalized["content-type"] = normalized["content-type"] || "application/json";

  return new Promise((resolve, reject) => {
    const req = Readable.from(payload.length ? [payload] : []);
    req.method = method;
    req.url = url;
    req.headers = normalized;
    req.httpVersion = "1.1";
    req.socket = { remoteAddress: "127.0.0.1" };

    const chunks = [];
    let statusCode = 200;
    const res = {
      statusCode: 200,
      headersSent: false,
      setHeader() {},
      getHeader() {},
      writeHead(code) {
        statusCode = code;
        this.statusCode = code;
        return this;
      },
      write(chunk) {
        if (chunk) chunks.push(Buffer.from(chunk));
        return true;
      },
      end(chunk) {
        if (chunk) chunks.push(Buffer.from(chunk));
        const text = Buffer.concat(chunks).toString("utf8");
        let parsed = {};
        try {
          parsed = text ? JSON.parse(text) : {};
        } catch {
          parsed = {};
        }
        const code = statusCode || this.statusCode || 200;
        if (code >= 400) {
          reject(new Error(parsed.hint || parsed.error || "The database did not answer"));
          return;
        }
        resolve(parsed);
      },
    };

    try {
      app(req, res);
    } catch (error) {
      reject(error);
    }
  });
}

export function callApi(path, init = {}) {
  return invoke(init.method || "GET", path, init.body, init.headers);
}
