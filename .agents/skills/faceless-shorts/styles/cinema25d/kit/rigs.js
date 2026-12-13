// ============================================================================
// cinema25d / rigs.js  (v2 — Full-Cast Expressive 2D Puppet & Vehicle Engine)
// Characters: Miner James, Skeptical Buddy, Rich Man, Mining Expert
// Vehicles & Interactive Props: Animated Touring Car (wheels + opening door),
// Shotgun, Pickaxe, Brass Magnifying Glass (with real optical zoom), Dynamite,
// $100 Bill, Money Sack, Comic Bonk Stars, Lip-Sync Mouths & Full Walk/Run Gaits
// ============================================================================

const INK = '#121010';

function drawShadedHead(ctx, cx, cy, r, lightSide = 1, warmTint = 'rgba(255,222,175,0.22)') {
  ctx.save();
  const gx = cx + lightSide * r * 0.32;
  const gy = cy - r * 0.28;
  const grad = ctx.createRadialGradient(gx, gy, r * 0.08, cx, cy, r * 1.15);
  grad.addColorStop(0.0, '#ffffff');
  grad.addColorStop(0.58, '#f8f6f2');
  grad.addColorStop(0.84, '#dedad4');
  grad.addColorStop(1.0, '#bfb9b0');

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  const bounce = ctx.createRadialGradient(cx + lightSide * r * 0.72, cy - r * 0.1, 2, cx + lightSide * r * 0.72, cy - r * 0.1, r * 0.85);
  bounce.addColorStop(0, warmTint);
  bounce.addColorStop(1, 'rgba(255,220,170,0)');
  ctx.fillStyle = bounce;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();

  ctx.lineWidth = Math.max(4.5, r * 0.085);
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}

