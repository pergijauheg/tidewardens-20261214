/* Rendering: hand-drawn vector reef, readable grid, distinct silhouettes
   per class, range overlays that tint tiles without hiding the board. */
(function () {
  'use strict';
  var TW = window.TW;
  var T = TW.TILE;

  function hash(x, y) { var n = (x * 374761393 + y * 668265263) ^ 0x5bf03635; n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) >>> 0) / 4294967295; }

  function tileBase(ctx, G, x, y, time) {
    var ch = TW.tileChar(G, x, y);
    var px = x * T, py = y * T, h = hash(x, y);
    var grad = ctx.createLinearGradient(px, py, px, py + T);
    if (ch === '.') {
      var warm = (x + y) % 2 === 0;
      grad.addColorStop(0, warm ? '#ecd9a2' : '#e2cd8e');
      grad.addColorStop(1, warm ? '#d3b978' : '#c9ae6b');
    }
    else if (ch === '~') { grad.addColorStop(0, G.tide === 2 ? '#1b7f9e' : '#37b6c9'); grad.addColorStop(1, '#177e9c'); }
    else if (ch === '=') { grad.addColorStop(0, '#0b4a6e'); grad.addColorStop(1, '#06334f'); }
    else if (ch === 'C') { grad.addColorStop(0, '#e9d49a'); grad.addColorStop(1, '#cdb279'); }
    else if (ch === 'K') { grad.addColorStop(0, '#8fd0bd'); grad.addColorStop(1, '#5da893'); }
    else if (ch === 'R') { grad.addColorStop(0, '#7d8a94'); grad.addColorStop(1, '#55636d'); }
    else if (ch === 'P') { grad.addColorStop(0, '#ffe9a8'); grad.addColorStop(1, '#f2c14e'); }
    else if (ch === '>' || ch === '<') { grad.addColorStop(0, '#2a9dc4'); grad.addColorStop(1, '#146b8f'); }
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, T, T);

    ctx.save();
    ctx.beginPath(); ctx.rect(px, py, T, T); ctx.clip();
    if (ch === '.' || ch === 'C') {
      ctx.fillStyle = 'rgba(146,116,58,.55)';
      for (var i = 0; i < 7; i++) ctx.fillRect(px + 6 + hash(x * 9 + i, y) * 50, py + 6 + hash(x, y * 9 + i) * 50, 3, 2);
      /* scattered shells + starfish so open sand still reads as a reef */
      if (ch === '.' && h > 0.72) {
        var sx2 = px + 14 + h * 34, sy2 = py + 16 + hash(y, x) * 32;
        ctx.strokeStyle = 'rgba(255,250,235,.9)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(sx2, sy2, 6, Math.PI, 0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(sx2 - 6, sy2); ctx.lineTo(sx2 + 6, sy2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(sx2, sy2 - 6); ctx.lineTo(sx2, sy2); ctx.stroke();
      } else if (ch === '.' && h < 0.16) {
        var fx = px + 16 + h * 160, fy = py + 20 + hash(y + 3, x) * 26;
        ctx.strokeStyle = 'rgba(232,120,60,.85)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        for (var a2 = 0; a2 < 5; a2++) {
          var ang = a2 / 5 * Math.PI * 2 - Math.PI / 2;
          ctx.beginPath(); ctx.moveTo(fx, fy);
          ctx.lineTo(fx + Math.cos(ang) * 8, fy + Math.sin(ang) * 8); ctx.stroke();
        }
      }
    }
    if (ch === '~' || ch === '=') {
      ctx.strokeStyle = ch === '=' ? 'rgba(140,220,255,.35)' : 'rgba(255,255,255,.55)';
      ctx.lineWidth = 2;
      for (var w = 0; w < 3; w++) {
        var wy = py + 14 + w * 18 + Math.sin(time / 700 + x + w) * 2;
        ctx.beginPath();
        for (var sx = 0; sx <= T; sx += 8) ctx.lineTo(px + sx, wy + Math.sin((sx + time / 90 + y * 30) / 9) * 2.4);
        ctx.stroke();
      }
      if (ch === '=') { ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.font = 'bold 15px Trebuchet MS'; ctx.fillText('≈', px + 25, py + 20); }
    }
    if (ch === '>' || ch === '<') {
      /* current: bold chevrons drifting with the flow */
      var dir = ch === '>' ? 1 : -1;
      var drift = ((time / 14) % 22) * dir;
      ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (var ci = -1; ci < 3; ci++) {
        var ax = px + 14 + ci * 22 + drift;
        ctx.beginPath();
        ctx.moveTo(ax - dir * 7, py + 20); ctx.lineTo(ax + dir * 5, py + 32); ctx.lineTo(ax - dir * 7, py + 44);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(190,240,255,.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px + 4, py + 12); ctx.lineTo(px + T - 4, py + 12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + 4, py + 52); ctx.lineTo(px + T - 4, py + 52); ctx.stroke();
    }
    if (ch === 'C') {
      /* branching coral */
      ctx.strokeStyle = '#ff7d6b'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      [[20, 52, 14, 26], [32, 54, 32, 18], [44, 52, 50, 28]].forEach(function (b) {
        ctx.beginPath(); ctx.moveTo(px + b[0], py + b[1]); ctx.lineTo(px + b[2], py + b[3]); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(px + b[2], py + b[3]); ctx.lineTo(px + b[2] - 7, py + b[3] - 8); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(px + b[2], py + b[3]); ctx.lineTo(px + b[2] + 7, py + b[3] - 7); ctx.stroke();
      });
      ctx.fillStyle = '#ffb199';
      [[14, 18], [32, 10], [50, 21]].forEach(function (p) { ctx.beginPath(); ctx.arc(px + p[0], py + p[1], 4, 0, 7); ctx.fill(); });
    }
    if (ch === 'K') {
      ctx.strokeStyle = '#1e7d4f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (var k = 0; k < 5; k++) {
        var kx = px + 10 + k * 11 + h * 4;
        ctx.beginPath(); ctx.moveTo(kx, py + T);
        ctx.quadraticCurveTo(kx + Math.sin(time / 800 + k + x) * 6, py + 32, kx + Math.sin(time / 650 + k * 2) * 8, py + 8 + (k % 3) * 6);
        ctx.stroke();
      }
      ctx.strokeStyle = '#39b06f'; ctx.lineWidth = 2.5;
      for (var k2 = 0; k2 < 4; k2++) {
        var kx2 = px + 15 + k2 * 12;
        ctx.beginPath(); ctx.moveTo(kx2, py + T); ctx.quadraticCurveTo(kx2 - 6, py + 34, kx2 + 4, py + 14); ctx.stroke();
      }
    }
    if (ch === 'R') {
      ctx.fillStyle = '#66757f';
      ctx.beginPath();
      ctx.moveTo(px + 8, py + 54); ctx.lineTo(px + 16, py + 22); ctx.lineTo(px + 32, py + 10);
      ctx.lineTo(px + 50, py + 20); ctx.lineTo(px + 57, py + 54); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#93a5b0';
      ctx.beginPath(); ctx.moveTo(px + 16, py + 22); ctx.lineTo(px + 32, py + 10); ctx.lineTo(px + 38, py + 30); ctx.lineTo(px + 24, py + 38); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(30,45,55,.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px + 32, py + 10); ctx.lineTo(px + 30, py + 34); ctx.lineTo(px + 42, py + 48); ctx.stroke();
    }
    if (ch === 'P') {
      var pulse = 0.65 + Math.sin(time / 420) * 0.2;
      ctx.fillStyle = 'rgba(87,200,255,' + pulse + ')';
      ctx.beginPath(); ctx.ellipse(px + 32, py + 34, 23, 16, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(px + 32, py + 34, 23, 16, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = '#7a5410'; ctx.font = 'bold 16px Trebuchet MS'; ctx.textAlign = 'center';
      ctx.fillText('+', px + 32, py + 40); ctx.textAlign = 'left';
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(6,40,52,.28)'; ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
  }

  function overlayTile(ctx, x, y, fill, stroke) {
    ctx.fillStyle = fill;
    ctx.fillRect(x * T + 2, y * T + 2, T - 4, T - 4);
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.strokeRect(x * T + 2.5, y * T + 2.5, T - 5, T - 5); }
  }

  /* --- unit silhouettes: each class reads at a glance --- */
  function body(ctx, cx, cy, color, dark) {
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(cx, cy + 16, 15, 5, 0, 0, 7); ctx.fill(); /* shadow */
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(cx, cy, 14, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(4,30,40,.75)'; ctx.lineWidth = 2; ctx.stroke();
  }
  function face(ctx, cx, cy, angry) {
    ctx.fillStyle = '#10222b';
    ctx.beginPath(); ctx.arc(cx - 5, cy - 2, 2.1, 0, 7); ctx.arc(cx + 5, cy - 2, 2.1, 0, 7); ctx.fill();
    ctx.strokeStyle = '#10222b'; ctx.lineWidth = 2; ctx.beginPath();
    if (angry) { ctx.moveTo(cx - 6, cy + 7); ctx.lineTo(cx + 6, cy + 5); }
    else ctx.arc(cx, cy + 3, 5, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  function drawKind(ctx, u, cx, cy, time) {
    var bob = Math.sin(time / 480 + u.x * 1.7 + u.y) * 1.6;
    cy += bob;
    var c = u.color || '#ccc';
    ctx.lineCap = 'round';
    switch (u.kind) {
      case 'spear':
        ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(cx + 15, cy + 14); ctx.lineTo(cx + 21, cy - 22); ctx.stroke();
        ctx.fillStyle = '#dfe9ec'; ctx.beginPath();
        ctx.moveTo(cx + 21, cy - 30); ctx.lineTo(cx + 16, cy - 19); ctx.lineTo(cx + 26, cy - 19); ctx.closePath(); ctx.fill();
        body(ctx, cx, cy, c, 'rgba(0,0,0,.25)');
        ctx.fillStyle = '#0e6e5c'; ctx.beginPath();
        ctx.moveTo(cx - 17, cy - 12); ctx.lineTo(cx - 4, cy - 12); ctx.lineTo(cx - 4, cy + 8); ctx.lineTo(cx - 10.5, cy + 17); ctx.lineTo(cx - 17, cy + 8); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2; ctx.stroke();
        face(ctx, cx + 3, cy); break;
      case 'tide':
        ctx.strokeStyle = '#5b3a8a'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(cx + 14, cy + 15); ctx.lineTo(cx + 18, cy - 18); ctx.stroke();
        ctx.fillStyle = '#57c8ff'; ctx.beginPath(); ctx.arc(cx + 18, cy - 22, 6.5, 0, 7); ctx.fill();
        ctx.strokeStyle = '#dff4ff'; ctx.lineWidth = 2; ctx.stroke();
        body(ctx, cx, cy, c, 'rgba(0,0,0,.25)');
        ctx.fillStyle = '#1b5f9e'; ctx.beginPath();
        ctx.moveTo(cx - 13, cy - 10); ctx.quadraticCurveTo(cx, cy - 26, cx + 13, cy - 10);
        ctx.quadraticCurveTo(cx, cy - 16, cx - 13, cy - 10); ctx.fill();
        face(ctx, cx, cy + 1); break;
      case 'breaker':
        ctx.strokeStyle = '#6e4a1f'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(cx + 10, cy + 12); ctx.lineTo(cx + 22, cy - 14); ctx.stroke();
        ctx.fillStyle = '#b08a4f'; ctx.save(); ctx.translate(cx + 24, cy - 18); ctx.rotate(0.6);
        ctx.fillRect(-11, -8, 22, 15); ctx.strokeStyle = '#6e4a1f'; ctx.lineWidth = 2; ctx.strokeRect(-11, -8, 22, 15); ctx.restore();
        body(ctx, cx, cy, c, 'rgba(0,0,0,.25)');
        ctx.fillStyle = '#8a5a2b'; ctx.fillRect(cx - 12, cy - 16, 24, 7);
        face(ctx, cx, cy + 1); break;
      case 'scout':
        ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(cx + 8, cy - 8); ctx.quadraticCurveTo(cx + 22, cy - 24, cx + 24, cy - 10); ctx.stroke();
        var glow = ctx.createRadialGradient(cx + 24, cy - 6, 1, cx + 24, cy - 6, 16);
        glow.addColorStop(0, 'rgba(255,240,170,.95)'); glow.addColorStop(1, 'rgba(255,240,170,0)');
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx + 24, cy - 6, 16, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(cx + 24, cy - 6, 5, 0, 7); ctx.fill();
        body(ctx, cx - 2, cy + 2, c, 'rgba(0,0,0,.25)');
        ctx.fillStyle = '#d9a62e'; ctx.beginPath();
        ctx.moveTo(cx - 15, cy + 2); ctx.lineTo(cx - 26, cy - 6); ctx.lineTo(cx - 26, cy + 12); ctx.closePath(); ctx.fill();
        face(ctx, cx, cy + 2); break;
      case 'archer':
        ctx.strokeStyle = '#4a7d2e'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(cx + 15, cy, 17, -1.25, 1.25); ctx.stroke();
        ctx.strokeStyle = '#e8f2d8'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(cx + 20.4, cy - 16); ctx.lineTo(cx + 20.4, cy + 16); ctx.stroke();
        body(ctx, cx - 3, cy, c, 'rgba(0,0,0,.25)');
        ctx.fillStyle = '#2e6e35'; ctx.beginPath();
        ctx.moveTo(cx - 16, cy - 8); ctx.quadraticCurveTo(cx - 3, cy - 24, cx + 10, cy - 8); ctx.lineTo(cx - 3, cy - 13); ctx.closePath(); ctx.fill();
        face(ctx, cx - 1, cy + 1); break;
      case 'aegis':
        body(ctx, cx + 4, cy, c, 'rgba(0,0,0,.25)');
        ctx.fillStyle = '#ff7d9c'; ctx.beginPath();
        ctx.moveTo(cx - 20, cy - 16); ctx.lineTo(cx - 2, cy - 16); ctx.lineTo(cx - 2, cy + 10);
        ctx.lineTo(cx - 11, cy + 20); ctx.lineTo(cx - 20, cy + 10); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#ffd3e0'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.strokeStyle = '#c94f74'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(cx - 11, cy - 12); ctx.lineTo(cx - 11, cy + 12); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - 17, cy - 2); ctx.lineTo(cx - 5, cy - 2); ctx.stroke();
        face(ctx, cx + 6, cy); break;
      case 'crab':
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(cx, cy + 16, 17, 5, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = '#c24a32'; ctx.lineWidth = 4;
        [-1, 1].forEach(function (s) {
          for (var i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(cx + s * 12, cy + 6 + i * 4); ctx.lineTo(cx + s * 22, cy + 14 + i * 3); ctx.stroke(); }
          ctx.fillStyle = '#e85d3f'; ctx.beginPath(); ctx.arc(cx + s * 19, cy - 10, 8.5, 0, 7); ctx.fill();
          ctx.strokeStyle = '#8f2f1d'; ctx.lineWidth = 2; ctx.stroke();
          ctx.beginPath(); ctx.moveTo(cx + s * 19, cy - 17); ctx.lineTo(cx + s * 24, cy - 23); ctx.stroke();
        });
        ctx.fillStyle = '#e85d3f'; ctx.beginPath(); ctx.ellipse(cx, cy, 16, 12, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = '#8f2f1d'; ctx.stroke();
        face(ctx, cx, cy - 1, true); break;
      case 'snail':
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(cx, cy + 16, 16, 5, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#b8a06a'; ctx.beginPath(); ctx.ellipse(cx + 4, cy + 8, 17, 8, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#8a6d3b'; ctx.beginPath(); ctx.arc(cx - 6, cy - 4, 15, 0, 7); ctx.fill();
        ctx.strokeStyle = '#5e4722'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx - 6, cy - 4, 10, 0.4, 5.6); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx - 6, cy - 4, 5.5, 0.4, 5.8); ctx.stroke();
        ctx.strokeStyle = '#b8a06a'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(cx + 14, cy + 2); ctx.lineTo(cx + 18, cy - 12); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + 19, cy + 2); ctx.lineTo(cx + 25, cy - 10); ctx.stroke();
        ctx.fillStyle = '#10222b';
        ctx.beginPath(); ctx.arc(cx + 18, cy - 13, 2.6, 0, 7); ctx.arc(cx + 25, cy - 11, 2.6, 0, 7); ctx.fill();
        break;
      case 'eel':
        ctx.strokeStyle = '#2e8f6e'; ctx.lineWidth = 11; ctx.lineCap = 'round';
        ctx.beginPath();
        for (var i = 0; i <= 10; i++) {
          var ex = cx - 20 + i * 4.2, ey = cy + 8 + Math.sin(i / 10 * Math.PI * 1.6 + time / 300) * 7 - i * 1.1;
          if (i === 0) ctx.moveTo(ex, ey); else ctx.lineTo(ex, ey);
        }
        ctx.stroke();
        ctx.fillStyle = '#37b586'; ctx.beginPath(); ctx.ellipse(cx + 19, cy - 6, 9, 7, -0.4, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(cx + 21, cy - 8, 2.4, 0, 7); ctx.fill();
        ctx.strokeStyle = '#14532d'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx + 24, cy - 3); ctx.lineTo(cx + 29, cy - 1); ctx.stroke();
        break;
      case 'urchin':
        ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(cx, cy + 17, 16, 5, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = '#2b2135'; ctx.lineWidth = 4;
        for (var s2 = 0; s2 < 12; s2++) {
          var a = s2 / 12 * Math.PI * 2;
          ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9);
          ctx.lineTo(cx + Math.cos(a) * 21, cy + Math.sin(a) * 21); ctx.stroke();
        }
        ctx.fillStyle = '#453257'; ctx.beginPath(); ctx.arc(cx, cy, 13, 0, 7); ctx.fill();
        ctx.fillStyle = '#ff6b5e';
        ctx.beginPath(); ctx.arc(cx - 5, cy - 2, 2.6, 0, 7); ctx.arc(cx + 5, cy - 2, 2.6, 0, 7); ctx.fill();
        ctx.strokeStyle = '#ff6b5e'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx - 6, cy + 6); ctx.lineTo(cx + 6, cy + 6); ctx.stroke();
        break;
      case 'jelly':
        ctx.strokeStyle = 'rgba(199,146,255,.85)'; ctx.lineWidth = 3.5;
        for (var j = 0; j < 5; j++) {
          var jx = cx - 12 + j * 6;
          ctx.beginPath(); ctx.moveTo(jx, cy + 4);
          ctx.quadraticCurveTo(jx + Math.sin(time / 350 + j) * 5, cy + 14, jx, cy + 22); ctx.stroke();
        }
        var jg = ctx.createLinearGradient(cx, cy - 18, cx, cy + 8);
        jg.addColorStop(0, 'rgba(230,200,255,.95)'); jg.addColorStop(1, 'rgba(160,90,230,.85)');
        ctx.fillStyle = jg; ctx.beginPath(); ctx.arc(cx, cy + 4, 16, Math.PI, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#7b4bb5'; ctx.lineWidth = 2; ctx.stroke();
        face(ctx, cx, cy - 2, true); break;
      case 'captain':
        ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(cx, cy + 19, 20, 6, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#7a4a8f'; ctx.beginPath(); ctx.arc(cx - 7, cy - 2, 19, 0, 7); ctx.fill();
        ctx.strokeStyle = '#4a2a5e'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(cx - 7, cy - 2, 13, 0.3, 5.8); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx - 7, cy - 2, 7, 0.3, 5.9); ctx.stroke();
        ctx.fillStyle = '#e85d3f'; ctx.beginPath(); ctx.arc(cx + 14, cy + 2, 11, 0, 7); ctx.fill();
        ctx.strokeStyle = '#8f2f1d'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = '#f2c14e';
        ctx.beginPath();
        ctx.moveTo(cx + 4, cy - 14); ctx.lineTo(cx + 7, cy - 24); ctx.lineTo(cx + 12, cy - 16);
        ctx.lineTo(cx + 17, cy - 25); ctx.lineTo(cx + 21, cy - 15); ctx.lineTo(cx + 25, cy - 22); ctx.lineTo(cx + 25, cy - 12);
        ctx.closePath(); ctx.fill();
        face(ctx, cx + 14, cy + 1, true); break;
      case 'squall':
        /* storm cloak + lightning bolt */
        ctx.fillStyle = '#5b3a8a'; ctx.beginPath();
        ctx.moveTo(cx - 16, cy + 16); ctx.quadraticCurveTo(cx - 20, cy - 12, cx - 4, cy - 16);
        ctx.quadraticCurveTo(cx + 12, cy - 20, cx + 14, cy - 4); ctx.lineTo(cx + 16, cy + 16);
        ctx.quadraticCurveTo(cx, cy + 8, cx - 16, cy + 16); ctx.fill();
        body(ctx, cx, cy, c, 'rgba(0,0,0,.25)');
        ctx.fillStyle = '#e9e4ff'; ctx.beginPath(); ctx.ellipse(cx, cy - 13, 13, 7, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffd83d'; ctx.beginPath();
        ctx.moveTo(cx + 17, cy - 24); ctx.lineTo(cx + 9, cy - 4); ctx.lineTo(cx + 15, cy - 4);
        ctx.lineTo(cx + 8, cy + 12); ctx.lineTo(cx + 21, cy - 8); ctx.lineTo(cx + 15, cy - 8);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#b97e1e'; ctx.lineWidth = 1.6; ctx.stroke();
        face(ctx, cx - 2, cy + 1); break;
      case 'alchemist':
        body(ctx, cx - 3, cy, c, 'rgba(0,0,0,.25)');
        ctx.fillStyle = '#7a3b12'; ctx.fillRect(cx - 15, cy - 15, 24, 6); /* hat brim */
        ctx.fillRect(cx - 10, cy - 24, 14, 10);
        ctx.strokeStyle = '#3a2703'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(cx - 8, cy - 3, 4.6, 0, 7); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx + 2, cy - 3, 4.6, 0, 7); ctx.stroke();
        ctx.fillStyle = '#10222b';
        ctx.beginPath(); ctx.arc(cx - 8, cy - 3, 1.8, 0, 7); ctx.arc(cx + 2, cy - 3, 1.8, 0, 7); ctx.fill();
        /* acid flask */
        ctx.fillStyle = 'rgba(190,242,100,.92)'; ctx.beginPath(); ctx.arc(cx + 16, cy + 8, 9, 0, 7); ctx.fill();
        ctx.strokeStyle = '#3f6212'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#d9f99d'; ctx.fillRect(cx + 13, cy - 8, 6, 9);
        ctx.strokeRect(cx + 13, cy - 8, 6, 9);
        ctx.fillStyle = '#65a30d';
        ctx.beginPath(); ctx.arc(cx + 13, cy + 10, 2.2, 0, 7); ctx.arc(cx + 19, cy + 5, 1.7, 0, 7); ctx.fill();
        break;
      case 'mantis':
      case 'matriarch': {
        var big = u.kind === 'matriarch' ? 1.28 : 1;
        ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(cx, cy + 16 * big, 17 * big, 5, 0, 0, 7); ctx.fill();
        /* segmented tail */
        for (var mi = 0; mi < 4; mi++) {
          ctx.fillStyle = mi % 2 ? '#0f766e' : '#14b8a6';
          if (big > 1) ctx.fillStyle = mi % 2 ? '#a21caf' : '#e879f9';
          ctx.beginPath(); ctx.ellipse(cx - 6 - mi * 6 * big, cy + 8 - mi * 2, 7 * big, 5.5 * big, -0.4, 0, 7); ctx.fill();
        }
        ctx.fillStyle = big > 1 ? '#d946ef' : '#2dd4bf';
        ctx.beginPath(); ctx.ellipse(cx + 4, cy, 13 * big, 10 * big, -0.3, 0, 7); ctx.fill();
        ctx.strokeStyle = big > 1 ? '#701a75' : '#115e59'; ctx.lineWidth = 2; ctx.stroke();
        /* club arms */
        [-1, 1].forEach(function (s) {
          ctx.strokeStyle = big > 1 ? '#a21caf' : '#0f766e'; ctx.lineWidth = 5 * big;
          ctx.beginPath(); ctx.moveTo(cx + 10, cy + s * 6); ctx.lineTo(cx + 20 * big, cy + s * 12 * big); ctx.stroke();
          ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(cx + 22 * big, cy + s * 13 * big, 6.5 * big, 0, 7); ctx.fill();
          ctx.strokeStyle = '#9a3412'; ctx.lineWidth = 1.8; ctx.stroke();
        });
        /* stalk eyes + antennae */
        ctx.strokeStyle = '#134e4a'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(cx + 8, cy - 8); ctx.lineTo(cx + 14, cy - 18 * big); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + 2, cy - 9); ctx.lineTo(cx + 4, cy - 20 * big); ctx.stroke();
        ctx.fillStyle = '#10222b';
        ctx.beginPath(); ctx.arc(cx + 14, cy - 19 * big, 3, 0, 7); ctx.arc(cx + 4, cy - 21 * big, 3, 0, 7); ctx.fill();
        if (big > 1) { /* matriarch crown spines */
          ctx.fillStyle = '#f2c14e'; ctx.beginPath();
          ctx.moveTo(cx - 6, cy - 14); ctx.lineTo(cx - 2, cy - 26); ctx.lineTo(cx + 3, cy - 16);
          ctx.lineTo(cx + 8, cy - 27); ctx.lineTo(cx + 12, cy - 14); ctx.closePath(); ctx.fill();
        }
        break;
      }
      case 'angler':
        ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(cx, cy + 16, 17, 5, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#334155'; ctx.beginPath();
        ctx.moveTo(cx - 20, cy + 2); ctx.lineTo(cx - 28, cy - 8); ctx.lineTo(cx - 27, cy + 12); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.ellipse(cx, cy + 2, 17, 13, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.stroke();
        /* teeth */
        ctx.fillStyle = '#f8fafc';
        for (var ti = 0; ti < 4; ti++) {
          ctx.beginPath();
          ctx.moveTo(cx + 6 + ti * 4, cy + 8); ctx.lineTo(cx + 8 + ti * 4, cy + 14); ctx.lineTo(cx + 10 + ti * 4, cy + 8);
          ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(cx + 8, cy - 4, 3, 0, 7); ctx.fill();
        ctx.fillStyle = '#10222b'; ctx.beginPath(); ctx.arc(cx + 8, cy - 4, 1.4, 0, 7); ctx.fill();
        /* false lantern lure */
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(cx + 2, cy - 10); ctx.quadraticCurveTo(cx + 14, cy - 26, cx + 22, cy - 18); ctx.stroke();
        var lg = ctx.createRadialGradient(cx + 23, cy - 16, 1, cx + 23, cy - 16, 14);
        lg.addColorStop(0, 'rgba(255,240,170,.95)'); lg.addColorStop(1, 'rgba(255,240,170,0)');
        ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(cx + 23, cy - 16, 14, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(cx + 23, cy - 16, 4.5, 0, 7); ctx.fill();
        break;
      case 'leviathan':
        ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(cx, cy + 20, 24, 6, 0, 0, 7); ctx.fill();
        /* coiled body */
        ctx.strokeStyle = '#0369a1'; ctx.lineWidth = 13; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 24, cy + 14);
        ctx.quadraticCurveTo(cx - 26, cy - 8, cx - 8, cy - 6);
        ctx.quadraticCurveTo(cx + 6, cy - 4, cx + 10, cy - 12);
        ctx.stroke();
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(cx - 24, cy + 10); ctx.quadraticCurveTo(cx - 24, cy - 6, cx - 9, cy - 8); ctx.stroke();
        /* dorsal fins */
        ctx.fillStyle = '#0ea5e9';
        [[-20, -2], [-12, -10], [-2, -11]].forEach(function (f) {
          ctx.beginPath(); ctx.moveTo(cx + f[0], cy + f[1]); ctx.lineTo(cx + f[0] + 5, cy + f[1] - 11);
          ctx.lineTo(cx + f[0] + 10, cy + f[1] + 1); ctx.closePath(); ctx.fill();
        });
        /* great head */
        ctx.fillStyle = '#0284c7'; ctx.beginPath(); ctx.ellipse(cx + 15, cy - 8, 14, 11, -0.25, 0, 7); ctx.fill();
        ctx.strokeStyle = '#075985'; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.ellipse(cx + 19, cy - 2, 9, 5, -0.2, 0, 7); ctx.fill();
        ctx.fillStyle = '#f8fafc';
        for (var li = 0; li < 4; li++) {
          ctx.beginPath();
          ctx.moveTo(cx + 12 + li * 5, cy + 1); ctx.lineTo(cx + 14 + li * 5, cy + 7); ctx.lineTo(cx + 16 + li * 5, cy + 1);
          ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(cx + 13, cy - 13, 3.6, 0, 7); ctx.fill();
        ctx.fillStyle = '#10222b'; ctx.beginPath(); ctx.arc(cx + 13, cy - 13, 1.7, 0, 7); ctx.fill();
        /* horns */
        ctx.strokeStyle = '#e7e5e4'; ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.moveTo(cx + 6, cy - 16); ctx.quadraticCurveTo(cx, cy - 26, cx - 6, cy - 27); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + 16, cy - 18); ctx.quadraticCurveTo(cx + 14, cy - 28, cx + 8, cy - 30); ctx.stroke();
        break;
      default:
        body(ctx, cx, cy, c, 'rgba(0,0,0,.25)'); face(ctx, cx, cy);
    }
  }

  TW.drawBoard = function (ctx, G, time) {
    ctx.clearRect(0, 0, TW.COLS * T, TW.ROWS * T);
    var x, y;
    for (y = 0; y < TW.ROWS; y++) for (x = 0; x < TW.COLS; x++) tileBase(ctx, G, x, y, time);

    var cur = G.current;
    /* movement overlay */
    if (G.phase === 'player' && cur && G.mode === 'move' && G.reach) {
      Object.keys(G.reach).forEach(function (k) {
        var n = G.reach[k];
        if (n.x === cur.x && n.y === cur.y) return;
        overlayTile(ctx, n.x, n.y, 'rgba(64,170,255,.34)', 'rgba(160,220,255,.75)');
        ctx.fillStyle = 'rgba(255,255,255,.9)';
        ctx.beginPath(); ctx.arc(n.x * T + 32, n.y * T + 32, 3.2, 0, 7); ctx.fill();
      });
    }
    /* attack / ability overlay */
    if (G.phase === 'player' && cur && (G.mode === 'attack' || G.mode === 'ability')) {
      var range = G.mode === 'attack' ? cur.range : TW.ABILITIES[cur.ability].range;
      var isAllyAbility = G.mode === 'ability' && TW.ABILITIES[cur.ability].target === 'ally';
      TW.rangeTiles(cur, range).forEach(function (t) {
        overlayTile(ctx, t.x, t.y,
          isAllyAbility ? 'rgba(80,230,160,.30)' : 'rgba(255,84,64,.30)',
          isAllyAbility ? 'rgba(150,255,205,.8)' : 'rgba(255,170,150,.85)');
      });
    }
    /* path preview to hovered move tile */
    if (G.hoverPath && G.hoverPath.length > 1) {
      ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 4; ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
      ctx.beginPath();
      G.hoverPath.forEach(function (p, i) {
        if (i === 0) ctx.moveTo(p.x * T + 32, p.y * T + 32); else ctx.lineTo(p.x * T + 32, p.y * T + 32);
      });
      ctx.stroke(); ctx.setLineDash([]);
    }
    /* hover + cursor + target markers */
    if (G.hover && TW.inBoard(G.hover.x, G.hover.y)) {
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.5;
      ctx.strokeRect(G.hover.x * T + 3.5, G.hover.y * T + 3.5, T - 7, T - 7);
    }
    if (G.target && G.target.hp > 0) {
      var tp = 3 + Math.sin(time / 160) * 1.6;
      ctx.strokeStyle = '#ffdf8a'; ctx.lineWidth = 3.5;
      var tx = G.target.x * T, ty = G.target.y * T;
      [[tx + tp, ty + tp, 1, 1], [tx + T - tp, ty + tp, -1, 1], [tx + tp, ty + T - tp, 1, -1], [tx + T - tp, ty + T - tp, -1, -1]].forEach(function (c) {
        ctx.beginPath(); ctx.moveTo(c[0] + c[2] * 13, c[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(c[0], c[1] + c[3] * 13); ctx.stroke();
      });
    }

    /* units, back row first */
    var units = G.units.filter(function (u) { return u.hp > 0; }).sort(function (a, b) { return a.y - b.y; });
    units.forEach(function (u) {
      var cx = (u.px !== undefined ? u.px : u.x * T + 32);
      var cy = (u.py !== undefined ? u.py : u.y * T + 34);
      var isCur = cur === u && G.phase !== 'over';
      if (isCur) {
        var r = 27 + Math.sin(time / 200) * 2.5;
        ctx.strokeStyle = u.side === 'warden' ? '#f2c14e' : '#ff6b5e'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.ellipse(cx, cy + 14, r, r * 0.42, 0, 0, 7); ctx.stroke();
        ctx.fillStyle = u.side === 'warden' ? '#f2c14e' : '#ff6b5e';
        ctx.beginPath();
        var ay = cy - 38 + Math.sin(time / 220) * 3;
        ctx.moveTo(cx - 8, ay); ctx.lineTo(cx + 8, ay); ctx.lineTo(cx, ay + 10); ctx.closePath(); ctx.fill();
      }
      /* team ring under every unit: teal = Warden, red = foe, readable at a glance */
      ctx.strokeStyle = u.side === 'warden' ? 'rgba(20,184,166,.95)' : 'rgba(220,60,40,.95)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, cy + 17, 21, 8, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = u.side === 'warden' ? 'rgba(20,184,166,.18)' : 'rgba(220,60,40,.16)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 17, 21, 8, 0, 0, 7); ctx.fill();

      ctx.save();
      if (u.acted && !isCur && G.phase === 'player') ctx.globalAlpha = 0.55;
      if (u.flash > 0) { ctx.shadowColor = '#fff'; ctx.shadowBlur = 22; }
      /* v3: units drawn larger so silhouettes read in a screenshot */
      ctx.translate(cx, cy + 6); ctx.scale(1.18, 1.18); ctx.translate(-cx, -(cy + 6));
      drawKind(ctx, u, cx, cy, time);
      ctx.restore();

      /* foe intent: ⚔ can strike a Warden next turn, ➤ advancing, ⚑ support/boss aura */
      if (u.side === 'foe' && G.phase !== 'over') {
        var nearest = 99;
        G.units.forEach(function (w) {
          if (w.side === 'warden' && w.hp > 0) {
            nearest = Math.min(nearest, Math.abs(w.x - u.x) + Math.abs(w.y - u.y));
          }
        });
        var canStrike = nearest <= u.move + (u.range ? u.range[1] : 1);
        var intent = u.boss ? '★' : canStrike ? '⚔' : '➤';
        var ix = u.x * T + 13, iy = u.y * T + T - 24;
        ctx.fillStyle = canStrike || u.boss ? 'rgba(160,30,20,.92)' : 'rgba(90,60,10,.88)';
        ctx.beginPath(); ctx.arc(ix, iy, 9, 0, 7); ctx.fill();
        ctx.strokeStyle = '#ffd9d0'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 10px Trebuchet MS'; ctx.textAlign = 'center';
        ctx.fillText(intent, ix, iy + 3.5); ctx.textAlign = 'left';
      }

      /* side pennant + class glyph */
      ctx.fillStyle = u.side === 'warden' ? '#0e6e5c' : '#8f2f1d';
      ctx.beginPath(); ctx.arc(u.x * T + 13, u.y * T + 13, 10, 0, 7); ctx.fill();
      ctx.strokeStyle = u.side === 'warden' ? '#2fd4b6' : '#ff9a7a'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px Trebuchet MS'; ctx.textAlign = 'center';
      ctx.fillText(u.glyph, u.x * T + 13, u.y * T + 17);
      ctx.textAlign = 'left';

      /* HP bar */
      var bw = 46, bx = u.x * T + 9, by = u.y * T + T - 11;
      ctx.fillStyle = 'rgba(3,24,32,.85)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 8);
      var frac = Math.max(0, u.hp / u.maxHp);
      ctx.fillStyle = frac > 0.5 ? '#3fe08c' : frac > 0.25 ? '#f2c14e' : '#ff6b5e';
      ctx.fillRect(bx, by, bw * frac, 6);
      if (u.status.shield > 0) {
        ctx.fillStyle = '#9be7ff';
        ctx.fillRect(bx, by - 5, Math.min(bw, u.status.shield * 3), 3.5);
      }
      ctx.fillStyle = '#fff'; ctx.font = 'bold 9.5px Trebuchet MS'; ctx.textAlign = 'center';
      ctx.fillText(u.hp + '', u.x * T + 32, by + 6); ctx.textAlign = 'left';

      /* status badges */
      var badges = [];
      if (u.status.marked > 0) badges.push(['◎', '#ffe27a']);
      if (u.status.cracked > 0) badges.push(['✕', '#ffb199']);
      if (u.status.poison > 0) badges.push(['☠', '#c792ff']);
      if (u.status.slow > 0) badges.push(['≋', '#9be7ff']);
      if (u.status.rallied > 0) badges.push(['⚑', '#ff9a7a']);
      badges.forEach(function (b, i) {
        var bx2 = u.x * T + T - 13 - i * 17, by2 = u.y * T + 13;
        ctx.fillStyle = 'rgba(3,24,32,.88)';
        ctx.beginPath(); ctx.arc(bx2, by2, 8.5, 0, 7); ctx.fill();
        ctx.strokeStyle = b[1]; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = b[1]; ctx.font = 'bold 10px Trebuchet MS'; ctx.textAlign = 'center';
        ctx.fillText(b[0], bx2, by2 + 3.5); ctx.textAlign = 'left';
      });
    });

    /* floating combat text */
    G.floaters = G.floaters.filter(function (f) { return time - f.born < 1300; });
    G.floaters.forEach(function (f) {
      var age = (time - f.born) / 1300;
      ctx.globalAlpha = 1 - age * age;
      ctx.font = 'bold ' + (f.big ? 24 : 19) + 'px Trebuchet MS'; ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(3,24,32,.9)';
      var fy = f.y * T + 16 - age * 34;
      ctx.strokeText(f.text, f.x * T + 32, fy);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x * T + 32, fy);
      ctx.globalAlpha = 1; ctx.textAlign = 'left';
    });
  };
})();
