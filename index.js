const express = require("express");
const fetch   = require("node-fetch");
const app     = express();

app.get("/img", async (req, res) => {
    const url = req.query.url;
    if (!url) return res.status(400).send("Missing ?url=");
    try {
        const r = await fetch(decodeURIComponent(url), {
            headers: { "User-Agent": "Mozilla/5.0" }
        });
        if (!r.ok) return res.status(r.status).send("Upstream error");
        const buf = await r.buffer();

        let sharp;
        try { sharp = require("sharp"); } catch(e) { sharp = null; }

        if (sharp) {
            const SIZE = 240;
            // Get original image metadata
            const meta = await sharp(buf).metadata();
            const w = meta.width || SIZE;
            const h = meta.height || SIZE;

            // Scale to fit inside SIZE x SIZE keeping aspect ratio
            const scale = Math.min(SIZE / w, SIZE / h);
            const newW  = Math.round(w * scale);
            const newH  = Math.round(h * scale);
            const left  = Math.floor((SIZE - newW) / 2);
            const top   = Math.floor((SIZE - newH) / 2);

            const resized = await sharp(buf)
                .resize(newW, newH, { fit: "fill" })
                .toBuffer();

            const canvas = await sharp({
                create: {
                    width:      SIZE,
                    height:     SIZE,
                    channels:   4,
                    background: { r: 0, g: 0, b: 0, alpha: 0 } // Trong suốt
                }
            })
            .composite([{ input: resized, left, top }])
            .png()
            .toBuffer();

            res.set("Content-Type", "image/png");
            res.set("Cache-Control", "public, max-age=86400");
            return res.send(canvas);
        }

        // Fallback nếu sharp không có
        const ct = r.headers.get("content-type") || "image/png";
        res.set("Content-Type", ct);
        res.set("Cache-Control", "public, max-age=86400");
        res.send(buf);
    } catch (e) {
        res.status(500).send("Error: " + e.message);
    }
});

app.listen(process.env.PORT || 3000, () => {
    console.log("Proxy running on port", process.env.PORT || 3000);
});
