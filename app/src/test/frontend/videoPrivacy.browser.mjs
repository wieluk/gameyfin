import assert from "node:assert/strict";
import {mkdir, mkdtemp, rm, writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
import {createServer} from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Showing trailers must not contact anyone. Playing one contacts only its host.
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const app = fileURLToPath(new URL("../../../", import.meta.url));
await mkdir(resolve(app, "build"), {recursive: true});
const fixture = await mkdtemp(resolve(app, "build/video-privacy-"));
let server;
let browser;
try {
    await writeFile(resolve(fixture, "index.html"), '<div id="root"></div><script type="module" src="./fixture.tsx"></script>');
    await writeFile(resolve(fixture, "fixture.tsx"), `
        import React from "react";
        import {createRoot} from "react-dom/client";
        import {Card} from "@heroui/react";
        import VideoPlayer from "Frontend/components/general/covers/VideoPlayer";
        import "Frontend/main.css";
        const urls = ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://stream.mux.com/abc123",
            "https://vimeo.com/12345", "https://video.example/trailer.mp4"];
        createRoot(document.getElementById("root")).render(<main>{urls.map(url =>
            <Card key={url} className="p-0" style={{width: 480, height: 270}} data-testid={new URL(url).hostname}>
                <VideoPlayer src={url} playing/>
            </Card>)}</main>);
    `);
    server = await createServer({
        configFile: false, root: app, cacheDir: resolve(fixture, ".vite"), plugins: [react(), tailwindcss()],
        resolve: {alias: {Frontend: resolve(app, "src/main/frontend")}}, server: {host: "127.0.0.1", port: 0}
    });
    await server.listen();
    browser = await chromium.launch({headless: true,
        ...(process.env.CHROME_EXECUTABLE ? {executablePath: process.env.CHROME_EXECUTABLE} : {})});
    const page = await browser.newPage({viewport: {width: 520, height: 1120}});
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const local = new URL(server.resolvedUrls.local[0]).host;
    const contacted = new Set();
    // Nothing leaves this machine: requests to other hosts are noted and dropped.
    await page.route(url => url.host !== local, route => {
        contacted.add(new URL(route.request().url()).hostname);
        return route.abort();
    });
    await page.goto(`${server.resolvedUrls.local[0]}build/${fixture.split("/").pop()}/index.html`, {timeout: 120_000});
    const previews = page.locator(".react-player__preview");
    await previews.nth(3).waitFor({timeout: 60_000});
    await page.waitForTimeout(1000);
    if (process.env.SCREENSHOT) await page.screenshot({path: process.env.SCREENSHOT});
    assert.deepEqual([...contacted], []);

    const mux = page.getByTestId("stream.mux.com");
    await mux.locator(".react-player__preview").click();
    await mux.locator("hls-video").waitFor({state: "attached", timeout: 60_000});
    await page.waitForTimeout(3000);
    assert.deepEqual([...contacted], ["stream.mux.com"]);
    assert.deepEqual(errors, []);
    console.log("Video privacy check passed.");
} finally {
    await browser?.close();
    await server?.close();
    await rm(fixture, {recursive: true, force: true});
}
