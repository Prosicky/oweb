// Webová verze videí: videa z dronu mají 4K a desítky Mbit/s, což se při přehrávání seká.
// Originál zůstává na disku, na webu se po zpracování přehrává menší kopie (max. 1080p).
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const MAX_SIDE = 1920;
const MAX_BITRATE = 10_000_000;

function run(command, args) {
    return new Promise((resolve, reject) => {
        execFile(command, args, { maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
            if (error) {
                error.message = `${command}: ${stderr || error.message}`;
                reject(error);
                return;
            }
            resolve(stdout);
        });
    });
}

async function isWebFriendly(filePath) {
    const info = JSON.parse(await run('ffprobe', [
        '-v', 'error', '-select_streams', 'v:0',
        '-show_entries', 'stream=codec_name,width,height,pix_fmt:format=bit_rate',
        '-of', 'json', filePath,
    ]));
    const video = info.streams?.[0];
    return Boolean(video)
        && ['h264', 'vp8', 'vp9'].includes(video.codec_name)
        && video.pix_fmt === 'yuv420p'
        && Math.max(video.width, video.height) <= MAX_SIDE
        && Number(info.format?.bit_rate) <= MAX_BITRATE;
}

function createVideoOptimizer({ uploadsDir, readProjects, writeProjects }) {
    let queue = Promise.resolve();

    function findItem(projects, id) {
        return projects.flatMap((project) => project.items).find((item) => item.id === id);
    }

    function updateItem(id, changes) {
        const projects = readProjects();
        const item = findItem(projects, id);
        if (!item) return false;
        Object.assign(item, changes);
        writeProjects(projects);
        return true;
    }

    async function optimize(id) {
        const item = findItem(readProjects(), id);
        if (!item || item.kind !== 'video' || item.optimized) return;

        const source = path.join(uploadsDir, path.basename(item.filename));
        if (await isWebFriendly(source)) {
            updateItem(id, { optimized: true });
            return;
        }

        const webFilename = `${id}.web.mp4`;
        const target = path.join(uploadsDir, webFilename);
        const partial = path.join(uploadsDir, `${id}.part.mp4`);
        console.log(`Zpracovávám video ${item.filename}…`);
        try {
            await run('ffmpeg', [
                '-y', '-v', 'error', '-i', source,
                '-map', '0:v:0', '-map', '0:a:0?',
                '-vf', `scale='min(${MAX_SIDE},iw)':'min(${MAX_SIDE},ih)':force_original_aspect_ratio=decrease:force_divisible_by=2`,
                '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23',
                '-maxrate', '8M', '-bufsize', '16M', '-pix_fmt', 'yuv420p',
                '-c:a', 'aac', '-b:a', '128k',
                '-movflags', '+faststart', '-threads', '2',
                partial,
            ]);
            fs.renameSync(partial, target);
        } finally {
            fs.rmSync(partial, { force: true });
        }

        const saved = updateItem(id, {
            optimized: true,
            webFilename,
            mimeType: 'video/mp4',
            url: `/api/uploads/${encodeURIComponent(webFilename)}`,
        });
        if (!saved) {
            // Položku mezitím někdo smazal
            fs.rmSync(target, { force: true });
            return;
        }
        console.log(`Video ${webFilename} je hotové.`);
    }

    // Zpracovává se vždy jen jedno video, ať server nedojde paměť
    function enqueue(id) {
        queue = queue
            .then(() => optimize(id))
            .catch((error) => console.error(`Video ${id} se nepodařilo zpracovat:`, error.message));
    }

    return { enqueue };
}

module.exports = { createVideoOptimizer };
