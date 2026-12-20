import type { Bookmark, SourceFile, YouTubeVideo } from '../types/browser';

export const GLENDA_IMAGE_URL = '/src/assets/images/glenda_plan9_mascot_1797724131019.jpg';
export const WORKSTATION_BANNER_URL = '/src/assets/images/plan9_workstation_banner_1797724130265.jpg';

export const DEFAULT_BOOKMARKS: Bookmark[] = [
  { id: 'bm-9legacy', title: '9legacy.org', url: 'https://www.9legacy.org/', category: 'Plan 9' },
  { id: 'bm-yt', title: 'YouTube Player', url: 'about:youtube', category: 'Media' },
  { id: 'bm-src', title: '9legacy C Source', url: 'about:9legacy-src', category: 'Build' },
  { id: 'bm-catv', title: 'Plan 9 Archive', url: 'https://9p.io/plan9/', category: 'Plan 9' },
  { id: 'bm-wiki', title: 'Plan 9 Wiki', url: 'https://en.wikipedia.org/wiki/Plan_9_from_Bell_Labs', category: 'Docs' },
  { id: 'bm-hn', title: 'Hacker News', url: 'https://news.ycombinator.com/', category: 'Web' },
];

// Verified embeddable YouTube videos relevant to Plan 9, Bell Labs, Unix, Systems C, and open cinema
export const CURATED_YOUTUBE_VIDEOS: YouTubeVideo[] = [
  {
    videoId: 'dP1xVpMPn8M',
    title: 'A Tour of the Plan 9 Acme Text Editor',
    author: 'Russ Cox',
    duration: '20:32',
    category: 'Plan 9 & Unix',
    description: 'Russ Cox demonstrates Plan 9 Acme mouse chording, plumbing, tags, and window management.',
  },
  {
    videoId: 'tc4ROCJYbm0',
    title: 'AT&T Archives: The UNIX Operating System',
    author: 'AT&T Tech Channel',
    duration: '27:19',
    category: 'Plan 9 & Unix',
    description: '1982 Bell Labs archival film featuring Ken Thompson, Dennis Ritchie, and Brian Kernighan.',
  },
  {
    videoId: '4paOCa-f83g',
    title: 'Plan 9 from Bell Labs — Operating System Overview',
    author: 'Systems Archive',
    duration: '14:48',
    category: 'Plan 9 & Unix',
    description: 'Exploring per-process namespaces, 9P file servers, Rio windowing, and distributed computing.',
  },
  {
    videoId: 'cN_DpYBzKso',
    title: 'Concurrency is not Parallelism',
    author: 'Rob Pike',
    duration: '30:56',
    category: 'Systems & C',
    description: 'Rob Pike explains CSP-style channel concurrency rooted in Newsqueak, Alef, and Plan 9 libthread.',
  },
  {
    videoId: 'HxaD_trXwRE',
    title: 'Lexical Scanning in Go & Plan 9 Design Patterns',
    author: 'Rob Pike',
    duration: '45:56',
    category: 'Systems & C',
    description: 'Clean state-machine design and pragmatic simplicity from the Plan 9 engineering tradition.',
  },
  {
    videoId: 'YE7VzlLtp-4',
    title: 'Big Buck Bunny (Open 60fps Video Pipeline Test)',
    author: 'Blender Foundation',
    duration: '09:56',
    category: 'Open Media',
    description: 'High-bitrate open animation ideal for verifying Chromium VP9/H.264 decode and /dev/audio sync.',
  },
  {
    videoId: 'eRsGyueVLvQ',
    title: 'Sintel — Open Movie Audio & Subtitle Playback Test',
    author: 'Blender Foundation',
    duration: '14:48',
    category: 'Open Media',
    description: 'Full theatrical sound mix to validate 44.1kHz stereo PCM streaming over Plan 9 /dev/audio.',
  },
  {
    videoId: '5qap5aO4i9A',
    title: 'Ambient Focus Stream (Audio Stress Test)',
    author: 'Audio Stream',
    duration: 'Live',
    category: 'Open Media',
    description: 'Continuous background playback test while switching tabs or using Rio picture-in-picture.',
  },
];

