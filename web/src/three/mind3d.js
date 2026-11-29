import * as T from "three";
import { gsap } from "gsap";
import { PALETTE, TONES } from "../game/look";
import { BODY, D, eyes, onTone, outfits, TONE_CONTRAST } from "../game/glossyParts";

const P = { PALETTE, TONES, BODY, D, eyes, onTone, outfits, TONE_CONTRAST };
  var S = 1 / 74;
  var TOP = (186 - 38) * S;
  var LOW = (function () {
    try {
      var c = document.createElement('canvas');
      var gl = c.getContext('webgl');
      if (!gl) return true;
      var info = gl.getExtension('WEBGL_debug_renderer_info');
      var name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
      var lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
    } catch (err) {
      return false;
    }
  })();
  var SEG = LOW ? 32 : 56;
  var CURVES = [
    [[100, 38], [148, 38], [174, 76], [174, 120]],
    [[174, 120], [174, 162], [144, 186], [100, 186]]
  ];

  function bez(p, t) {
    var u = 1 - t;
    return [
      u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0],
      u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1]
    ];
  }

  var PROFILE = (function () {
    var pts = [];
    [1, 0].forEach(function (c, ci) {
      for (var i = ci === 0 ? 0 : 1; i <= 24; i++) {
        var p = bez(CURVES[c], 1 - i / 24);
        pts.push(new T.Vector2(Math.max(0.0001, (p[0] - 100) * S), (186 - p[1]) * S));
      }
    });
    return pts;
  })();

  function radiusAt(y) {
    for (var i = 1; i < PROFILE.length; i++) {
      var a = PROFILE[i - 1], b = PROFILE[i];
      if (y >= a.y && y <= b.y) return a.x + (b.x - a.x) * ((y - a.y) / Math.max(1e-6, b.y - a.y));
    }
    return 0;
  }

  function lin(hex) {
    return new T.Color(hex).convertSRGBToLinear();
  }

  function vinyl(hex, extra) {
    var o = Object.assign({ color: lin(hex), roughness: 0.34, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.16 }, extra || {});
    if (LOW) o.clearcoat = 0;
    return new T.MeshPhysicalMaterial(o);
  }

  function gold() {
    return new T.MeshPhysicalMaterial({ color: lin('#ffc83d'), roughness: 0.24, metalness: 0.75, clearcoat: LOW ? 0 : 0.6 });
  }

  function mesh(geo, mat, x, y, z) {
    var m = new T.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    return m;
  }

  function capGeometry(from, grow) {
    var pts = [];
    for (var i = 0; i <= 18; i++) {
      var y = from + (TOP - from) * (i / 18);
      pts.push(new T.Vector2(Math.max(0.0001, radiusAt(Math.min(y, TOP - 0.0005)) * grow), y + (grow - 1) * 0.5));
    }
    pts.push(new T.Vector2(0.0001, TOP + (grow - 1) * 0.9));
    return new T.LatheGeometry(pts, Math.min(40, SEG));
  }

  function stripeTexture(a, b) {
    var c = document.createElement('canvas');
    c.width = 64; c.height = 256;
    var g = c.getContext('2d');
    g.fillStyle = a; g.fillRect(0, 0, 64, 256);
    g.fillStyle = b;
    for (var i = 20; i < 256; i += 64) g.fillRect(0, i, 64, 26);
    var t = new T.CanvasTexture(c);
    t.encoding = T.sRGBEncoding;
    return t;
  }

  function buildHat(n, toneIndex) {
    var g = new T.Group();
    var main = (P.TONE_CONTRAST && P.TONE_CONTRAST[toneIndex]) || '#3D5BA9';
    var i, a, r;
    if (n === 1) {
      g.add(mesh(capGeometry(1.52, 1.05), vinyl(main, { roughness: 0.8, clearcoat: 0.1 })));
      var cuff = mesh(new T.TorusGeometry(radiusAt(1.55) * 1.06, 0.085, 10, 40), vinyl('#ffffff', { roughness: 0.75, clearcoat: 0.1 }), 0, 1.57, 0);
      cuff.rotation.x = Math.PI / 2;
      g.add(cuff);
      g.add(mesh(new T.SphereGeometry(0.17, 14, 10), vinyl('#ffffff', { roughness: 0.9, clearcoat: 0 }), 0, TOP + 0.16, 0));
    } else if (n === 2) {
      var cone = mesh(new T.ConeGeometry(0.38, 0.78, 32, 1, true), new T.MeshPhysicalMaterial({ map: stripeTexture(main, '#ffffff'), roughness: 0.4, clearcoat: LOW ? 0 : 0.8, side: T.DoubleSide }), 0.06, TOP + 0.28, 0);
      cone.rotation.z = -0.14;
      g.add(cone);
      g.add(mesh(new T.SphereGeometry(0.11, 12, 8), vinyl('#ffd84d'), 0.115, TOP + 0.7, 0));
    } else if (n === 3) {
      var crown = new T.Group();
      crown.add(mesh(new T.CylinderGeometry(0.44, 0.4, 0.22, 32, 1, true), Object.assign(gold(), { side: T.DoubleSide }), 0, 0, 0));
      for (i = 0; i < 6; i++) {
        a = (i / 6) * Math.PI * 2;
        crown.add(mesh(new T.ConeGeometry(0.11, 0.24, 10), gold(), Math.sin(a) * 0.43, 0.21, Math.cos(a) * 0.43));
        crown.add(mesh(new T.SphereGeometry(0.05, 8, 6), vinyl(i % 2 ? '#ff5d8f' : '#53c7ff'), Math.sin(a) * 0.44, 0.0, Math.cos(a) * 0.44));
      }
      crown.position.y = TOP - 0.03;
      crown.rotation.z = -0.1;
      g.add(crown);
    } else if (n === 4) {
      var dark = vinyl('#2a1b2c', { roughness: 0.28 });
      var hat = new T.Group();
      hat.add(mesh(new T.CylinderGeometry(0.62, 0.62, 0.06, 32), dark, 0, 0, 0));
      hat.add(mesh(new T.CylinderGeometry(0.39, 0.37, 0.56, 32), dark, 0, 0.3, 0));
      hat.add(mesh(new T.CylinderGeometry(0.385, 0.38, 0.12, 32), vinyl(main), 0, 0.1, 0));
      hat.position.y = TOP - 0.1;
      hat.rotation.z = -0.12;
      g.add(hat);
    } else if (n === 5) {
      var petal = ['#ff85b5', '#ffd84d', '#ffffff', '#b79cff', '#ff7a70'];
      r = radiusAt(1.74) + 0.03;
      for (i = 0; i < 9; i++) {
        a = (i / 9) * Math.PI * 2 + 0.2;
        var f = new T.Group();
        for (var k = 0; k < 5; k++) {
          var b = (k / 5) * Math.PI * 2;
          f.add(mesh(new T.SphereGeometry(0.065, 8, 6), vinyl(petal[i % 5]), Math.cos(b) * 0.075, Math.sin(b) * 0.075, 0));
        }
        f.add(mesh(new T.SphereGeometry(0.05, 8, 6), vinyl('#ffb020'), 0, 0, 0.04));
        f.position.set(Math.sin(a) * r, 1.74, Math.cos(a) * r);
        f.lookAt(Math.sin(a) * 3, 1.9, Math.cos(a) * 3);
        g.add(f);
      }
    } else if (n === 6) {
      g.add(mesh(capGeometry(1.6, 1.045), vinyl(main)));
      var visor = mesh(new T.CylinderGeometry(0.5, 0.5, 0.05, 24, 1, false, -Math.PI / 2, Math.PI), vinyl(main), 0.12, 1.66, radiusAt(1.66) * 0.78);
      visor.scale.set(1.05, 1, 0.9);
      visor.rotation.set(0.16, 0.28, -0.04);
      g.add(visor);
      g.add(mesh(new T.SphereGeometry(0.07, 10, 8), vinyl('#ffffff'), 0, TOP + 0.05, 0));
    } else if (n === 7) {
      var bow = new T.Group();
      [-1, 1].forEach(function (s) {
        var c = mesh(new T.ConeGeometry(0.2, 0.34, 16), vinyl(main), s * 0.2, 0, 0);
        c.rotation.z = s * Math.PI / 2;
        c.scale.z = 0.6;
        bow.add(c);
      });
      bow.add(mesh(new T.SphereGeometry(0.1, 12, 8), vinyl(main), 0, 0, 0.02));
      bow.position.set(0.46, 1.86, 0.42);
      bow.rotation.z = -0.4;
      g.add(bow);
    } else if (n === 8) {
      var purple = vinyl('#4b2d7a', { roughness: 0.55, clearcoat: 0.3 });
      var witch = new T.Group();
      witch.add(mesh(new T.CylinderGeometry(0.82, 0.86, 0.05, 36), purple, 0, 0, 0));
      var tip = mesh(new T.ConeGeometry(0.44, 0.98, 32), purple, 0, 0.5, 0);
      witch.add(tip);
      witch.add(mesh(new T.CylinderGeometry(0.4, 0.44, 0.13, 32), vinyl('#ffb020'), 0, 0.1, 0));
      witch.position.y = TOP - 0.16;
      witch.rotation.z = -0.16;
      g.add(witch);
    } else if (n === 9) {
      var tone = P.PALETTE[P.TONES[toneIndex]] || P.PALETTE.pink;
      [-1, 1].forEach(function (s) {
        var ear = new T.Group();
        ear.add(mesh(new T.ConeGeometry(0.24, 0.42, 18), vinyl(tone[1])));
        var inner = mesh(new T.ConeGeometry(0.13, 0.26, 14), vinyl('#ff9ec2'), 0, -0.02, 0.1);
        ear.add(inner);
        ear.position.set(s * 0.5, 1.88, 0.05);
        ear.rotation.z = -s * 0.5;
        g.add(ear);
      });
    } else if (n === 10) {
      var halo = mesh(new T.TorusGeometry(0.46, 0.055, 10, 40), new T.MeshStandardMaterial({ color: lin('#ffd84d'), emissive: lin('#ffb800'), emissiveIntensity: 0.65, roughness: 0.3 }), 0, TOP + 0.34, 0);
      halo.rotation.x = Math.PI / 2 - 0.22;
      halo.userData.float = true;
      g.add(halo);
    }
    return g;
  }

  function drawShapes(g, list) {
    list.forEach(function (z) {
      var p = new Path2D(z.d);
      if (z.f && z.f !== 'none') { g.fillStyle = z.f; g.fill(p); }
      if (z.s && z.s !== 'none') { g.strokeStyle = z.s; g.lineWidth = z.w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(p); }
    });
  }

  function ellipse(g, x, y, rx, ry, fill, rot) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
  }

  function line(g, d, color, width) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.stroke(new Path2D(d));
  }

  function faceCanvas(look, mood, blink) {
    var c = document.createElement('canvas');
    c.width = 800; c.height = 840;
    var g = c.getContext('2d');
    g.scale(4, 4);
    var D = P.D;
    var toneIndex = P.TONES.indexOf(look.tone);
    g.save();
    g.clip(new Path2D(P.BODY));
    var fits = P.outfits(look.outfit | 0);
    drawShapes(g, mood === 'ghost' ? fits : P.onTone(fits, toneIndex));
    g.restore();
    ellipse(g, 68, 70, 22, 11, 'rgba(255,255,255,0.28)', -0.5);
    var awake = mood === 'happy' || mood === 'flat' || mood === 'sad';
    if (awake && blink) {
      line(g, 'M64 112 Q 76 118 88 112', D, 4);
      line(g, 'M112 112 Q 124 118 136 112', D, 4);
    } else if (awake) {
      if ((look.eyes | 0) > 0) drawShapes(g, P.eyes(look.eyes | 0));
      else {
        ellipse(g, 76, 112, 13, 14, D); ellipse(g, 124, 112, 13, 14, D);
        ellipse(g, 80, 106, 5, 5, '#fff'); ellipse(g, 128, 106, 5, 5, '#fff');
        ellipse(g, 72, 117, 2, 2, 'rgba(255,255,255,0.75)'); ellipse(g, 120, 117, 2, 2, 'rgba(255,255,255,0.75)');
      }
    } else if (mood === 'asleep') {
      line(g, 'M64 112 Q 76 121 88 112', D, 4);
      line(g, 'M112 112 Q 124 121 136 112', D, 4);
    } else {
      g.setLineDash([4, 4]);
      g.strokeStyle = '#8E7FA8'; g.lineWidth = 3;
      [76, 124].forEach(function (x) { g.beginPath(); g.ellipse(x, 112, 11, 12, 0, 0, Math.PI * 2); g.stroke(); });
      g.setLineDash([]);
    }
    if (mood === 'happy' || mood === 'asleep') {
      ellipse(g, 56, 134, 12, 7, 'rgba(255,92,147,0.45)');
      ellipse(g, 144, 134, 12, 7, 'rgba(255,92,147,0.45)');
    }
    if (mood === 'happy') line(g, 'M88 136 Q 100 149 112 136', D, 4);
    else if (mood === 'sad') line(g, 'M88 144 Q 100 134 112 144', D, 4);
    else line(g, 'M90 140 L 110 140', D, 4);
    var t = new T.CanvasTexture(c);
    t.encoding = T.sRGBEncoding;
    t.anisotropy = 4;
    return t;
  }

  function frontShell(source) {
    var pos = source.attributes.position, nor = source.attributes.normal, idx = source.index;
    var verts = [], uvs = [], norms = [];
    var v = new T.Vector3(), n = new T.Vector3();
    for (var i = 0; i < idx.count; i += 3) {
      var tri = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)];
      if (!tri.every(function (k) { return pos.getZ(k) > 0.02; })) continue;
      for (var j = 0; j < 3; j++) {
        v.fromBufferAttribute(pos, tri[j]);
        n.fromBufferAttribute(nor, tri[j]);
        verts.push(v.x + n.x * 0.006, v.y + n.y * 0.006, v.z + n.z * 0.006);
        norms.push(n.x, n.y, n.z);
        uvs.push((100 + v.x / S) / 200, 1 - (186 - v.y / S) / 210);
      }
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(norms, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    return geo;
  }

  function paintBody(geo, tone, mood) {
    var pal = P.PALETTE[mood === 'ghost' ? 'ghost' : tone] || P.PALETTE.pink;
    var light = lin(pal[0]), base = lin(pal[1]), dark = lin(pal[2]);
    var grey = lin('#b9b2bd');
    var nor = geo.attributes.normal;
    var colors = geo.attributes.color || new T.Float32BufferAttribute(new Float32Array(nor.count * 3), 3);
    var dir = new T.Vector3(-0.45, 0.7, 0.55).normalize();
    var n = new T.Vector3(), c = new T.Color();
    for (var i = 0; i < nor.count; i++) {
      n.fromBufferAttribute(nor, i);
      var d = n.dot(dir);
      if (d > 0.45) c.copy(base).lerp(light, Math.min(1, (d - 0.45) / 0.55) * 0.8);
      else c.copy(dark).lerp(base, Math.max(0, Math.min(1, (d + 0.35) / 0.8)));
      if (mood === 'sad') c.lerp(grey, 0.32);
      if (mood === 'asleep') c.multiplyScalar(0.86);
      colors.setXYZ(i, c.r, c.g, c.b);
    }
    colors.needsUpdate = true;
    geo.setAttribute('color', colors);
  }

  function shadowTexture() {
    var c = document.createElement('canvas');
    c.width = c.height = 128;
    var g = c.getContext('2d');
    var r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    r.addColorStop(0, 'rgba(20,8,30,0.55)');
    r.addColorStop(1, 'rgba(20,8,30,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }

  function contactShadow(radius) {
    var m = new T.Mesh(new T.PlaneGeometry(radius * 2, radius * 2), new T.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.012;
    return m;
  }

  function zSprite() {
    var c = document.createElement('canvas');
    c.width = c.height = 64;
    var g = c.getContext('2d');
    g.font = '700 46px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.fillText('z', 32, 32);
    var t = new T.CanvasTexture(c);
    var s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
    s.scale.setScalar(0.3);
    return s;
  }

  function createMind(options) {
    var look = Object.assign({ tone: 'pink', eyes: 0, hat: 0, outfit: 0 }, options || {});
    var mood = look.mood || 'happy';
    var root = new T.Group();
    var rig = new T.Group();
    var bodyGroup = new T.Group();
    root.add(rig);
    rig.add(bodyGroup);
    var shadow = contactShadow(1.35);
    if (look.shadow !== false) root.add(shadow);

    var bodyGeo = new T.LatheGeometry(PROFILE, SEG);
    var bodyMat = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, metalness: 0, clearcoat: LOW ? 0 : 1, clearcoatRoughness: 0.14 });
    var body = new T.Mesh(bodyGeo, bodyMat);
    var faceMat = new T.MeshPhysicalMaterial({ transparent: true, depthWrite: false, roughness: 0.28, clearcoat: LOW ? 0 : 1, clearcoatRoughness: 0.12, polygonOffset: true, polygonOffsetFactor: -2 });
    var face = new T.Mesh(frontShell(bodyGeo), faceMat);
    face.renderOrder = 2;
    bodyGroup.add(body, face);
    bodyGroup.scale.z = 0.9;

    var limbMat = vinyl('#ffffff');
    var ball = new T.SphereGeometry(1, 20, 14);
    var arms = [[30, 132, -0.5], [172, 130, 0.5]].map(function (a) {
      var m = mesh(ball, limbMat, (a[0] - 100) * S, (186 - a[1]) * S, 0.14);
      m.scale.set(15 * S, 11 * S, 11 * S);
      m.rotation.z = -a[2];
      rig.add(m);
      return m;
    });
    [72, 128].forEach(function (x) {
      var m = mesh(ball, limbMat, (x - 100) * S, 0.09, 0.42);
      m.scale.set(20 * S, 11 * S, 20 * S);
      rig.add(m);
    });

    var antenna = new T.Group();
    var curve = new T.CatmullRomCurve3([new T.Vector3(0, TOP - 0.04, 0), new T.Vector3(0.02, TOP + 0.22, 0), new T.Vector3(0.18, TOP + 0.34, 0)]);
    antenna.add(new T.Mesh(new T.TubeGeometry(curve, 12, 0.024, 6), vinyl('#3a2436')));
    var tipMat = vinyl('#ffffff', { emissiveIntensity: 0.25 });
    antenna.add(mesh(new T.SphereGeometry(0.1, 14, 10), tipMat, 0.19, TOP + 0.35, 0));
    rig.add(antenna);

    var hat = new T.Group();
    rig.add(hat);
    var zzz = [0, 1, 2].map(function () { var s = zSprite(); root.add(s); return s; });

    var textures = [];
    var spring = { v: 0, x: 0 };
    var blinkAt = 1 + Math.random() * 3;
    var blinking = false;
    var phase = Math.random() * 10;

    function disposeObject(o) {
      o.traverse(function (n) {
        if (n.geometry && n.geometry !== ball) n.geometry.dispose();
        if (n.material) { if (n.material.map) n.material.map.dispose(); n.material.dispose(); }
      });
    }

    function applyLook() {
      var pal = P.PALETTE[mood === 'ghost' ? 'ghost' : look.tone] || P.PALETTE.pink;
      paintBody(bodyGeo, look.tone, mood);
      limbMat.color.copy(lin(pal[1])).lerp(lin(pal[2]), 0.35);
      tipMat.color.copy(lin(pal[0]));
      tipMat.emissive.copy(lin(pal[1]));
      textures.forEach(function (t) { t.dispose(); });
      textures = [faceCanvas(look, mood, false), faceCanvas(look, mood, true)];
      faceMat.map = textures[0];
      faceMat.needsUpdate = true;
      disposeObject(hat);
      hat.clear();
      if (look.hat) hat.add(buildHat(look.hat | 0, P.TONES.indexOf(look.tone)));
      antenna.visible = !look.hat;
      var ghost = mood === 'ghost';
      root.traverse(function (n) {
        if (!n.material || n.isSprite || n === shadow || n === face) return;
        n.material.transparent = ghost;
        n.material.opacity = ghost ? 0.5 : 1;
        n.material.needsUpdate = true;
      });
      zzz.forEach(function (s) { s.visible = mood === 'asleep'; });
      antenna.rotation.z = mood === 'sad' || mood === 'asleep' ? -0.45 : 0;
    }

    applyLook();

    var api = {
      group: root,
      get look() { return look; },
      get mood() { return mood; },
      setMood: function (m) { if (m !== mood) { mood = m; applyLook(); } },
      setLook: function (l) { Object.assign(look, l); applyLook(); },
      poke: function (strength) { spring.v += strength === undefined ? 5 : strength; },
      mouth: function (out) {
        out = out || new T.Vector3();
        out.set(0, (186 - 141) * S, 0.95);
        return rig.localToWorld(out);
      },
      update: function (t, dt) {
        dt = Math.min(dt, 0.05);
        spring.v += (-spring.x * 190 - spring.v * 11) * dt;
        spring.x += spring.v * dt;
        var slow = mood === 'asleep' ? 0.5 : 1;
        var breathe = Math.sin((t + phase) * 2.2 * slow) * 0.014;
        var sad = mood === 'sad' ? 0.04 : 0;
        rig.scale.set(1 + spring.x * 0.5 - breathe + sad, 1 - spring.x + breathe - sad, 1 + spring.x * 0.5 - breathe + sad);
        rig.position.y = mood === 'ghost' ? 0.3 + Math.sin(t * 1.6 + phase) * 0.1 : Math.max(0, -spring.x) * 0.9;
        arms[1].rotation.z = -0.5 + (mood === 'happy' ? Math.max(0, Math.sin(t * 1.3 + phase)) * Math.sin(t * 9) * 0.25 : 0);
        antenna.rotation.x = Math.sin(t * 2.6 + phase) * 0.07 + spring.x * 0.6;
        hat.children.forEach(function (c) {
          c.children.forEach(function (n) { if (n.userData.float) n.position.y = TOP + 0.34 + Math.sin(t * 2 + phase) * 0.05; });
        });
        if (mood === 'happy' || mood === 'flat' || mood === 'sad') {
          if (!blinking && t > blinkAt && dt < 0.05) { blinking = true; faceMat.map = textures[1]; blinkAt = t + 0.13; }
          else if (blinking && t > blinkAt) { blinking = false; faceMat.map = textures[0]; blinkAt = t + 2 + Math.random() * 3.5; }
        }
        if (mood === 'asleep') {
          zzz.forEach(function (s, i) {
            var k = (t * 0.35 + i / 3) % 1;
            s.position.set(0.6 + k * 0.5, TOP - 0.1 + k * 0.9, 0.4);
            s.material.opacity = Math.sin(k * Math.PI);
            s.scale.setScalar(0.18 + k * 0.22);
          });
        }
      },
      dispose: function () {
        textures.forEach(function (t) { t.dispose(); });
        disposeObject(root);
        ball.dispose();
      }
    };
    root.userData.mind = api;
    return api;
  }

  function makeFood(kind) {
    var g = new T.Group();
    var i, a;
    if (kind === 'donut') {
      var dough = mesh(new T.TorusGeometry(0.22, 0.11, 12, 28), vinyl('#e0a45a', { roughness: 0.6, clearcoat: 0.2 }));
      var icing = mesh(new T.TorusGeometry(0.22, 0.1, 12, 28), vinyl('#ff6fa5'), 0, 0, 0.035);
      g.add(dough, icing);
      for (i = 0; i < 16; i++) {
        a = (i / 16) * Math.PI * 2;
        var s = mesh(new T.BoxGeometry(0.06, 0.018, 0.018), vinyl(['#ffffff', '#ffd84d', '#53c7ff'][i % 3]), Math.cos(a) * (0.19 + (i % 3) * 0.03), Math.sin(a) * (0.19 + (i % 3) * 0.03), 0.14);
        s.rotation.z = i * 1.7;
        g.add(s);
      }
    } else if (kind === 'cookie') {
      var disc = mesh(new T.CylinderGeometry(0.27, 0.27, 0.09, 32), vinyl('#c98a47', { roughness: 0.75, clearcoat: 0.05 }));
      disc.rotation.x = Math.PI / 2;
      g.add(disc);
      [[0.1, 0.08], [-0.11, 0.05], [0.02, -0.1], [-0.05, 0.13], [0.13, -0.06]].forEach(function (p) {
        g.add(mesh(new T.SphereGeometry(0.04, 10, 8), vinyl('#4a2a16'), p[0], p[1], 0.05));
      });
    } else {
      var pts = [[0.001, -0.28], [0.09, -0.23], [0.18, -0.1], [0.22, 0.04], [0.19, 0.15], [0.1, 0.2], [0.001, 0.19]].map(function (p) { return new T.Vector2(p[0], p[1]); });
      g.add(mesh(new T.LatheGeometry(pts, 20), vinyl('#ff3d5a')));
      for (i = 0; i < 5; i++) {
        a = (i / 5) * Math.PI * 2;
        var leaf = mesh(new T.ConeGeometry(0.055, 0.18, 8), vinyl('#42b86a'), Math.cos(a) * 0.08, 0.21, Math.sin(a) * 0.08);
        leaf.rotation.set(Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25);
        g.add(leaf);
      }
      for (i = 0; i < 14; i++) {
        a = i * 2.4;
        var y = -0.17 + (i % 5) * 0.07;
        var r = y < 0 ? 0.2 + y * 0.35 : 0.215;
        g.add(mesh(new T.SphereGeometry(0.014, 6, 6), vinyl('#ffe08a'), Math.cos(a) * r, y, Math.sin(a) * r));
      }
    }
    return g;
  }

  function makeCoin() {
    var g = new T.Group();
    var m = gold();
    var disc = mesh(new T.CylinderGeometry(0.17, 0.17, 0.045, 24), m);
    disc.rotation.x = Math.PI / 2;
    g.add(disc);
    g.add(mesh(new T.TorusGeometry(0.12, 0.014, 6, 24), m, 0, 0, 0.025));
    return g;
  }

  function environment(renderer) {
    var s = new T.Scene();
    s.add(new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.MeshBasicMaterial({ color: new T.Color(0.16, 0.15, 0.2), side: T.BackSide })));
    function panel(w, h, x, y, z, i, tint) {
      var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(tint || '#ffffff').multiplyScalar(i), side: T.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      s.add(m);
    }
    panel(7, 4, -6, 7, 6, 3.2);
    panel(2, 9, 9, 1, 2, 1.8);
    panel(10, 2, 0, 9, -5, 1.4);
    panel(8, 3, 0, -8, 4, 0.5, '#ffe6d0');
    var pm = new T.PMREMGenerator(renderer);
    var rt = pm.fromScene(s, 0.04);
    pm.dispose();
    s.traverse(function (n) { if (n.geometry) n.geometry.dispose(); if (n.material) n.material.dispose(); });
    return rt;
  }

  function createStage(host, options) {
    var o = Object.assign({ fov: 30, position: [0, 2.2, 9], target: [0, 1.1, 0], reducedMotion: false }, options || {});
    var renderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: !LOW, alpha: true, powerPreference: 'high-performance' });
    } catch (err) {
      return null;
    }
    var phone = window.innerWidth < 700;
    renderer.setPixelRatio(LOW ? Math.min(window.devicePixelRatio || 1, 1) : Math.min(window.devicePixelRatio || 1, phone ? 1.25 : 1.5));
    renderer.outputEncoding = T.sRGBEncoding;
    var canvas = renderer.domElement;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
    host.appendChild(canvas);
    var scene = new T.Scene();
    var env = environment(renderer);
    scene.environment = env.texture;
    var camera = new T.PerspectiveCamera(o.fov, 1, 0.1, 100);
    camera.position.set(o.position[0], o.position[1], o.position[2]);
    var target = new T.Vector3(o.target[0], o.target[1], o.target[2]);
    var hemi = new T.HemisphereLight(0xffffff, 0x3a2a55, 0.35);
    var key = new T.DirectionalLight(0xffffff, 0.55);
    key.position.set(-4, 7, 6);
    scene.add(hemi, key);

    var frames = [], resizers = [];
    var pointer = { x: 0, y: 0 };
    var visible = true, raf = 0, wait = 0, last = performance.now(), start = last, dead = false;

    function render() {
      camera.lookAt(target);
      renderer.render(scene, camera);
    }
    function step(now) {
      raf = 0;
      if (dead) return;
      var dt = (now - last) / 1000;
      last = now;
      var t = (now - start) / 1000;
      for (var i = 0; i < frames.length; i++) frames[i](t, dt);
      render();
      schedule();
    }
    function schedule() {
      if (raf || wait || !visible || document.hidden || o.reducedMotion || dead) return;
      if (LOW) wait = setTimeout(function () { wait = 0; if (!dead) raf = requestAnimationFrame(step); }, 60);
      else raf = requestAnimationFrame(step);
    }
    function resize() {
      var w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      for (var i = 0; i < resizers.length; i++) resizers[i](w, h, camera);
      camera.updateProjectionMatrix();
      if (o.reducedMotion) { frames.forEach(function (f) { f(1, 0.016); }); }
      render();
    }
    function move(e) {
      var r = host.getBoundingClientRect();
      pointer.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      pointer.y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    }
    var ro = new ResizeObserver(resize);
    ro.observe(host);
    var io = new IntersectionObserver(function (entries) {
      visible = entries[entries.length - 1].isIntersecting;
      last = performance.now();
      schedule();
    });
    io.observe(host);
    function vis() { last = performance.now(); schedule(); }
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('pointermove', move, { passive: true });

    var ray = new T.Raycaster();
    return {
      scene: scene,
      camera: camera,
      renderer: renderer,
      canvas: canvas,
      target: target,
      pointer: pointer,
      key: key,
      hemi: hemi,
      onFrame: function (f) { frames.push(f); },
      onResize: function (f) { resizers.push(f); resize(); },
      start: function () { resize(); schedule(); },
      render: render,
      pick: function (e, objects) {
        var r = canvas.getBoundingClientRect();
        ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, camera);
        var hit = ray.intersectObjects(objects, true)[0];
        var n = hit && hit.object;
        while (n && !n.userData.mind) n = n.parent;
        return n ? n.userData.mind : null;
      },
      project: function (v) {
        var p = v.clone().project(camera);
        return { x: (p.x + 1) / 2 * host.clientWidth, y: (1 - p.y) / 2 * host.clientHeight };
      },
      dispose: function () {
        dead = true;
        if (raf) cancelAnimationFrame(raf);
        if (wait) clearTimeout(wait);
        ro.disconnect();
        io.disconnect();
        document.removeEventListener('visibilitychange', vis);
        window.removeEventListener('pointermove', move);
        scene.traverse(function (n) {
          if (n.geometry) n.geometry.dispose();
          if (n.material) [].concat(n.material).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); });
        });
        env.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        canvas.remove();
      }
    };
  }

  function feed(stage, mind, kind, done) {
    var food = makeFood(kind);
    var to = mind.mouth();
    var from = to.clone().add(new T.Vector3(2.1, 1.3, 0.8));
    food.position.copy(from);
    stage.scene.add(food);
    var state = { k: 0 };
    gsap.to(state, {
      k: 1,
      duration: 0.9,
      ease: 'power2.in',
      onUpdate: function () {
        var dest = mind.mouth();
        food.position.lerpVectors(from, dest, state.k);
        food.position.y += Math.sin(state.k * Math.PI) * 0.9;
        food.rotation.z = state.k * 5;
        food.scale.setScalar(1.25 - state.k * 0.75);
        if (stage.render) stage.render();
      },
      onComplete: function () {
        stage.scene.remove(food);
        food.traverse(function (n) { if (n.geometry) n.geometry.dispose(); if (n.material) n.material.dispose(); });
        mind.setMood('happy');
        mind.poke(6);
        stage.render();
        if (done) done();
      }
    });
  }


export const HM = {
    createMind: createMind,
    createStage: createStage,
    makeFood: makeFood,
    makeCoin: makeCoin,
    contactShadow: contactShadow,
    vinyl: vinyl,
    gold: gold,
    lin: lin,
    mesh: mesh,
    feed: feed,
    TOP: TOP
  };
