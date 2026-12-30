const labels = {
    台北市: [
        565,
        207
    ],
    新北市: [
        965,
        365
    ],
    基隆市: [
        954,
        255
    ],
    桃園市: [
        413,
        291
    ],
    新竹市: [
        319,
        381
    ],
    新竹縣: [
        319,
        459
    ],
    苗栗縣: [
        232,
        531
    ],
    台中市: [
        166,
        620
    ],
    彰化縣: [
        105,
        729
    ],
    雲林縣: [
        64,
        829
    ],
    嘉義市: [
        102,
        917
    ],
    嘉義縣: [
        87,
        992
    ],
    台南市: [
        88,
        1088
    ],
    高雄市: [
        140,
        1215
    ],
    屏東縣: [
        198,
        1363
    ],
    宜蘭縣: [
        952,
        494
    ],
    花蓮縣: [
        886,
        840
    ],
    南投縣: [
        910,
        705
    ],
    台東縣: [
        716,
        1194
    ]
};
const clamp = (n, lo, hi)=>Math.max(lo, Math.min(hi, n));
const mix = (a, b, t)=>a + (b - a) * t;
const ease = (n)=>n * n * (3 - 2 * n);
export function createMap(atlas, tiles, el, select, setHover, setPin) {
    const ctx = el.getContext('2d'), base = document.createElement('canvas'), g = base.getContext('2d');
    const areas = atlas.regions.map((r)=>({
            ...r,
            path: new Path2D(r.d),
            lite: new Path2D(r.lite)
        })), rings = atlas.rings.map((d)=>new Path2D(d));
    const tileIDs = new Set(tiles), cache = new Map();
    const quiet = matchMedia('(prefers-reduced-motion: reduce)');
    let w = 0, h = 0, dpr = 1, city = '', selected = null, shown = atlas.huts, terrain = true, hot = '', pin = '', anim = 0, disposed = false, dirty = true;
    let cam = {
        x: 540,
        y: 877,
        s: 1,
        angle: 0
    }, flight = null;
    let landmarks = [], roads, water;
    let hits = [], raise = new Map(), last = 0, arrive = 0, fadeTime = 0;
    const low = new Image();
    low.onload = ()=>redraw();
    low.src = '/relief.webp';
    fetch('/details.json').then((r)=>r.json()).then(([points, riversRoads, rivers])=>{
        if (disposed) return;
        landmarks = points;
        roads = new Path2D(riversRoads);
        water = new Path2D(rivers);
        redraw();
    }).catch(()=>{});
    const ratio = ()=>Math.min((w - (w < 580 ? 110 : 152)) / 945, (h - 76) / 1370);
    function target() {
        const c = areas.find((a)=>a.name === city);
        if (!c) return {
            x: 537,
            y: 876,
            s: ratio(),
            angle: 0
        };
        const [l, t, r, b] = c.b, scale = Math.min((w - (w < 520 ? 95 : 182)) / (r - l), (h - 158) / (b - t), 11);
        if (selected?.pos.length) return {
            x: selected.pos[0],
            y: selected.pos[1],
            s: Math.min(13, Math.max(6, scale * 2.25)),
            angle: 0
        };
        return {
            x: (l + r) / 2,
            y: (t + b) / 2,
            s: scale,
            angle: 0
        };
    }
    function paint() {
        if (!disposed && !anim) anim = requestAnimationFrame(draw);
    }
    function redraw() {
        dirty = true;
        paint();
    }
    function load(x, y) {
        const id = x + '-' + y;
        if (!tileIDs.has(id)) return;
        let img = cache.get(id);
        if (!img) {
            img = new Image();
            img.decoding = 'async';
            cache.set(id, img);
            img.onload = ()=>{
                if (!disposed) img.decode().then(redraw).catch(redraw);
            };
            img.src = '/topo/' + id + '.webp';
        }
        return img;
    }
    function tileRange(view) {
        let a = [];
        for(let i = Math.max(2, Math.floor((view.x - w / 2 / view.s) / 64)); i <= Math.min(14, Math.floor((view.x + w / 2 / view.s) / 64)); i++)for(let j = Math.max(2, Math.floor((view.y - h / 2 / view.s) / 64)); j <= Math.min(24, Math.floor((view.y + h / 2 / view.s) / 64)); j++)a.push([
            i,
            j
        ]);
        return a;
    }
    // The longest boundary for each mainland county excludes offshore islets.
    // Use the real coast, not just a rectangle, so the camera cannot drift out to sea.
    const landCheck = document.createElement('canvas').getContext('2d');
    const shores = areas.map(region=>{
        const rings=region.d.split('M').filter(Boolean).map(ring=>
            ring.match(/-?[0-9.]+,-?[0-9.]+/g).map(pair=>pair.split(',').map(Number)));
        const largest=rings.reduce((a,b)=>a.length>b.length?a:b);
        const parts=labels[region.name]?[largest]:rings;
        return {name:region.name,parts,
            path:new Path2D(parts.map(ring=>'M'+ring.join(' ')+'Z').join(''))};
    });
    const mainland=shores.filter(r=>labels[r.name]);
    function constrain(view) {
        const floor=ratio();
        view.s=clamp(view.s,floor,Math.max(floor,16));
        const island=city && !labels[city];
        if(!island) {
            // Fully zoomed out, keep the island centered. Unlock panning as zoom increases.
            const dx=Math.max(0, (1/floor - 1/view.s)*w/2);
            const dy=Math.max(0, (1/floor - 1/view.s)*h/2);
            view.x=clamp(view.x,537-dx,537+dx);
            view.y=clamp(view.y,876-dy,876+dy);
        }
        const bounds=island?shores.filter(r=>r.name===city):mainland;
        const {x,y,s}=view;
        if(bounds.some(r=>landCheck.isPointInPath(r.path,x,y,'evenodd')))return view;
        // Project to the nearest coastline, allowing a small margin for coastal sites.
        let best=Infinity,bx=x,by=y;
        for(const area of bounds) for(const ring of area.parts){
            let [ax,ay]=ring[ring.length-1];
            for(const [u,v] of ring){
                const dx=u-ax,dy=v-ay;
                const t=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1),0,1);
                const px=ax+dx*t,py=ay+dy*t,dist=(px-x)**2+(py-y)**2;
                if(dist<best){best=dist;bx=px;by=py}
                ax=u;ay=v;
            }
        }
        const factor=Math.min(1,Math.min(w,h)*.13/(s*Math.sqrt(best)||1));
        view.x=bx+(x-bx)*factor;
        view.y=by+(y-by)*factor;
        return view;
    }
    function flyTo(to, ms = 320, spin = 0) {
        constrain(to);
        if (to.s > 1.04 && terrain) for (const [x, y] of tileRange(to))load(x, y);
        if (quiet.matches) {
            cam = to;
            flight = null;
            arrive = 0;
        } else flight = {
            from: {
                ...cam
            },
            to,
            start: performance.now(),
            ms,
            spin
        };
        redraw();
    }
    function fly(c, item = null) {
        const change = c !== city;
        city = c;
        selected = item;
        hot = '';
        pin = '';
        raise.clear();
        hits = [];
        const ms = change ? 540 : 390;
        arrive = performance.now() + ms * .74;
        fadeTime = ms * .26;
        flyTo(target(), ms, change ? (c ? 1 : -1) * .055 : 0);
    }
    function project(p) {
        const x = (p[0] - cam.x) * cam.s, y = (p[1] - cam.y) * cam.s;
        return [
            w / 2 + x * Math.cos(cam.angle) - y * Math.sin(cam.angle),
            h / 2 + y * Math.cos(cam.angle) + x * Math.sin(cam.angle)
        ];
    }
    function ground() {
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, w, h);
        g.save();
        g.translate(w / 2, h / 2);
        g.rotate(cam.angle);
        g.scale(cam.s, cam.s);
        g.translate(-cam.x, -cam.y);
        const s = cam.s;
        if (s < 1.6) {
            g.lineWidth = 1 / s;
            rings.forEach((p, i)=>{
                g.strokeStyle = 'rgba(69,138,137,' + (.27 - i * .036) * clamp(1.6 - s, 0, 1) + ')';
                g.stroke(p);
            });
        }
        g.lineJoin = 'round';
        const active = areas.find((a)=>a.name === city);
        const radius = Math.hypot(w, h) / s * .51;
        const visible = areas.filter((a)=>a.outline[0] < cam.x + radius && a.outline[2] > cam.x - radius && a.outline[1] < cam.y + radius && a.outline[3] > cam.y - radius);
        const land = new Path2D();
        for (const a of visible)land.addPath(flight ? a.lite : a.path);
        g.fillStyle = city ? '#d3dad6' : '#a1c39b';
        g.fill(land);
        g.save();
        g.clip(land);
        if (terrain && low.naturalWidth) {
            g.globalAlpha = city ? .16 : 1;
            g.drawImage(low, 0, 0);
            if (city && s > 1.04 && !flight) for (const [i, j] of tileRange(cam)){
                const im = cache.get(i + '-' + j);
                if (im?.naturalWidth) g.drawImage(im, i * 64, j * 64, 64, 64);
            }
            g.globalAlpha = 1;
        }
        if (active) {
            g.clip(flight ? active.lite : active.path, 'evenodd');
            g.fillStyle = '#a8cbae';
            g.fillRect(-550, -400, 1700, 2100);
            if (terrain && low.naturalWidth) g.drawImage(low, 0, 0);
        }
        if (terrain && s > 1.04) {
            for (const [i, j] of tileRange(cam)){
                const im = flight ? cache.get(i + '-' + j) : load(i, j);
                if (im?.naturalWidth) g.drawImage(im, i * 64 - .15 / s, j * 64 - .15 / s, 64 + .3 / s, 64 + .3 / s);
            }
        }
        if (s > 1.2 && water && roads && !flight) {
            g.lineCap = 'round';
            g.globalAlpha = clamp((s - 1.2) / 1.4, 0, .85);
            g.lineWidth = 1.5 / s;
            g.strokeStyle = '#72b6da';
            g.stroke(water);
            g.strokeStyle = '#827e597d';
            g.lineWidth = 2.8 / s;
            g.stroke(roads);
            g.strokeStyle = '#fff3cc';
            g.lineWidth = 1.7 / s;
            g.stroke(roads);
        }
        g.restore();
        g.strokeStyle = city ? '#fafcf9b0' : '#fffef3';
        g.lineWidth = (city ? 1.35 : 1.1) / s;
        g.stroke(land);
        if (active) {
            g.lineWidth = 3.6 / s;
            g.strokeStyle = '#ffffffea';
            g.stroke(flight ? active.lite : active.path);
            g.lineWidth = 1.45 / s;
            g.strokeStyle = '#327768';
            g.stroke(active.path);
        }
        g.restore();
        dirty = false;
    }
    function line(x, y, u, v, c, width = 1) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(u, v);
        ctx.strokeStyle = c;
        ctx.lineWidth = width;
        ctx.stroke();
    }
    function pill(x, y, width, height, color, radius = 8) {
        ctx.beginPath();
        ctx.roundRect(x - width / 2, y - height / 2, width, height, radius);
        ctx.fillStyle = color;
        ctx.fill();
    }
    function font(size, weight = 600) {
        ctx.font = weight + ' ' + size + 'px "Noto Sans TC","Microsoft JhengHei",sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
    }
    function text(t, x, y, color, border = '') {
        if (border) {
            ctx.strokeStyle = border;
            ctx.lineWidth = 3;
            ctx.lineJoin = 'round';
            ctx.strokeText(t, x, y);
        }
        ctx.fillStyle = color;
        ctx.fillText(t, x, y);
    }
    function free(x, y, width, height) {
        // Reserve space for the floating controls before placing pins and labels.
        if (city && w>440 && y-height/2<h && y+height/2>h-76 && Math.abs(x-w/2)<136+width/2) return false;
        if (city && y-height/2<70 && x-width/2<370 && w>440) return false;
        return !(x > w - 68 - width / 2 && y > h - 275 - height / 2) && !(x < 142 && y < 70) && x > width / 2 + 6 && x < w - width / 2 - 6 && y > height / 2 + 12 && y < h - height / 2 - 26 && !hits.some((a)=>Math.abs(a.x - x) < (a.w + width) / 2 + 3 && Math.abs(a.y - y) < (a.h + height) / 2 + 3);
    }
    function highlight(x,y,width,height){
        pill(x,y,width,height,'#fff6d7',8);
        ctx.strokeStyle='#e89926';
        ctx.lineWidth=1.7;
        ctx.stroke();
    }
    function overview() {
        const compact = w < 625 || h < 585, fs = compact ? 13 : Math.min(17, Math.max(14, h / 55));
        for (const [name, amt] of raise){
            const a = areas.find((r)=>r.name === name);
            ctx.save();
            ctx.translate(w / 2, h / 2);
            ctx.scale(cam.s, cam.s);
            ctx.translate(-cam.x, -cam.y);
            // Lift the original rendered terrain with its roads and contours intact.
            const lift = 6 * amt;
            ctx.translate(0, -lift / cam.s);
            ctx.globalAlpha *= amt;
            ctx.lineJoin = 'round';
            ctx.lineWidth = 5 / cam.s;
            ctx.strokeStyle = '#fffef2';
            ctx.stroke(a.path);
            ctx.lineWidth = 2.5 / cam.s;
            ctx.strokeStyle = '#ee9b2c';
            ctx.stroke(a.path);
            ctx.save();
            ctx.clip(a.path, 'evenodd');
            ctx.setTransform(1, 0, 0, 1, 0, -lift * dpr);
            ctx.drawImage(base, 0, 0);
            ctx.restore();
            ctx.restore();
        }
        for (const [name, pt] of Object.entries(labels)){
            const a = areas.find((r)=>r.name === name);
            let [x, y] = project(pt), [ax, ay] = project(a.a);
            const active = hot === name, side = x < ax ? -1 : 1, ww = fs * 3 + 16;
            ay -= 6 * (raise.get(name) || 0);
            if (cam.s > ratio() * 1.35) {
                x = ax - side * ww / 2;
                y = ay;
                if (!free(ax, ay, ww, fs + 8) && !active) continue;
            }
            if (x < 0 || x > w || y < 6 || y > h - 18) continue;
            const mx = clamp(x + side * ww / 2, ww / 2 + 5, w - ww / 2 - 5);
            if (cam.s <= ratio() * 1.35) {
                const start = mx - side * ww / 2;
                line(start, y, ax, ay, active ? '#cd7b16' : '#3d615fa3', active ? 1.8 : 1);
                pill(ax, ay, 6, 6, '#fff', 4);
                pill(ax, ay, 4, 4, '#244b3c', 3);
            }
            if (active) highlight(mx, y, ww, fs + 12);
            font(fs, active ? 750 : 600);
            text(name, mx, y + 1, active ? '#613700' : '#24483f', active ? '' : '#f2faf5bb');
            hits.push({
                city: name,
                x: mx,
                y,
                w: ww,
                h: fs + 10
            });
        }
    }
    function pins() {
        const placed = [];
        const rad = w < 550 ? 13 : 16;
        const list = shown.filter((a)=>a.county === city && a.pos.length).sort((a, b)=>Number(b === selected) - Number(a === selected));
        for (const item of list){
            const [u, v] = project(item.pos);
            if (u < -30 || v < -30 || u > w + 30 || v > h + 30) continue;
            let x = u, y = v;
            for(let i = 1; i < 400 && !free(x, y, rad * 2, rad * 2); i++){
                x = u + Math.cos(i * 2.4) * Math.sqrt(i) * 9;
                y = v + Math.sin(i * 2.4) * Math.sqrt(i) * 9;
            }
            hits.push({
                x,
                y,
                w: rad * 2,
                h: rad * 2,
                item
            });
            placed.push({
                item,
                x,
                y,
                u,
                v
            });
        }
        for (const { x, y, u, v } of placed){
            if (Math.hypot(x - u, y - v) > rad) {
                line(u, v, x, y, '#fff', 3);
                line(u, v, x, y, '#376859', 1);
                pill(u, v, 5, 5, 'white', 3);
            }
        }
        for (const { item, x, y } of placed){
            const active = pin ? pin === item.name : selected === item;
            const color = item.kind === '園區住宿' ? '#326379' : item.kind === '避難設施' ? '#865f32' : '#124f3c';
            ctx.shadowColor = '#142e2855';
            ctx.shadowBlur = 7;
            ctx.shadowOffsetY = 2;
            const r = rad + (active ? 3 : 0);
            if (pin === item.name || selected === item) {
                ctx.shadowColor = 'transparent';
                pill(x,y,r*2+7,r*2+7,'#ffb836',r+4);
            }
            pill(x, y, r * 2, r * 2, 'white', r);
            ctx.shadowColor = 'transparent';
            pill(x, y, r * 2 - 4, r * 2 - 4, color, r);
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(x - 6, y - 1);
            ctx.lineTo(x, y - 6);
            ctx.lineTo(x + 6, y - 1);
            ctx.lineTo(x + 6, y + 6);
            ctx.lineTo(x + 1.8, y + 6);
            ctx.lineTo(x + 1.8, y + 1);
            ctx.lineTo(x - 1.8, y + 1);
            ctx.lineTo(x - 1.8, y + 6);
            ctx.lineTo(x - 6, y + 6);
            ctx.closePath();
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 1.6;
            ctx.stroke();
        }
        placed.sort((a, b)=>Number(b.item.name === pin || b.item === selected) - Number(a.item.name === pin || a.item === selected));
        for (const { item, x, y } of placed){
            const active = pin ? pin === item.name : item === selected;
            font(w < 560 ? 12 : 14, 700);
            const width = ctx.measureText(item.name).width + 16;
            const gap = width / 2 + rad + 5;
            const candidates = [
                [
                    x,
                    y - rad - 18
                ],
                [
                    x + gap,
                    y
                ],
                [
                    x - gap,
                    y
                ],
                [
                    x,
                    y + rad + 18
                ],
                [
                    x + gap,
                    y - 27
                ],
                [
                    x - gap,
                    y - 27
                ],
                [
                    x - gap,
                    y + 27
                ],
                [
                    x + gap,
                    y + 27
                ]
            ];
            let label = candidates.find(([u, v])=>free(u, v, width, 25));
            if (!label && active) {
                for(let distance = 50; distance <= 225 && !label; distance += 15){
                    for (const [dx, dy] of [
                        [
                            0,
                            -1
                        ],
                        [
                            0,
                            1
                        ],
                        [
                            -1,
                            0
                        ],
                        [
                            1,
                            0
                        ],
                        [
                            1,
                            -1
                        ],
                        [
                            -1,
                            1
                        ],
                        [
                            1,
                            1
                        ],
                        [
                            -1,
                            -1
                        ]
                    ]){
                        const u = x + dx * distance, v = y + dy * distance;
                        if (free(u, v, width, 25)) {
                            label = [
                                u,
                                v
                            ];
                            line(x, y, u, v, '#903d20', 1.5);
                            break;
                        }
                    }
                }
            }
            if (!label) continue;
            const [u, v] = label;
            if(active) highlight(u,v,width,25);
            else pill(u,v,width,25,'#fffffff2',7);
            text(item.name, u, v + 1, active ? '#613700' : '#193e35');
            hits.unshift({
                x: u,
                y: v,
                w: width,
                h: 25,
                item
            });
        }
    }
    function detail() {
        if (cam.s < 1.14) return;
        const avoid = city ? areas.find((a)=>a.name === city) : null;
        for (const [px, py, name, alt] of landmarks){
            if (alt === -1 && cam.s < 6 || alt > 0 && alt < 2400 && cam.s < 3) continue;
            const [x, y] = project([
                px,
                py
            ]);
            if (x < 12 || y < 35 || x > w - 28 || y > h - 44) continue;
            const fs = alt > 0 ? 12 : alt === -3 ? 17 : 14;
            const width = fs * name.length + 16;
            if (!free(x, y, width, 32) || avoid && !ctx.isPointInPath(avoid.path, px * dpr, py * dpr, 'evenodd')) continue;
            font(fs, alt > 0 ? 500 : 650);
            text((alt > 0 ? '▲ ' : '') + name, x, y, '#27493f', '#f4f9e4d9');
            hits.push({
                x,
                y,
                w: width + 12,
                h: 32
            });
        }
    }
    function draw(now) {
        anim = 0;
        const dt = Math.max(1, Math.min(now - last, 36));
        last = now;
        if (flight) {
            const { from, to, start, ms, spin } = flight, t = clamp((now - start) / ms, 0, 1), k = ease(t);
            const s = Math.exp(mix(Math.log(from.s), Math.log(to.s), k));
            const f = Math.abs(to.s - from.s) > .001 ? (1 / from.s - 1 / s) / (1 / from.s - 1 / to.s) : k;
            const z = f;
            cam = {
                x: mix(from.x, to.x, z),
                y: mix(from.y, to.y, z),
                s,
                angle: from.angle * (1 - k) + Math.sin(k * Math.PI) * spin
            };
            if (t === 1) {
                cam = to;
                flight = null;
            } else paint();
            dirty = true;
        }
        if (flight && !flight.spin) constrain(cam);
        if (dirty) ground();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, el.width, el.height);
        ctx.drawImage(base, 0, 0);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        for (const a of areas){
            const old = raise.get(a.name) || 0, next = hot === a.name && !city ? 1 : 0;
            if (old === next) continue;
            const amt = quiet.matches ? next : mix(old, next, 1 - Math.exp(-dt / 65));
            if (Math.abs(next - amt) < .016) {
                if (next) raise.set(a.name, 1);
                else raise.delete(a.name);
            } else {
                raise.set(a.name, amt);
                paint();
            }
        }
        hits = [];
        const alpha = arrive ? clamp((now - arrive) / fadeTime, 0, 1) : 1;
        if (alpha < 1) paint();
        ctx.globalAlpha = alpha;
        if (alpha > 0) {
            if (!city) overview();
            else pins();
            if (!flight) detail();
        }
        ctx.globalAlpha = 1;
        const km = [
            .5,
            1,
            2,
            5,
            10,
            20,
            30,
            50,
            100
        ].filter((v)=>v * 3.58 * cam.s < 95).pop() || .5;
        const dist = km * cam.s * 3.58;
        font(11);
        text(km < 1 ? '500 m' : km + ' km', 23 + dist / 2, h - 32, '#31554c', '#f6faf7');
        for (const color of [
            '#fff',
            '#36574d'
        ]){
            const width = color === '#fff' ? 4 : 1.6;
            line(23, h - 22, 23 + dist, h - 22, color, width);
            for (const x of [
                23,
                23 + dist
            ])line(x, h - 27, x, h - 22, color, width);
        }
    }
    function hit(x, y) {
        const label = hits.find((a)=>(a.item || a.city) && Math.abs(a.x - x) <= a.w / 2 && Math.abs(a.y - y) <= a.h / 2);
        if (label) return label;
        // Include the edge of a raised county in its own hit area.
        if (!city && hot) {
            const a=areas.find(r=>r.name===hot);
            const px=cam.x+(x-w/2)/cam.s,py=cam.y+(y-h/2+6*(raise.get(hot)||0))/cam.s;
            if(a && landCheck.isPointInPath(a.path,px,py,'evenodd'))return {city:hot};
        }
        const px = (x - w / 2) / cam.s + cam.x, py = (y - h / 2) / cam.s + cam.y;
        const region = areas.find((a)=>ctx.isPointInPath(a.path, px * dpr, py * dpr, 'evenodd'));
        return {
            city: region?.name,
            item: undefined
        };
    }
    function zoom(f, x = w / 2, y = h / 2) {
        const a = flight && !flight.spin ? flight.to : cam;
        if (f < 1 && a.s*f <= ratio() && city) {select('');return;}
        const s = clamp(a.s * f, ratio(), 14);
        flyTo({
            x: a.x + (x - w / 2) * (1 / a.s - 1 / s),
            y: a.y + (y - h / 2) * (1 / a.s - 1 / s),
            s,
            angle: 0
        }, 215);
    }
    const coord = (e)=>{
        const b = el.getBoundingClientRect();
        return [
            e.clientX - b.left,
            e.clientY - b.top
        ];
    };
    const fingers = new Map();
    let moved = false, start = [
        0,
        0
    ], prev = [
        0,
        0
    ], vx = 0, vy = 0, tm = 0;
    function clear() {
        if (hot) setHover('');
        if (pin) setPin('');
        el.style.cursor = 'grab';
    }
    el.onpointerdown = (e)=>{
        if (e.button !== 0) return;
        const p = coord(e);
        el.setPointerCapture(e.pointerId);
        fingers.set(e.pointerId, p);
        start = prev = p;
        tm = performance.now();
        vx = vy = 0;
        moved = fingers.size > 1;
    };
    el.onpointermove = (e)=>{
        const p = coord(e), [x, y] = p;
        if (!fingers.has(e.pointerId)) {
            if (flight || e.pointerType === 'touch') return;
            const a = hit(x, y);
            setHover(!city ? a.city || '' : '');
            setPin(a.item?.name || '');
            el.style.cursor = a.city || a.item ? 'pointer' : 'grab';
            return;
        }
        if (!moved && Math.hypot(start[0] - x, start[1] - y) < 4) return;
        moved = true;
        flight = null;
        cam.angle = 0;
        clear();
        el.style.cursor = 'grabbing';
        const others = [
            ...fingers.entries()
        ].filter(([k])=>k !== e.pointerId);
        if (others.length) {
            const [u, v] = others[0][1], old = fingers.get(e.pointerId);
            const s = clamp(cam.s * Math.hypot(x - u, y - v) / Math.max(Math.hypot(old[0] - u, old[1] - v), 1), ratio(), 16);
            cam.x += (u + old[0] - w) / 2 / cam.s - (u + x - w) / 2 / s;
            cam.y += (v + old[1] - h) / 2 / cam.s - (v + y - h) / 2 / s;
            cam.s = s;
            vx = vy = 0;
        } else {
            const now = performance.now(), ms = Math.max(8, now - tm);
            vx = mix(vx, (prev[0] - x) / ms, .5);
            vy = mix(vy, (prev[1] - y) / ms, .5);
            cam.x += (prev[0] - x) / cam.s;
            cam.y += (prev[1] - y) / cam.s;
            tm = now;
        }
        constrain(cam);
        fingers.set(e.pointerId, p);
        prev = p;
        redraw();
    };
    el.onpointerleave = clear;
    el.onpointercancel = ()=>{
        fingers.clear();
        clear();
    };
    el.onpointerup = (e)=>{
        fingers.delete(e.pointerId);
        if (fingers.size) {
            prev = [
                ...fingers.values()
            ][0];
            return;
        }
        clear();
        if (moved) {
            if (performance.now() - tm < 60 && Math.hypot(vx, vy) > .14) flyTo({
                ...cam,
                x: cam.x + clamp(vx * 95, -150, 150) / cam.s,
                y: cam.y + clamp(vy * 95, -150, 150) / cam.s
            }, 290);
            return;
        }
        if (flight?.spin) return;
        const [x, y] = coord(e), a = hit(x, y);
        if (a.item) select(a.item.county, a.item);
        else if (a.city && a.city !== city) select(a.city);
        else if (selected) select(city);
    };
    let lastWheel=-Infinity, direction=0, stepped=false, countyUntil=0;
    function wheel(e, row=null) {
        if (!e.deltaY || e.ctrlKey || Math.abs(e.deltaX)>Math.abs(e.deltaY)) return;
        e.preventDefault();
        const now=performance.now(), dir=Math.sign(e.deltaY);
        // Trackpad inertia from one gesture must not skip past a county.
        if(now-lastWheel>155 || dir!==direction) stepped=false;
        lastWheel=now;direction=dir;
        if(stepped || fingers.size || (dir>0 && now<countyUntil)) return;
        if(dir>0){
            stepped=true;
            if(selected && city){
                countyUntil=now+360;
                clear();select(city);
            }else if(city || cam.s>ratio()+.001){
                countyUntil=now+550;
                clear();select('');
            }else if(!flight && !row){
                location.assign('/#entry');
            }
            return;
        }
        if(flight?.spin)return;
        const [x,y]=coord(e);
        const a=row||hit(x,y);
        if(a.item && a.item!==selected){
            stepped=true;
            clear();select(a.item.county,a.item);
        }else if(a.city && (!city || row) && a.city!==city){
            stepped=true;
            clear();select(a.city);
        }else if(!row && !selected && (city || a.city)){
            clear();
            zoom(Math.exp(clamp(-e.deltaY*(e.deltaMode?16:1),0,190)*.0026),x,y);
        }
    }
    el.addEventListener('wheel',wheel,{passive:false});
    const ro = new ResizeObserver(()=>{
        w = el.clientWidth;
        h = el.clientHeight;
        if (!w || !h) return;
        dpr = clamp(devicePixelRatio, 1, 2);
        el.width = base.width = Math.round(w * dpr);
        el.height = base.height = Math.round(h * dpr);
        cam = constrain(target());
        flight = null;
        arrive = 0;
        redraw();
    });
    ro.observe(el);
    return {
        fly,
        wheel,
        zoom,
        reset: ()=>flyTo(target(), 500),
        update (t, all, name, hut) {
            if (terrain !== t) dirty = true;
            terrain = t;
            shown = all;
            hot = name;
            pin = hut;
            paint();
        },
        dispose () {
            disposed = true;
            ro.disconnect();
            el.removeEventListener('wheel',wheel);
            cancelAnimationFrame(anim);
            el.onpointercancel = el.onpointerdown = el.onpointermove = el.onpointerup = el.onpointerleave = el.onwheel = null;
        }
    };
}