function drawLimb(ctx, x1, y1, mx, my, x2, y2, thickness) {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = thickness;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(mx, my, x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawShoe(ctx, x, y, dir = 1, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(dir * 12 * scale, 0, 22 * scale, 10 * scale, dir * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawContactShadow(ctx, x, y, rx, ry, alpha = 0.42) {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
  g.addColorStop(0, `rgba(12, 7, 4, ${alpha})`);
  g.addColorStop(0.6, `rgba(12, 7, 4, ${alpha * 0.55})`);
  g.addColorStop(1, 'rgba(12, 7, 4, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTalkMouth(ctx, x, y, open, wide = 18) {
  ctx.save();
  ctx.fillStyle = '#2a1214';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.8;
  const h = 4 + open * 16;
  ctx.beginPath();
  ctx.ellipse(x, y, wide * (0.75 + open * 0.25), h, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (open > 0.35) {
    ctx.fillStyle = '#d45a62';
    ctx.beginPath();
    ctx.ellipse(x, y + h * 0.45, wide * 0.45, h * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ============================================================================
// INTERACTIVE PROPS: MONEY SACK, $100 BILL, DYNAMITE, MAGNIFYING GLASS, STARS
// ============================================================================
function drawMoneySack(ctx, x, y, scale = 1, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  const g = ctx.createRadialGradient(-8, 6, 4, 0, 12, 42);
  g.addColorStop(0, '#e3cfa4');
  g.addColorStop(1, '#a98c58');
  ctx.fillStyle = g;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(-14, -26);
  ctx.quadraticCurveTo(-44, 6, -32, 34);
  ctx.quadraticCurveTo(0, 48, 32, 34);
  ctx.quadraticCurveTo(44, 6, 14, -26);
  ctx.lineTo(22, -40);
  ctx.quadraticCurveTo(0, -34, -22, -40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Rope tie
  ctx.fillStyle = '#754b25';
  ctx.beginPath(); ctx.roundRect(-16, -29, 32, 9, 4); ctx.fill(); ctx.stroke();
  // Bold green $ sign
  ctx.fillStyle = '#2d7a36';
  ctx.font = '900 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$', 0, 14);
  ctx.restore();
}

function drawHundredBill(ctx, x, y, scale = 1, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#7fb572';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.roundRect(-42, -20, 84, 40, 4); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#335c2a';
  ctx.lineWidth = 2;
  ctx.strokeRect(-35, -14, 70, 28);
  ctx.fillStyle = '#1f4518';
  ctx.font = '900 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$100', 0, 1);
  ctx.restore();
}

function drawDynamite(ctx, x, y, fuseProgress = 0, scale = 1, t = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.8;
  // 3 red sticks
  for (const dx of [-14, 0, 14]) {
    ctx.fillStyle = '#cc2a24';
    ctx.beginPath(); ctx.roundRect(dx - 8, -36, 16, 72, 4); ctx.fill(); ctx.stroke();
  }
  // Black tape bands
  ctx.fillStyle = '#242224';
  ctx.fillRect(-23, -18, 46, 10); ctx.strokeRect(-23, -18, 46, 10);
  ctx.fillRect(-23, 12, 46, 10); ctx.strokeRect(-23, 12, 46, 10);
  // Fuse cord shortening as fuseProgress goes 0 -> 1
  const flen = Math.max(0.05, 1 - fuseProgress);
  const fx = 28 * flen;
  const fy = -36 - 46 * flen;
  ctx.strokeStyle = '#d4c29a';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(0, -36);
  ctx.quadraticCurveTo(fx * 0.4, fy - 12, fx, fy);
  ctx.stroke();
  // Burning spark at fuse tip
  if (fuseProgress > 0 && fuseProgress < 1) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const r = 20 + Math.sin(t * 48) * 7;
    const g = ctx.createRadialGradient(fx, fy, 2, fx, fy, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, '#ffda55');
    g.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(fx, fy, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawBonkStars(ctx, cx, cy, t, alpha = 1) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 4; i++) {
    const ang = t * 5.5 + (i * Math.PI) / 2;
    const sx = cx + Math.cos(ang) * 68;
    const sy = cy + Math.sin(ang) * 20;
    const sc = 0.75 + 0.35 * Math.sin(ang);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(sc, sc);
    ctx.fillStyle = '#ffe152';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 === 0 ? 15 : 6;
      const a = (k * Math.PI) / 5 - Math.PI / 2;
      if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

// Real optical magnifying glass with live zoomed view of underlying plate!
function drawMagnifyingGlass(ctx, x, y, radius, angle, plateImg, plateW, plateH) {
  ctx.save();
  // Wooden handle with brass ferrule
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = '#6c3e20';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.roundRect(-14, radius + 10, 28, 170, 12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d4a23c';
  ctx.beginPath(); ctx.roundRect(-16, radius - 4, 32, 26, 4); ctx.fill(); ctx.stroke();
  ctx.restore();

  // Magnified optical interior
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.clip();
  if (plateImg) {
    const zoom = 1.65;
    ctx.translate(x, y);
    ctx.scale(zoom, zoom);
    ctx.translate(-x, -y);
    ctx.drawImage(plateImg, 0, 0, plateW, plateH);
  }
  ctx.restore();

  // Glass lens tint & specular crescent
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.clip();
  const lg = ctx.createRadialGradient(x - radius * 0.35, y - radius * 0.35, 6, x, y, radius);
  lg.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
  lg.addColorStop(0.55, 'rgba(210, 240, 255, 0.08)');
  lg.addColorStop(1, 'rgba(20, 45, 70, 0.24)');
  ctx.fillStyle = lg;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();

  // Gleaming brass bezel ring
  const rg = ctx.createLinearGradient(x - radius, y - radius, x + radius, y + radius);
  rg.addColorStop(0, '#f5d678');
  rg.addColorStop(0.5, '#c48d28');
  rg.addColorStop(1, '#7a5210');
  ctx.strokeStyle = rg;
  ctx.lineWidth = 18;
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(x, y, radius + 9, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, radius - 9, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// ============================================================================
// ANIMATED VINTAGE 1900s WHITE-AND-RED TOURING CAR (Drives, Brakes, Opens Door!)
// ============================================================================
function drawTouringCar(ctx, opts) {
  const {
    x, y, scale = 1,
    wheelAngle = 0,
    bounceY = 0,
    pitch = 0, // brake dive / acceleration tilt
    doorOpen = 0, // 0 = closed, 1 = swung open!
    headlightGlow = 0.6,
  } = opts;

  ctx.save();
  drawContactShadow(ctx, x, y + 12 * scale, 225 * scale, 36 * scale, 0.42);
  ctx.translate(x, y + bounceY * scale);
  ctx.rotate(pitch);
  ctx.scale(scale, scale);

  // Rear & Front Plush Red Leather Seats
  ctx.fillStyle = '#8e1e22';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.roundRect(-175, -138, 128, 72, 16); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#a8252a';
  ctx.beginPath(); ctx.roundRect(-62, -124, 68, 56, 12); ctx.fill(); ctx.stroke();
  // Folded black convertible top behind rear seat
  ctx.fillStyle = '#252224';
  ctx.beginPath(); ctx.roundRect(-205, -130, 56, 38, 10); ctx.fill(); ctx.stroke();

  // Main Cream-White Coach Body & Engine Hood
  const bodyG = ctx.createLinearGradient(0, -110, 0, -15);
  bodyG.addColorStop(0, '#fbf8ef');
  bodyG.addColorStop(0.6, '#ece5d5');
  bodyG.addColorStop(1, '#cfc5b2');
  ctx.fillStyle = bodyG;
  ctx.beginPath();
  ctx.moveTo(-195, -96);
  ctx.lineTo(28, -96);
  ctx.lineTo(36, -104);
  ctx.lineTo(175, -94);
  ctx.lineTo(182, -26);
  ctx.lineTo(-190, -26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crimson Red Trim & Fenders
  ctx.fillStyle = '#b82426';
  ctx.beginPath(); ctx.roundRect(-198, -36, 388, 22, 6); ctx.fill(); ctx.stroke();
  // Curved red wheel fenders
  ctx.beginPath();
  ctx.arc(-125, -24, 62, Math.PI * 1.05, Math.PI * 1.95);
  ctx.lineTo(-56, -24);
  ctx.arc(-125, -24, 46, Math.PI * 1.95, Math.PI * 1.05, true);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  ctx.beginPath();
  ctx.arc(125, -24, 62, Math.PI * 1.05, Math.PI * 1.95);
  ctx.lineTo(194, -24);
  ctx.arc(125, -24, 46, Math.PI * 1.95, Math.PI * 1.05, true);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Brass Radiator Grille & Glowing Headlight
  const brG = ctx.createLinearGradient(165, -104, 195, -26);
  brG.addColorStop(0, '#f5d472');
  brG.addColorStop(0.5, '#c7912a');
  brG.addColorStop(1, '#855a12');
  ctx.fillStyle = brG;
  ctx.beginPath(); ctx.roundRect(166, -104, 24, 78, 6); ctx.fill(); ctx.stroke();

  // Brass Windshield Frame + Glass
  ctx.strokeStyle = '#c89632';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(26, -98); ctx.lineTo(18, -162); ctx.lineTo(42, -162);
  ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(26, -98); ctx.lineTo(18, -162); ctx.stroke();

  // Swinging Side Door (pivots open when doorOpen > 0!)
  ctx.save();
  ctx.translate(-68, -94);
  const dScaleX = Math.max(0.28, 1 - doorOpen * 0.65);
  const dSkewY = doorOpen * 0.34;
  ctx.transform(dScaleX, dSkewY, 0, 1, 0, 0);
  ctx.fillStyle = '#f5f0e2';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(0, 0, 72, 62, 4); ctx.fill(); ctx.stroke();
  // Brass door handle
  ctx.fillStyle = '#d4a23c';
  ctx.beginPath(); ctx.roundRect(50, 12, 14, 7, 3); ctx.fill(); ctx.stroke();
  ctx.restore();

  // Brass Headlight
  ctx.fillStyle = '#d4a23c';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(188, -74, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff9d6';
  ctx.beginPath(); ctx.arc(193, -74, 10, 0, Math.PI * 2); ctx.fill();
  if (headlightGlow > 0.1) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const hg = ctx.createRadialGradient(198, -74, 2, 198, -74, 52);
    hg.addColorStop(0, `rgba(255,248,200,${0.55 * headlightGlow})`);
    hg.addColorStop(1, 'rgba(255,235,160,0)');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(198, -74, 52, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Rotating Spoked Vintage Wheels!
  for (const wx of [-125, 125]) {
    ctx.save();
    ctx.translate(wx, -12);
    ctx.rotate(wheelAngle);
    // Black rubber tire
    ctx.fillStyle = '#222124';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Cream rim
    ctx.fillStyle = '#ede5d2';
    ctx.beginPath(); ctx.arc(0, 0, 31, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // 8 wooden spokes
    ctx.strokeStyle = '#755332';
    ctx.lineWidth = 4.2;
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 29, Math.sin(a) * 29); ctx.stroke();
    }
    // Brass hubcap
    ctx.fillStyle = '#dba83e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

// ============================================================================
// CHARACTER 1: MINER JAMES (Shotgun / Pickaxe / Counter / Handshake / Sprint!)
// ============================================================================
function drawPlaidTorso(ctx, x, y, w, h, leanAngle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(leanAngle);
  ctx.beginPath();
  ctx.moveTo(-w * 0.44, -h * 0.48);
  ctx.quadraticCurveTo(0, -h * 0.54, w * 0.44, -h * 0.48);
  ctx.quadraticCurveTo(w * 0.54, 0, w * 0.48, h * 0.46);
  ctx.quadraticCurveTo(0, h * 0.55, -w * 0.48, h * 0.46);
  ctx.quadraticCurveTo(-w * 0.54, 0, -w * 0.44, -h * 0.48);
  ctx.closePath();

  const g = ctx.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
  g.addColorStop(0, '#a32820');
  g.addColorStop(0.55, '#d63b2d');
  g.addColorStop(1, '#e04e3a');
  ctx.fillStyle = g;
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(20, 12, 12, 0.52)';
  const stepX = w * 0.22, stepY = h * 0.22;
  for (let px = -w; px < w; px += stepX) ctx.fillRect(px, -h, stepX * 0.38, h * 2);
  for (let py = -h; py < h; py += stepY) ctx.fillRect(-w, py, w * 2, stepY * 0.35);
  ctx.fillStyle = '#c23125';
  ctx.fillRect(w * 0.04, -h * 0.52, w * 0.14, h * 1.05);
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  ctx.strokeRect(w * 0.04, -h * 0.52, w * 0.14, h * 1.05);
  for (const sx of [-w * 0.24, w * 0.22]) {
    ctx.fillStyle = '#7c4c2c';
    ctx.fillRect(sx - 6, -h * 0.52, 12, h * 0.96);
    ctx.strokeRect(sx - 6, -h * 0.52, 12, h * 0.96);
    ctx.fillStyle = '#d9b55c';
    ctx.fillRect(sx - 7, h * 0.34, 14, 10);
    ctx.strokeRect(sx - 7, h * 0.34, 14, 10);
  }
  ctx.fillStyle = '#1b1817';
  ctx.fillRect(-w * 0.55, h * 0.42, w * 1.1, h * 0.14);
  ctx.restore();

  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}

function drawMinerHat(ctx, cx, cy, r, tilt = -0.1, headlampGlow = 1.0, beamAngle = -0.18) {
  ctx.save();
  ctx.translate(cx, cy - r * 0.58);
  ctx.rotate(tilt);

  if (headlampGlow > 0.05) {
    ctx.save();
    ctx.translate(r * 0.62, -r * 0.18);
    ctx.rotate(beamAngle);
    ctx.globalCompositeOperation = 'screen';
    const coneLen = r * 4.8;
    const coneG = ctx.createLinearGradient(0, 0, coneLen, 0);
    coneG.addColorStop(0, `rgba(255, 245, 195, ${0.58 * headlampGlow})`);
    coneG.addColorStop(0.45, `rgba(255, 222, 140, ${0.24 * headlampGlow})`);
    coneG.addColorStop(1, 'rgba(255, 200, 110, 0)');
    ctx.fillStyle = coneG;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.16);
    ctx.lineTo(coneLen, -r * 1.35);
    ctx.lineTo(coneLen, r * 1.15);
    ctx.lineTo(0, r * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const brimG = ctx.createLinearGradient(-r * 1.4, 0, r * 1.4, 0);
  brimG.addColorStop(0, '#6a472b');
  brimG.addColorStop(0.5, '#9d7047');
  brimG.addColorStop(1, '#b88656');
  ctx.fillStyle = brimG;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-r * 1.42, r * 0.25);
  ctx.quadraticCurveTo(0, -r * 0.18, r * 1.48, r * 0.12);
  ctx.quadraticCurveTo(r * 1.25, r * 0.42, 0, r * 0.34);
  ctx.quadraticCurveTo(-r * 1.25, r * 0.48, -r * 1.42, r * 0.25);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  const crownG = ctx.createLinearGradient(-r * 0.9, -r * 0.9, r * 0.8, r * 0.1);
  crownG.addColorStop(0, '#7b5334');
  crownG.addColorStop(0.5, '#a87a4f');
  crownG.addColorStop(1, '#c49464');
  ctx.fillStyle = crownG;
  ctx.beginPath();
  ctx.moveTo(-r * 0.92, r * 0.12);
  ctx.quadraticCurveTo(-r * 0.85, -r * 0.82, -r * 0.22, -r * 0.72);
  ctx.quadraticCurveTo(r * 0.12, -r * 0.92, r * 0.62, -r * 0.65);
  ctx.quadraticCurveTo(r * 0.92, -r * 0.42, r * 0.88, r * 0.08);
  ctx.quadraticCurveTo(0, -r * 0.06, -r * 0.92, r * 0.12);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  ctx.fillStyle = '#4e311d';
  ctx.beginPath();
  ctx.moveTo(-r * 0.9, -r * 0.08);
  ctx.quadraticCurveTo(0, -r * 0.26, r * 0.88, -r * 0.12);
  ctx.lineTo(r * 0.88, r * 0.08);
  ctx.quadraticCurveTo(0, -r * 0.06, -r * 0.92, r * 0.12);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  const lx = r * 0.52, ly = -r * 0.22;
  ctx.fillStyle = '#8b6837';
  ctx.beginPath(); ctx.ellipse(lx - 6, ly, r * 0.24, r * 0.28, -0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const lensG = ctx.createRadialGradient(lx + 4, ly - 3, 2, lx + 4, ly, r * 0.24);
  lensG.addColorStop(0, '#ffffff');
  lensG.addColorStop(0.55, '#fff4b8');
  lensG.addColorStop(1, '#e6ae44');
  ctx.fillStyle = lensG;
  ctx.beginPath(); ctx.ellipse(lx + 6, ly, r * 0.18, r * 0.23, -0.15, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3.5; ctx.stroke();
  ctx.restore();
}

function drawShotgun(ctx, x, y, angle, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#7a4526'; ctx.strokeStyle = INK; ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.moveTo(-120, 20); ctx.lineTo(-32, -2); ctx.lineTo(-22, 16); ctx.lineTo(-112, 46); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#828a91';
  ctx.beginPath(); ctx.roundRect(-34, -8, 62, 24, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#6c3b20';
  ctx.beginPath(); ctx.roundRect(26, 2, 76, 16, 4); ctx.fill(); ctx.stroke();
  const bG = ctx.createLinearGradient(0, -14, 0, 6);
  bG.addColorStop(0, '#bcc4cc'); bG.addColorStop(0.5, '#727a82'); bG.addColorStop(1, '#484e54');
  ctx.fillStyle = bG;
  ctx.beginPath(); ctx.roundRect(22, -13, 198, 12, 3); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(22, -3, 175, 10, 3); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawPickaxe(ctx, x, y, angle, scale = 1, smear = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  if (Math.abs(smear) > 0.15) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.45, Math.abs(smear) * 0.4);
    ctx.strokeStyle = '#ffdf9e';
    ctx.lineWidth = 14; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, 175, -Math.PI * 0.65, -Math.PI * 0.25); ctx.stroke();
    ctx.restore();
  }
  const hG = ctx.createLinearGradient(-8, 0, 8, 0);
  hG.addColorStop(0, '#6a4122'); hG.addColorStop(0.5, '#9d6a3e'); hG.addColorStop(1, '#583318');
  ctx.fillStyle = hG; ctx.strokeStyle = INK; ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.roundRect(-8, -172, 16, 210, 5); ctx.fill(); ctx.stroke();
  const mG = ctx.createLinearGradient(-85, -180, 85, -140);
  mG.addColorStop(0, '#6a727a'); mG.addColorStop(0.45, '#c6ced6'); mG.addColorStop(1, '#5d656d');
  ctx.fillStyle = mG;
  ctx.beginPath();
  ctx.moveTo(-98, -126); ctx.quadraticCurveTo(-36, -184, 0, -178); ctx.quadraticCurveTo(42, -184, 102, -134);
  ctx.quadraticCurveTo(44, -158, 0, -152); ctx.quadraticCurveTo(-40, -158, -98, -126);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4c535a';
  ctx.beginPath(); ctx.roundRect(-14, -176, 28, 24, 4); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawMinerJames(ctx, opts) {
  const {
    x, y, scale = 1, flipX = 1,
    lean = 0, recoilX = 0, dipY = 0,
    headTilt = 0,
    expression = 'determined', // 'determined'|'squint'|'grit'|'smirk'|'tired'|'happy'
    blink = 0, sweat = 0,
    mode = 'shotgun', // 'shotgun'|'pickaxe'|'shop'|'handshake'|'run'
    gunAngle = -0.22,
    pickSwing = -0.8, pickSmear = 0,
    headlampBeam = -0.18, headlampGlow = 1.0,
    runPhase = 0,
    handProgress = 0,
  } = opts;

  ctx.save();
  drawContactShadow(ctx, x, y + 6 * scale, 108 * scale, 22 * scale, 0.42);
  const runBob = mode === 'run' ? Math.abs(Math.sin(runPhase)) * 18 : 0;
  ctx.translate(x + recoilX * scale, y - runBob * scale);
  ctx.scale(scale * flipX, scale);

  const hipY = -148 + dipY;
  const torsoY = -205 + dipY;
  const headX = 12 + lean * 36;
  const headY = -305 + dipY;

  // Legs: either action stance OR full articulated sprint cycle!
  if (mode === 'run') {
    const s = Math.sin(runPhase);
    const c = Math.cos(runPhase);
    drawLimb(ctx, -12, hipY, -12 + s * 42, hipY + 56, -s * 84, -10 - Math.max(0, c) * 34, 14);
    drawLimb(ctx, 16, hipY, 16 - s * 42, hipY + 56, s * 84, -10 - Math.max(0, -c) * 34, 14);
    drawShoe(ctx, -s * 84, -10 - Math.max(0, c) * 34, 1, 1.0);
    drawShoe(ctx, s * 84, -10 - Math.max(0, -c) * 34, 1, 1.0);
  } else {
    const footLX = -92 - recoilX * 0.25;
    const footRX = 88 - recoilX * 0.25;
    drawLimb(ctx, -18, hipY, -58, hipY + 70, footLX, -4, 14);
    drawLimb(ctx, 20, hipY, 64, hipY + 65, footRX, -8, 14);
    drawShoe(ctx, footLX, -4, -0.35, 1.0);
    drawShoe(ctx, footRX, -8, 1.0, 1.05);
  }

  drawPlaidTorso(ctx, lean * 18, torsoY, 84, 118, lean * 0.28);

  const headR = 64;
  drawShadedHead(ctx, headX, headY, headR, 1, 'rgba(255, 195, 110, 0.28)');

  ctx.save();
  ctx.translate(headX + 18, headY + 4);
  ctx.rotate(headTilt);
  const eyeOpen = Math.max(0.08, 1 - blink);
  if (expression === 'determined' || expression === 'squint') {
    const sq = expression === 'squint' ? 0.45 : 1.0;
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(-18, -4, 7.5, 11 * eyeOpen * sq, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(22, -6, 7.5, 11 * eyeOpen, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-34, -22); ctx.lineTo(-4, -14); ctx.moveTo(6, -15); ctx.lineTo(34, -26); ctx.stroke();
  } else if (expression === 'grit') {
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(-14, -10, 7, 10 * eyeOpen, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(20, -14, 7, 10 * eyeOpen, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-30, -26); ctx.lineTo(-2, -16); ctx.moveTo(6, -18); ctx.lineTo(32, -30); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.roundRect(-16, 12, 42, 20, 8); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-16, 22); ctx.lineTo(26, 22); ctx.moveTo(-2, 12); ctx.lineTo(-2, 32); ctx.moveTo(12, 12); ctx.lineTo(12, 32); ctx.stroke();
  } else if (expression === 'smirk' || expression === 'happy') {
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(-16, -6, 7, 10 * eyeOpen, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(22, -8, 7, 10 * eyeOpen, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-30, -22); ctx.quadraticCurveTo(-16, -28, -4, -21);
    ctx.moveTo(8, -22); ctx.quadraticCurveTo(22, -29, 34, -22);
    ctx.stroke();
    if (expression === 'happy') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(8, 14, 22, 0.05 * Math.PI, 0.95 * Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(-10, 20); ctx.quadraticCurveTo(10, 28, 28, 14); ctx.stroke();
    }
  } else if (expression === 'tired') {
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(-14, -4, 6.5, 5.5 * eyeOpen, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(20, -6, 6.5, 5.5 * eyeOpen, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-28, -14); ctx.lineTo(-2, -10);
    ctx.moveTo(8, -12); ctx.lineTo(32, -16);
    ctx.moveTo(-6, 22); ctx.quadraticCurveTo(8, 16, 22, 22);
    ctx.stroke();
  }
  if (sweat > 0.05) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, sweat);
    const sy = -10 + (1 - sweat) * 28;
    ctx.fillStyle = '#dff2ff'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-46, sy - 14); ctx.quadraticCurveTo(-56, sy + 4, -46, sy + 12); ctx.quadraticCurveTo(-36, sy + 4, -46, sy - 14); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  drawMinerHat(ctx, headX, headY, headR, -0.14 + headTilt, headlampGlow, headlampBeam);

  const shX = lean * 18, shY = torsoY - 34;
  if (mode === 'shotgun') {
    const gunX = shX + 78, gunY = shY + 12;
    drawLimb(ctx, shX + 18, shY, shX + 82, shY + 46, gunX + 62, gunY - 4, 13);
    drawShotgun(ctx, gunX, gunY, gunAngle, 1.02);
    drawLimb(ctx, shX - 24, shY + 2, shX - 6, shY + 54, gunX - 18, gunY + 14, 13);
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(gunX - 18, gunY + 14, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(gunX + 62, gunY - 4, 10, 0, Math.PI * 2); ctx.fill();
  } else if (mode === 'pickaxe') {
    const handAngle = -1.28 + (pickSwing + 1) * 0.64;
    const handX = shX + 44 + Math.cos(handAngle) * 112;
    const handY = shY - 22 + Math.sin(handAngle) * 106;
    const pickRot = handAngle + 1.15;
    drawLimb(ctx, shX + 18, shY, shX + 74, shY - 22, handX - 8, handY - 10, 13);
    drawPickaxe(ctx, handX, handY, pickRot, 0.98, pickSmear);
    drawLimb(ctx, shX - 10, shY + 4, shX + 54, shY + 10, handX + 10, handY + 10, 13);
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(handX - 8, handY - 10, 9.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(handX + 10, handY + 10, 9.5, 0, Math.PI * 2); ctx.fill();
  } else if (mode === 'shop') {
    // Reaching out to place $100 bill onto counter!
    const hx = shX + 95 + handProgress * 45;
    const hy = shY + 24 + handProgress * 28;
    drawLimb(ctx, shX - 16, shY + 6, shX - 42, shY + 54, shX - 12, shY + 86, 13);
    drawLimb(ctx, shX + 20, shY, shX + 68, shY + 34, hx, hy, 13);
    drawHundredBill(ctx, hx + 24, hy + 4, 0.95, -0.18 + handProgress * 0.25);
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(hx, hy, 10, 0, Math.PI * 2); ctx.fill();
  } else if (mode === 'handshake') {
    // Extending right hand for deal handshake & holding money sack in left!
    const shakeY = Math.sin(handProgress * 18) * 10;
    drawLimb(ctx, shX - 20, shY + 4, shX - 58, shY + 44, shX - 44, shY + 82, 13);
    drawMoneySack(ctx, shX - 46, shY + 114, 0.9, 0.12);
    drawLimb(ctx, shX + 22, shY, shX + 68, shY + 32, shX + 112, shY + 14 + shakeY, 13);
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(shX + 112, shY + 14 + shakeY, 10, 0, Math.PI * 2); ctx.fill();
  } else if (mode === 'run') {
    // Sprinting away with bulging money sack slung over shoulder!
    const armSw = Math.sin(runPhase) * 32;
    drawLimb(ctx, shX + 18, shY, shX + 54 + armSw * 0.5, shY + 28, shX + 82 + armSw, shY - 8, 13);
    drawLimb(ctx, shX - 16, shY + 2, shX - 42, shY - 12, shX - 24, shY - 46, 13);
    drawMoneySack(ctx, shX - 58, shY - 58, 1.05, -0.42);
  }
  ctx.restore();
}

// ============================================================================
// CHARACTER 2: SKEPTICAL BUDDY (Seated / Lip-Sync Talking / Sprinting with Cash!)
// ============================================================================
function drawBuddy(ctx, opts) {
  const {
    x, y, scale = 1, flipX = 1,
    mode = 'sit', // 'sit' | 'run'
    breath = 0, headTilt = 0.04,
    eyeShiftX = 0, browRaise = 0,
    blink = 0, shrug = 0, chinTap = 0,
    talk = 0, runPhase = 0,
  } = opts;

  ctx.save();
  const shadowY = mode === 'run' ? 6 : 112;
  drawContactShadow(ctx, x + (mode === 'run' ? 0 : 55 * scale), y + shadowY * scale, 100 * scale, 22 * scale, 0.38);

  const runBob = mode === 'run' ? Math.abs(Math.sin(runPhase)) * 18 : 0;
  ctx.translate(x, y - runBob * scale);
  ctx.scale(scale * flipX, scale);

  const torsoX = mode === 'run' ? 0 : -38;
  const torsoY = mode === 'run' ? -198 : (-74 + breath * 5);
  const headX = mode === 'run' ? 14 : (16 + shrug * -8);
  const headY = mode === 'run' ? -302 : (-194 + breath * 6 - shrug * 6);

  // Legs
  if (mode === 'run') {
    const s = Math.sin(runPhase), c = Math.cos(runPhase);
    drawLimb(ctx, -14, -142, -14 + s * 42, -84, -s * 82, -8 - Math.max(0, c) * 32, 15);
    drawLimb(ctx, 18, -142, 18 - s * 42, -84, s * 82, -8 - Math.max(0, -c) * 32, 15);
    drawShoe(ctx, -s * 82, -8 - Math.max(0, c) * 32, 1, 1.0);
    drawShoe(ctx, s * 82, -8 - Math.max(0, -c) * 32, 1, 1.0);
  } else {
    drawLimb(ctx, torsoX + 24, -14, torsoX + 124, -22, 134, 92, 17);
    drawShoe(ctx, 134, 92, 1, 1.35);
    drawLimb(ctx, torsoX - 18, -8, torsoX + 64, -12, 42, 128, 17);
    drawShoe(ctx, 42, 128, 1, 1.35);
  }

  // Teal Hoodie
  ctx.save();
  ctx.translate(torsoX, torsoY);
  if (mode === 'run') ctx.rotate(0.18);
  ctx.fillStyle = '#257071'; ctx.strokeStyle = INK; ctx.lineWidth = 5.5;
  ctx.beginPath(); ctx.ellipse(-42, -62, 34, 44, -0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const hG = ctx.createLinearGradient(-72, -60, 72, 60);
  hG.addColorStop(0, '#2a7b7d'); hG.addColorStop(0.55, '#3b9a9c'); hG.addColorStop(1, '#2d8285');
  ctx.fillStyle = hG;
  ctx.beginPath();
  ctx.moveTo(-58, -68); ctx.quadraticCurveTo(10, -84, 62, -54);
  ctx.quadraticCurveTo(78, 12, 64, 64); ctx.quadraticCurveTo(0, 82, -68, 60);
  ctx.quadraticCurveTo(-84, 8, -58, -68); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#e5b83c'; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(16, -42); ctx.quadraticCurveTo(18, -12, 16, 16);
  ctx.moveTo(36, -40); ctx.quadraticCurveTo(38, -10, 40, 18); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.restore();

  // Arms
  if (mode === 'run') {
    const sw = Math.sin(runPhase) * 34;
    drawLimb(ctx, 22, torsoY - 26, 62 + sw * 0.4, torsoY + 18, 94 + sw, torsoY - 12, 14);
    drawLimb(ctx, -20, torsoY - 22, -46, torsoY + 24, -22, torsoY + 62, 14);
    drawMoneySack(ctx, -38, torsoY + 86, 0.95, 0.25);
  } else {
    const rShX = torsoX + 54, rShY = torsoY - 22;
    if (shrug < 0.5) {
      const k = shrug * 2;
      const elbowX = 112 * (1 - k) + 126 * k;
      const elbowY = -18 * (1 - k) + -45 * k;
      const handX = headX + 66 * (1 - k) + 122 * k;
      const handY = headY + 62 + chinTap * 4 * (1 - k) - 45 * k;
      drawLimb(ctx, rShX, rShY, elbowX, elbowY, handX, handY, 15);
      ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(handX, handY, 15, 11, -0.4, 0, Math.PI * 2); ctx.fill();
    } else {
      const k = (shrug - 0.5) * 2;
      drawLimb(ctx, rShX, rShY, 128, -42 - k * 14, 156, -86 - k * 24, 15);
      ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(156, -86 - k * 24, 14, 9, -0.3, 0, Math.PI * 2); ctx.fill();
    }
    drawLimb(ctx, torsoX - 32, torsoY - 12, torsoX - 24, torsoY + 62 - shrug * 34, 48 - shrug * 30, torsoY + 86 - shrug * 78, 15);
  }

  const headR = mode === 'run' ? 66 : 88;
  drawShadedHead(ctx, headX, headY, headR, 1, 'rgba(255, 200, 120, 0.25)');

  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(headTilt);
  // Spiky black bangs
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(-headR * 0.94, -headR * 0.16);
  ctx.quadraticCurveTo(-headR * 0.96, -headR * 0.72, 0, -headR * 0.98);
  ctx.quadraticCurveTo(headR * 0.88, -headR * 0.82, headR * 0.98, -headR * 0.34);
  ctx.lineTo(headR * 1.15, -headR * 0.16); ctx.lineTo(headR * 0.85, -headR * 0.24);
  ctx.lineTo(headR * 0.74, -headR * 0.08); ctx.lineTo(headR * 0.52, -headR * 0.36);
  ctx.lineTo(headR * 0.28, -headR * 0.28); ctx.lineTo(headR * 0.14, -headR * 0.48);
  ctx.lineTo(-headR * 0.12, -headR * 0.34); ctx.lineTo(-headR * 0.42, -headR * 0.52);
  ctx.lineTo(-headR * 0.65, -headR * 0.16); ctx.lineTo(-headR * 0.84, -headR * 0.04);
  ctx.closePath(); ctx.fill();

  const sc = headR / 88;
  const eOpen = Math.max(0.06, 1 - blink);
  for (const [ex, ey, er] of [[-12 * sc, -4 * sc, 18 * sc], [46 * sc, 2 * sc, 17 * sc]]) {
    ctx.save();
    ctx.translate(ex, ey);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = 4.2 * sc;
    ctx.beginPath(); ctx.ellipse(0, 0, er, er * 0.78 * eOpen, 0.12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (eOpen > 0.25) {
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc((3 + eyeShiftX * 7) * sc, 2 * sc, 6.2 * sc, 0, Math.PI * 2); ctx.fill();
    }
    const lidY = -er * (0.12 + browRaise * 0.25);
    ctx.fillStyle = '#f2efea';
    ctx.beginPath();
    ctx.ellipse(0, 0, er + 1, er * 0.82 * eOpen, 0.12, Math.PI, Math.PI * 2);
    ctx.lineTo(er + 2, lidY); ctx.lineTo(-er - 2, lidY); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 4.5 * sc;
    ctx.beginPath(); ctx.moveTo(-er - 3, lidY - 2); ctx.lineTo(er + 3, lidY + 3); ctx.stroke();
    ctx.restore();
  }

  // Eyebrows
  ctx.strokeStyle = INK; ctx.lineWidth = 6 * sc; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-40 * sc, (-28 - browRaise * 6) * sc); ctx.lineTo(14 * sc, (-18 - browRaise * 3) * sc);
  ctx.moveTo(28 * sc, (-22 - browRaise * 8) * sc); ctx.quadraticCurveTo(48 * sc, (-34 - browRaise * 10) * sc, 68 * sc, (-20 - browRaise * 5) * sc);
  ctx.stroke();

  // Mouth (Lip-Sync talking OR curved wry frown OR grin when running!)
  if (talk > 0.08) {
    drawTalkMouth(ctx, 14 * sc, 42 * sc, talk, 20 * sc);
  } else if (mode === 'run') {
    ctx.fillStyle = '#ffffff'; ctx.lineWidth = 4 * sc;
    ctx.beginPath(); ctx.arc(14 * sc, 34 * sc, 20 * sc, 0.08 * Math.PI, 0.92 * Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.lineWidth = 5 * sc;
    ctx.beginPath();
    ctx.moveTo(-26 * sc, 40 * sc);
    ctx.quadraticCurveTo(10 * sc, (32 + shrug * 10) * sc, 36 * sc, (46 - shrug * 8) * sc);
    ctx.stroke();
  }

  // Yellow Ribbed Beanie
  const bG = ctx.createLinearGradient(-headR, -headR * 1.4, headR, -headR * 0.3);
  bG.addColorStop(0, '#c78c20'); bG.addColorStop(0.5, '#f0bb33'); bG.addColorStop(1, '#f8ce4c');
  ctx.fillStyle = bG; ctx.strokeStyle = INK; ctx.lineWidth = 5.2 * sc;
  ctx.beginPath();
  ctx.moveTo(-headR * 0.96, -headR * 0.38);
  ctx.quadraticCurveTo(-headR * 0.88, -headR * 1.52, -headR * 0.05, -headR * 1.48);
  ctx.quadraticCurveTo(headR * 0.78, -headR * 1.42, headR * 0.88, -headR * 0.62);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 2.8 * sc;
  for (const rx of [-0.55, -0.22, 0.14, 0.48]) {
    ctx.beginPath(); ctx.moveTo(headR * rx, -headR * 1.42);
    ctx.quadraticCurveTo(headR * rx * 1.08, -headR * 0.95, headR * rx * 1.12, -headR * 0.56); ctx.stroke();
  }
  ctx.lineWidth = 5.2 * sc;
  ctx.beginPath();
  ctx.moveTo(-headR * 1.04, -headR * 0.22);
  ctx.quadraticCurveTo(-headR * 0.1, -headR * 0.82, headR * 0.96, -headR * 0.58);
  ctx.lineTo(headR * 0.92, -headR * 0.84);
  ctx.quadraticCurveTo(-headR * 0.12, -headR * 1.12, -headR * 1.02, -headR * 0.52);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
}

// ============================================================================
// CHARACTER 3: RICH MAN (Walk / Bonk / Excited / Arguing / Handshake / Awe!)
// ============================================================================
function drawRichMan(ctx, opts) {
  const {
    x, y, scale = 1, flipX = 1,
    walkPhase = 0, walkAmp = 0,
    pose = 'hips', // 'hips'|'wave'|'bonk'|'excited'|'argue'|'handshake'|'awe'|'crouch'
    expression = 'smug', // 'smug'|'happy'|'pain'|'shock'|'argue'|'awe'
    talk = 0, blink = 0,
    hatPop = 0, // 0 = normal, >0 = hat flies up in air on beam bonk!
    bonkTime = 0,
    shakePhase = 0,
  } = opts;

  ctx.save();
  drawContactShadow(ctx, x + 8 * scale, y + 4 * scale, 68 * scale, 15 * scale, 0.34);

  const bob = Math.abs(Math.sin(walkPhase)) * 9 * walkAmp;
  const sway = Math.sin(walkPhase) * 0.055 * walkAmp;
  const crouchDrop = pose === 'crouch' ? 48 : 0;
  ctx.translate(x, y - bob * scale + crouchDrop * scale);
  ctx.scale(scale * flipX, scale);

  const stride = Math.sin(walkPhase) * walkAmp;
  const hipY = -126;
  const torsoY = -182;
  const headX = 2 + sway * 24 + (pose === 'bonk' ? -12 : 0);
  const headY = -272 + (pose === 'bonk' ? 14 : 0);

  const drawTrouserLeg = (hipX, footX, footY, shade) => {
    ctx.save();
    ctx.fillStyle = shade; ctx.strokeStyle = INK; ctx.lineWidth = 4.5; ctx.lineJoin = 'round';
    const dx = footX - hipX, dy = footY - hipY, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    ctx.beginPath();
    ctx.moveTo(hipX - nx * 13, hipY - ny * 13);
    ctx.lineTo(footX - nx * 8, footY - ny * 8);
    ctx.lineTo(footX + nx * 8, footY + ny * 8);
    ctx.lineTo(hipX + nx * 13, hipY + ny * 13);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    drawShoe(ctx, footX, footY, 1, 0.92);
    ctx.restore();
  };

  const f1X = stride * 52, f1Y = -4 - Math.max(0, Math.cos(walkPhase)) * 12 * walkAmp;
  const f2X = -stride * 52, f2Y = -4 - Math.max(0, -Math.cos(walkPhase)) * 12 * walkAmp;
  drawTrouserLeg(8, f2X, f2Y, '#e5e3df');
  drawTrouserLeg(-8, f1X, f1Y, '#f8f7f4');

  // Back arm
  ctx.save();
  ctx.strokeStyle = INK; ctx.lineWidth = 4.5; ctx.fillStyle = '#f0eeea';
  if (pose === 'wave' || pose === 'excited' || pose === 'argue') {
    const wy = pose === 'excited' ? torsoY - 102 : torsoY - 84;
    const wx = pose === 'argue' ? 92 + Math.sin(shakePhase * 12) * 14 : 96;
    ctx.beginPath(); ctx.moveTo(22, torsoY - 34); ctx.lineTo(wx, wy); ctx.lineTo(wx + 12, wy + 12); ctx.lineTo(26, torsoY - 14); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(wx + 6, wy + 4, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (pose === 'handshake') {
    const sy = Math.sin(shakePhase * 18) * 10;
    ctx.beginPath(); ctx.moveTo(24, torsoY - 30); ctx.lineTo(106, torsoY + 2 + sy); ctx.lineTo(104, torsoY + 18 + sy); ctx.lineTo(22, torsoY - 10); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (pose === 'bonk' || pose === 'awe') {
    // Hand up to head/cheek!
    ctx.beginPath(); ctx.moveTo(22, torsoY - 32); ctx.lineTo(66, headY + 20); ctx.lineTo(52, headY + 32); ctx.lineTo(18, torsoY - 12); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(26, torsoY - 34); ctx.lineTo(68, torsoY - 4); ctx.lineTo(42, torsoY + 34); ctx.lineTo(28, torsoY + 24); ctx.lineTo(48, torsoY - 2); ctx.lineTo(18, torsoY - 18); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();

  // Crisp white double-breasted jacket
  ctx.save();
  ctx.translate(0, torsoY);
  ctx.rotate(sway - 0.06 + (pose === 'bonk' ? -0.18 : 0));
  const sG = ctx.createLinearGradient(-44, -44, 46, 52);
  sG.addColorStop(0, '#eae8e4'); sG.addColorStop(0.5, '#ffffff'); sG.addColorStop(1, '#f0eee9');
  ctx.fillStyle = sG; ctx.strokeStyle = INK; ctx.lineWidth = 4.8;
  ctx.beginPath(); ctx.moveTo(-36, -46); ctx.lineTo(36, -46); ctx.lineTo(42, 48); ctx.quadraticCurveTo(0, 62, -38, 48); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1b191b';
  ctx.beginPath(); ctx.moveTo(0, -44); ctx.lineTo(10, -44); ctx.lineTo(16, -6); ctx.lineTo(6, 4); ctx.lineTo(-2, -10); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.moveTo(-22, -46); ctx.lineTo(4, -2); ctx.lineTo(24, -46); ctx.stroke();
  ctx.fillStyle = INK;
  for (const [bx, by] of [[2, 14], [20, 12], [2, 32], [20, 30]]) { ctx.beginPath(); ctx.arc(bx, by, 3.2, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#c8242b';
  ctx.beginPath(); ctx.arc(24, -18, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 2.2; ctx.stroke();
  ctx.restore();

  // Front arm
  ctx.save();
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = 4.6;
  if (pose === 'bonk' || pose === 'awe') {
    // Grabbing forehead or cheek in shock!
    ctx.beginPath(); ctx.moveTo(-24, torsoY - 30); ctx.lineTo(-62, headY + 12); ctx.lineTo(-42, headY + 26); ctx.lineTo(-14, torsoY - 10); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (pose === 'excited' || pose === 'argue') {
    const wy = pose === 'excited' ? torsoY - 96 : torsoY - 78;
    ctx.beginPath(); ctx.moveTo(-24, torsoY - 30); ctx.lineTo(-86, wy); ctx.lineTo(-74, wy + 14); ctx.lineTo(-16, torsoY - 12); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-28, torsoY - 32); ctx.lineTo(-76, torsoY + 2); ctx.lineTo(-32, torsoY + 38); ctx.lineTo(-18, torsoY + 26); ctx.lineTo(-52, torsoY + 2); ctx.lineTo(-18, torsoY - 14); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();

  // Head
  const headR = 54;
  drawShadedHead(ctx, headX, headY, headR, 1, 'rgba(255, 245, 220, 0.22)');

  ctx.save();
  ctx.translate(headX + 14, headY + 2);
  ctx.strokeStyle = INK; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
  if (expression === 'pain') {
    // Wincing >< eyes!
    ctx.beginPath();
    ctx.moveTo(-22, -16); ctx.lineTo(-8, -10); ctx.lineTo(-22, -4);
    ctx.moveTo(22, -18); ctx.lineTo(8, -12); ctx.lineTo(22, -6);
    ctx.stroke();
  } else if (expression === 'awe' || expression === 'shock') {
    // HUGE wide-open astonished eyes!
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-14, -12, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(16, -14, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(-12, -12, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(18, -14, 4.5, 0, Math.PI * 2); ctx.fill();
  } else if (expression === 'smug' || blink > 0.5) {
    ctx.beginPath(); ctx.arc(-14, -10, 7, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(14, -13, 7, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  } else {
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(-14, -10, 5.5, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(14, -13, 5.5, 8, 0, 0, Math.PI * 2); ctx.fill();
    if (expression === 'argue') {
      ctx.beginPath(); ctx.moveTo(-26, -24); ctx.lineTo(-4, -18); ctx.moveTo(6, -19); ctx.lineTo(26, -27); ctx.stroke();
    }
  }

  // Talking or jaw-drop awe mouth below mustache!
  if (talk > 0.08 || expression === 'awe' || expression === 'pain') {
    drawTalkMouth(ctx, 4, 24, expression === 'awe' ? 0.95 : Math.max(talk, 0.65), 14);
  }

  // Thick black handlebar mustache
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(4, 0); ctx.quadraticCurveTo(-18, -4, -34, 14); ctx.quadraticCurveTo(-40, 22, -26, 22);
  ctx.quadraticCurveTo(-12, 16, 4, 10); ctx.quadraticCurveTo(18, 12, 32, 6);
  ctx.quadraticCurveTo(44, 0, 38, -10); ctx.quadraticCurveTo(26, 2, 4, 0); ctx.closePath(); ctx.fill();
  ctx.restore();

  // Tilted white top hat (pops into the air on beam bonk!)
  ctx.save();
  ctx.translate(headX - 8 - hatPop * 24, headY - headR * 0.72 - hatPop * 72);
  ctx.rotate(-0.32 + sway * 0.8 - hatPop * 0.75);
  ctx.fillStyle = '#f8f7f4'; ctx.strokeStyle = INK; ctx.lineWidth = 4.6;
  ctx.beginPath(); ctx.ellipse(0, 6, 56, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-34, 2); ctx.lineTo(-40, -64); ctx.quadraticCurveTo(0, -76, 40, -64); ctx.lineTo(34, 2); ctx.quadraticCurveTo(0, 10, -34, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1b181c';
  ctx.beginPath(); ctx.moveTo(-35, -14); ctx.quadraticCurveTo(0, -6, 35, -14); ctx.lineTo(34, 2); ctx.quadraticCurveTo(0, 10, -34, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();

  if (pose === 'bonk' && bonkTime > 0) {
    drawBonkStars(ctx, headX, headY - 68, bonkTime, Math.max(0, 1 - bonkTime * 0.35));
  }
  ctx.restore();
}

// ============================================================================
// CHARACTER 4: MINING EXPERT (Tweed Vest, Wire Spectacles, Goatee, Magnifier!)
// ============================================================================
function drawMiningExpert(ctx, opts) {
  const {
    x, y, scale = 1, flipX = 1,
    walkPhase = 0, walkAmp = 0,
    pose = 'inspect', // 'walk'|'inspect'|'point'|'facepalm'
    talk = 0, blink = 0,
    browFurrow = 0.5,
  } = opts;

  ctx.save();
  drawContactShadow(ctx, x, y + 4 * scale, 64 * scale, 15 * scale, 0.38);
  const bob = Math.abs(Math.sin(walkPhase)) * 7 * walkAmp;
  ctx.translate(x, y - bob * scale);
  ctx.scale(scale * flipX, scale);

  const stride = Math.sin(walkPhase) * walkAmp;
  const hipY = -134, torsoY = -190, headX = 6, headY = -286;

  // Dark charcoal trousers
  drawLimb(ctx, -12, hipY, -12 + stride * 28, hipY + 62, -stride * 48, -6, 15);
  drawLimb(ctx, 14, hipY, 14 - stride * 28, hipY + 62, stride * 48, -6, 15);
  drawShoe(ctx, -stride * 48, -6, 1, 0.95);
  drawShoe(ctx, stride * 48, -6, 1, 0.95);

  // Cream dress shirt + brown tweed vest + dark tie
  ctx.save();
  ctx.translate(0, torsoY);
  const vG = ctx.createLinearGradient(-40, -45, 42, 50);
  vG.addColorStop(0, '#6a4e37'); vG.addColorStop(0.55, '#8a6849'); vG.addColorStop(1, '#5c422c');
  ctx.fillStyle = vG; ctx.strokeStyle = INK; ctx.lineWidth = 4.6;
  ctx.beginPath(); ctx.moveTo(-36, -46); ctx.lineTo(36, -46); ctx.lineTo(40, 50); ctx.quadraticCurveTo(0, 60, -38, 50); ctx.closePath(); ctx.fill(); ctx.stroke();
  // White shirt V-neck & tie
  ctx.fillStyle = '#f5f2ea';
  ctx.beginPath(); ctx.moveTo(-16, -46); ctx.lineTo(18, -46); ctx.lineTo(4, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2d4454';
  ctx.beginPath(); ctx.moveTo(0, -44); ctx.lineTo(8, -44); ctx.lineTo(10, -10); ctx.lineTo(4, -2); ctx.lineTo(-2, -10); ctx.closePath(); ctx.fill();
  ctx.restore();

  // Arms + Magnifying Glass / Pointing Gesture
  const shY = torsoY - 28;
  if (pose === 'point') {
    // Holding rock in left hand, pointing sharply with right!
    drawLimb(ctx, -20, shY, -54, shY + 34, -22, shY + 56, 12);
    ctx.fillStyle = '#b4804a'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(-20, shY + 52, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    drawLimb(ctx, 22, shY, 68, shY - 8, 108, shY - 32, 12);
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(108, shY - 32, 8.5, 0, Math.PI * 2); ctx.fill();
  } else if (pose === 'inspect') {
    // Holding brass magnifying glass forward!
    drawLimb(ctx, -18, shY, -44, shY + 42, -14, shY + 72, 12);
    drawLimb(ctx, 22, shY, 68, shY + 18, 96, shY - 12, 12);
    // Mini brass magnifying glass
    ctx.save();
    ctx.translate(114, shY - 38);
    ctx.strokeStyle = '#c89228'; ctx.lineWidth = 7;
    ctx.fillStyle = 'rgba(215, 240, 255, 0.35)';
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  } else {
    drawLimb(ctx, -20, shY, -38, shY + 42, -26, shY + 84, 12);
    drawLimb(ctx, 20, shY, 44, shY + 40, 36, shY + 82, 12);
  }

  // Head
  const headR = 54;
  drawShadedHead(ctx, headX, headY, headR, 1, 'rgba(255, 215, 160, 0.25)');

  // Salt-and-pepper neatly combed hair
  ctx.save();
  ctx.translate(headX, headY);
  ctx.fillStyle = '#4a4a50'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-headR * 0.92, -headR * 0.2);
  ctx.quadraticCurveTo(-headR * 0.85, -headR * 1.15, 0, -headR * 1.08);
  ctx.quadraticCurveTo(headR * 0.78, -headR * 1.05, headR * 0.88, -headR * 0.38);
  ctx.quadraticCurveTo(0, -headR * 0.62, -headR * 0.92, -headR * 0.2);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  // Sharp eyes behind round wire-rimmed spectacles!
  const eOpen = Math.max(0.08, 1 - blink);
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.ellipse(-4, -8, 5, 7 * eOpen, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(26, -10, 5, 7 * eOpen, 0, 0, Math.PI * 2); ctx.fill();
  // Wire spectacles
  ctx.strokeStyle = '#33302e'; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.arc(-4, -8, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(26, -10, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(9, -9); ctx.lineTo(13, -9); ctx.stroke();
  // Analytical furrowed eyebrows
  ctx.strokeStyle = INK; ctx.lineWidth = 4.8; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-20, -24 - (1 - browFurrow) * 5); ctx.lineTo(6, -19);
  ctx.moveTo(16, -20); ctx.lineTo(40, -27 - (1 - browFurrow) * 5);
  ctx.stroke();

  // Neat goatee + talking mouth
  ctx.fillStyle = '#4a4a50';
  ctx.beginPath(); ctx.moveTo(-4, 28); ctx.quadraticCurveTo(10, 48, 24, 28); ctx.quadraticCurveTo(10, 34, -4, 28); ctx.closePath(); ctx.fill();
  if (talk > 0.08) {
    drawTalkMouth(ctx, 10, 18, talk, 14);
  } else {
    ctx.strokeStyle = INK; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-2, 18); ctx.lineTo(22, 16); ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}
