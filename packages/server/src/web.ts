import { type Server, createServer } from "node:http";
import type { AddressInfo } from "node:net";
import sirv from "sirv";

import { LOCAL_SERVER_PATH } from "@corpus-query-tool/engine-api";

import type { LoadedRelease } from "./index";

export interface WebServer {
  server: Server;
  // Where the GUI of the release is, e.g. http://127.0.0.1:1234/<hash>/
  guiUrl: string;
}

/**
 * Serves the files of a release under /<release hash>/, on 127.0.0.1. The GUI
 * of the release opens the links of results there. It also serves the file
 * that tells the GUI it runs locally.
 */
export async function startWebServer(release: LoadedRelease, port = 0): Promise<WebServer> {
  const prefix = `/${release.manifest.release_hash}/`;
  // A release never changes: sirv lists its files once, and only serves them.
  const serve = sirv(release.folder, { etag: true });

  const server = createServer((request, response) => {
    const url = request.url ?? "/";
    if (new URL(url, "http://localhost").pathname === prefix.slice(0, -1)) {
      response.writeHead(301, { location: prefix }).end();
      return;
    }
    if (!url.startsWith(prefix)) {
      response.writeHead(404).end();
      return;
    }

    // sirv serves the path within the release.
    request.url = url.slice(prefix.length - 1);
    if (new URL(request.url, "http://localhost").pathname === `/${LOCAL_SERVER_PATH}`) {
      response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ local: true }));
      return;
    }
    serve(request, response);
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  const address = server.address() as AddressInfo;
  return { server, guiUrl: `http://127.0.0.1:${address.port}${prefix}` };
}