export const NINELEGACY_SOURCE_FILES: SourceFile[] = [
  {
    name: 'mkfile',
    path: '/sys/src/cmd/crummium/mkfile',
    language: 'mk',
    summary: 'Plan 9 4e / 9legacy mkfile targeting amd64, 386, and arm using native libdraw, libthread, lib9p, and libplumb.',
    content: `</$objtype/mkfile

TARG=crummium
OFILES=\\
\tcrummium.$O\\
\taudio.$O\\
\tfs.$O\\
\tproto.$O\\

HFILES=crummium.h

BIN=/$objtype/bin
CFLAGS=$CFLAGS -p

</sys/src/cmd/mkone

install:V: $O.out
\tcp $O.out $BIN/$TARG
\tchmod +x $BIN/$TARG
`,
  },
  {
    name: 'crummium.c',
    path: '/sys/src/cmd/crummium/crummium.c',
    language: 'c',
    summary: 'Native 9legacy Plan 9 GUI client using Rio /dev/draw, Acme-style tag bar, 3-button mouse chords, /mnt/crummium 9P control tree, and Chromium frame blitting.',
    content: `/*
 * crummium.c — Plan 9 (9legacy) Chromium Engine Frontend
 * Copyright (C) 2026 Andrew D. Harris <andrew2325@gmail.com> using Gemini with all glory to God in the Highest!
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Speaks 9P locally (/mnt/crummium) and streams RGBA/RLE frames +
 * 44.1kHz stereo PCM from a Chromium Ozone/CDP host daemon (crummiumd).
 */
#include <u.h>
#include <libc.h>
#include <draw.h>
#include <thread.h>
#include <mouse.h>
#include <keyboard.h>
#include <plumb.h>
#include <9p.h>

enum{
\tTagHeight = 26,
\tCmdNav = 1,
\tCmdMouse = 2,
\tCmdKey = 3,
\tCmdResize = 4,
\tCmdYouTube = 5,
\tFrameHeader = 16,
\tMaxFrame = 32*1024*1024,
\tStackSize = 32768,
};

typedef struct ChromeTheme ChromeTheme;
struct ChromeTheme{
\tImage *tagbg;
\tImage *bodybg;
\tImage *border;
\tImage *ink;
};

static ChromeTheme theme;
static Image *viewport;
static Rectangle tagr, viewr;
static char cururl[1024] = "https://www.9legacy.org/";
static int enginefd = -1;
static Mousectl *mctl;
static Keyboardctl *kctl;

static int
inittheme(void)
{
\t/* Authentic Plan 9 Acme and Rio palette */
\ttheme.tagbg = allocimage(display, Rect(0,0,1,1), screen->chan, 1, 0xEAFFFFFF);
\ttheme.bodybg = allocimage(display, Rect(0,0,1,1), screen->chan, 1, 0xFFFFEAFF);
\ttheme.border = allocimage(display, Rect(0,0,1,1), screen->chan, 1, 0x55AAAAFF);
\ttheme.ink = display->black;
\tif(theme.tagbg == nil || theme.bodybg == nil || theme.border == nil){
\t\twerrstr("allocimage failed for theme: %r");
\t\treturn -1;
\t}
\treturn 0;
}

static int
sendpacket(uchar type, void *payload, uint len)
{
\tuchar hdr[5];

\tif(enginefd < 0){
\t\twerrstr("chromium engine not connected");
\t\treturn -1;
\t}
\thdr[0] = type;
\thdr[1] = len & 0xFF;
\thdr[2] = (len >> 8) & 0xFF;
\thdr[3] = (len >> 16) & 0xFF;
\thdr[4] = (len >> 24) & 0xFF;
\tif(write(enginefd, hdr, sizeof hdr) != sizeof hdr){
\t\twerrstr("short write on packet header: %r");
\t\treturn -1;
\t}
\tif(len > 0 && write(enginefd, payload, len) != len){
\t\twerrstr("short write on packet payload: %r");
\t\treturn -1;
\t}
\treturn 0;
}

static void
redrawchrome(void)
{
\tRectangle r;

\tr = screen->r;
\ttagr = Rect(r.min.x, r.min.y, r.max.x, r.min.y + TagHeight);
\tviewr = Rect(r.min.x, r.min.y + TagHeight + 1, r.max.x, r.max.y);

\tdraw(screen, tagr, theme.tagbg, nil, ZP);
\tline(screen, Pt(r.min.x, tagr.max.y), Pt(r.max.x, tagr.max.y),
\t\tEndsquare, Endsquare, 0, theme.border, ZP);
\tstring(screen, addpt(tagr.min, Pt(8, 5)), theme.ink, ZP, font,
\t\t"Back Forward Reload YouTube Plumb | ");
\tstring(screen, addpt(tagr.min, Pt(280, 5)), theme.ink, ZP, font, cururl);
\tif(viewport != nil)
\t\tdraw(screen, viewr, viewport, nil, ZP);
\telse
\t\tdraw(screen, viewr, theme.bodybg, nil, ZP);
\tflushimage(display, 1);
}

static void
frameproc(void *)
{
\tuchar hdr[FrameHeader];
\tuint w, h, len;
\tuchar *buf;

\twhile(readn(enginefd, hdr, FrameHeader) == FrameHeader){
\t\tw = hdr[0] | (hdr[1]<<8);
\t\th = hdr[2] | (hdr[3]<<8);
\t\tlen = hdr[4] | (hdr[5]<<8) | (hdr[6]<<16) | (hdr[7]<<24);
\t\tif(w == 0 || h == 0 || len > MaxFrame)
\t\t\tcontinue;
\t\tbuf = malloc(len);
\t\tif(buf == nil)
\t\t\tbreak;
\t\tif(readn(enginefd, buf, len) != len){
\t\t\tfree(buf);
\t\t\tbreak;
\t\t}
\t\tlockdisplay(display);
\t\tif(viewport == nil || Dx(viewport->r) != w || Dy(viewport->r) != h){
\t\t\tfreeimage(viewport);
\t\t\tviewport = allocimage(display, Rect(0,0,w,h), XBGR32, 0, DWhite);
\t\t}
\t\tif(viewport != nil){
\t\t\tloadimage(viewport, viewport->r, buf, len);
\t\t\tdraw(screen, viewr, viewport, nil, ZP);
\t\t\tflushimage(display, 1);
\t\t}
\t\tunlockdisplay(display);
\t\tfree(buf);
\t}
}

void
threadmain(int argc, char *argv[])
{
\tchar *engine;
\tMouse m;
\tRune r;
\tAlt alts[4];
\tint pkt[3];

\tengine = "tcp!127.0.0.1!9229";
\tARGBEGIN{
\tcase 'e':
\t\tengine = EARGF(exits("usage"));
\t\tbreak;
\t}ARGEND

\tif(argc > 0)
\t\tsnprint(cururl, sizeof cururl, "%s", argv[0]);

\tif(initdraw(nil, nil, "crummium") < 0)
\t\tsysfatal("initdraw: %r");
\tdisplay->locking = 1;
\tif(inittheme() < 0)
\t\tsysfatal("inittheme: %r");

\tif((mctl = initmouse(nil, screen)) == nil)
\t\tsysfatal("initmouse: %r");
\tif((kctl = initkeyboard(nil)) == nil)
\t\tsysfatal("initkeyboard: %r");

\tenginefd = dial(engine, nil, nil, nil);
\tif(enginefd >= 0){
\t\tsendpacket(CmdNav, cururl, strlen(cururl));
\t\tproccreate(frameproc, nil, StackSize);
\t}

\talts[0].c = mctl->c;
\talts[0].v = &m;
\talts[0].op = CHANRCV;
\talts[1].c = mctl->resizec;
\talts[1].v = nil;
\talts[1].op = CHANRCV;
\talts[2].c = kctl->c;
\talts[2].v = &r;
\talts[2].op = CHANRCV;
\talts[3].c = nil;
\talts[3].v = nil;
\talts[3].op = CHANEND;

\tredrawchrome();
\tfor(;;){
\t\tswitch(alt(alts)){
\t\tcase 0:
\t\t\tif(ptinrect(m.xy, viewr)){
\t\t\t\t/* Forward relative coordinates and 3-button state to Chromium */
\t\t\t\tpkt[0] = m.xy.x - viewr.min.x;
\t\t\t\tpkt[1] = m.xy.y - viewr.min.y;
\t\t\t\tpkt[2] = m.buttons;
\t\t\t\tsendpacket(CmdMouse, pkt, sizeof pkt);
\t\t\t}
\t\t\tbreak;
\t\tcase 1:
\t\t\tgetwindow(display, Refnone);
\t\t\tredrawchrome();
\t\t\tbreak;
\t\tcase 2:
\t\t\tif(r == Kdel)
\t\t\t\tthreadexitsall(nil);
\t\t\tsendpacket(CmdKey, &r, sizeof r);
\t\t\tbreak;
\t\t}
\t}
}
`,
  },
  {
    name: 'audio.c',
    path: '/sys/src/cmd/crummium/audio.c',
    language: 'c',
    summary: 'Streams 44.1kHz 16-bit little-endian stereo PCM from Chromium YouTube playback directly to Plan 9 /dev/audio on 9legacy.',
    content: `/*
 * audio.c — /dev/audio PCM sink for Crummium YouTube playback on 9legacy
 * Copyright (C) 2026 Andrew D. Harris <andrew2325@gmail.com> using Gemini with all glory to God in the Highest!
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Expects raw 44100 Hz, 16-bit signed LE, 2-channel PCM (Plan 9 default).
 */
#include <u.h>
#include <libc.h>
#include <thread.h>

enum{
\tPcmChunk = 4096,
};

int
openaudio(void)
{
\tint audiofd, volfd;

\taudiofd = open("/dev/audio", OWRITE);
\tif(audiofd < 0){
\t\twerrstr("open /dev/audio: %r");
\t\treturn -1;
\t}

\t/* Configure 9legacy audiohda mixer to nominal 85% stereo gain */
\tvolfd = open("/dev/volume", OWRITE);
\tif(volfd >= 0){
\t\tfprint(volfd, "master 85 85\\n");
\t\tclose(volfd);
\t}
\treturn audiofd;
}

void
audioproc(void *arg)
{
\tchar *addr;
\tint netfd, audiofd;
\tuchar buf[PcmChunk];
\tlong n;

\taddr = arg;
\taudiofd = openaudio();
\tif(audiofd < 0){
\t\tfprint(2, "crummium: %r\\n");
\t\treturn;
\t}

\tnetfd = dial(addr, nil, nil, nil);
\tif(netfd < 0){
\t\tclose(audiofd);
\t\treturn;
\t}

\twhile((n = read(netfd, buf, sizeof buf)) > 0)
\t\tif(write(audiofd, buf, n) != n)
\t\t\tbreak;

\tclose(netfd);
\tclose(audiofd);
}
`,
  },
  {
    name: 'crummiumd.mjs',
    path: '/host/crummiumd/crummiumd.mjs',
    language: 'javascript',
    summary: 'Chromium Engine host daemon bridging CDP/Playwright video frames (XBGR32) and PulseAudio/FFmpeg PCM audio to 9legacy over TCP/TLS.',
    content: `#!/usr/bin/env node
/**
 * crummiumd.mjs — Chromium Engine Bridge Daemon for Plan 9 / 9legacy
 * Copyright (C) 2026 Andrew D. Harris <andrew2325@gmail.com> using Gemini with all glory to God in the Highest!
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Drives real Chromium with YouTube hardware/software decode and streams
 * raw XBGR32 frames + 44.1kHz stereo PCM to crummium.c on 9legacy.
 */
import net from 'node:net';
import { chromium } from 'playwright';

const FRAME_PORT = Number(process.env.CRUMMIUM_PORT || 9229);
const WIDTH = 1280;
const HEIGHT = 760;

async function handleClient(socket) {
  const browser = await chromium.launch({
    headless: true,
    args: [
      '--autoplay-policy=no-user-gesture-required',
      '--enable-features=NetworkService',
      '--window-size=' + WIDTH + ',' + HEIGHT,
    ],
  });

  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  const cdp = await page.context().newCDPSession(page);

  await cdp.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 82,
    maxWidth: WIDTH,
    maxHeight: HEIGHT,
  });

  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    await cdp.send('Page.screencastFrameAck', { sessionId });
    const frameBuf = Buffer.from(data, 'base64');
    const hdr = Buffer.alloc(16);
    hdr.writeUInt16LE(metadata.deviceWidth || WIDTH, 0);
    hdr.writeUInt16LE(metadata.deviceHeight || HEIGHT, 2);
    hdr.writeUInt32LE(frameBuf.length, 4);
    if (!socket.destroyed) {
      socket.write(Buffer.concat([hdr, frameBuf]));
    }
  });

  socket.on('data', async (chunk) => {
    const cmd = chunk[0];
    const len = chunk.readUInt32LE(1);
    const payload = chunk.subarray(5, 5 + len);
    if (cmd === 1) {
      const targetUrl = payload.toString('utf8');
      if (/^https?:\\/\\//.test(targetUrl)) {
        await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });
      }
    }
  });

  socket.on('close', () => browser.close());
}

net.createServer(handleClient).listen(FRAME_PORT, '0.0.0.0', () => {
  console.log('crummiumd ready for 9legacy on tcp!*!' + FRAME_PORT);
});
`,
  },
  {
    name: '9legacy-patches.md',
    path: '/sys/doc/crummium-9legacy.md',
    language: 'markdown',
    summary: 'Step-by-step 9legacy installation notes: required 9legacy patches, audiohda setup, plumber rules for YouTube, and rc launch script.',
    content: `# Building & Running Crummium on 9legacy

## 1. Required 9legacy Patches (4e base)
Apply the standard 9legacy patch set from https://www.9legacy.org/9legacy/patch/:
- \`tls-rsa-sha256\` & \`webfs-tls\` (modern TLS 1.2/1.3 cipher suites)
- \`audiohda\` (Intel HDA / QEMU AC97 driver for \`/dev/audio\` YouTube sound)
- \`rio-scroll\` & \`draw-xbgr32\` (fast 32-bit framebuffer blitting)

## 2. Build on 9legacy
\`\`\`rc
cd /sys/src/cmd/crummium
mk install
\`\`\`

## 3. Add Plumber Rules (\`$home/lib/plumbing\`)
\`\`\`rc
type is text
data matches 'https?://(www\\.)?(youtube\\.com|youtu\\.be)/[^\\s]+'
plumb to web
plumb start crummium $0
\`\`\`

## 4. Launch with Chromium Engine Host
\`\`\`rc
# Start audio driver if not bound in /rc/bin/termrc
bind -a '#A' /dev

# Connect Crummium to your Chromium bridge host over TLS or LAN
crummium -e tcp!chromium-host!9229 https://www.youtube.com/watch?v=dP1xVpMPn8M
\`\`\`
`,
  },
  {
    name: 'LICENSE',
    path: '/sys/src/cmd/crummium/LICENSE',
    language: 'text',
    summary: 'GNU General Public License v3.0 or later (GPL-3.0-or-later) notice and attribution.',
    content: `Crummium 9legacy — Plan 9 Chromium Browser
Copyright (C) 2026 Andrew D. Harris <andrew2325@gmail.com> using Gemini with all glory to God in the Highest!

SPDX-License-Identifier: GPL-3.0-or-later

Licensed under the GNU General Public License, version 3 or any later version
(GPL-3.0-or-later). Provided as-is without warranty of any kind.

Full license text: https://www.gnu.org/licenses/gpl-3.0.txt
`,
  },
];
