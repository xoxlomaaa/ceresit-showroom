// Wall masks follow the matching day and evening shots in Caparol Market.
const ROOM_SCENES = {
  living: {
    label: 'Гостиная', file: 'studio', light: .755, lamp: [1190, 508],
    wall: new Path2D('M0 0H1536V656H1465V628C1485 617 1486 591 1462 587L1460 584L1461 577H1419L1420 584L1418 587Q1389 595 1406 625L1390 623H1284V641L1270 642V656H1224L1217 551H1284Q1288 551 1288 540C1290 490 1253 458 1194 458C1134 458 1093 497 1100 548Q1101 552 1107 551H1170L1163 656H1078V848H1009C1019 800 1025 681 1010 649Q997 594 915 587L890 583Q900 556 889 555Q864 551 797 562Q781 558 761 560L686 545Q672 542 669 553L661 576L528 578Q428 577 409 588Q395 575 208 583Q164 580 0 586Z')
  },
  bedroom: {
    label: 'Спальня', file: 'studio-bedroom', light: .755, lamp: [1261, 532],
    wall: new Path2D('M0 0H1536V783H1312L1234 703H1502V624L1462 613V607L1437 599H1327V612H1287V580H1276 C1332 561 1320 486 1262 485C1205 485 1186 557 1247 580H1236V612H1159V644L1135 635 L1134 504Q1135 450 1081 450L123 450C72 450 53 459 53 510V694L0 747Z')
  },
  kitchen: {
    label: 'Кухня', file: 'studio-kitchen', light: .755, lamp: [127, 521],
    wall: new Path2D('M0 0H1536V614H1459L1457 555Q1456 542 1445 539L1443 487Q1443 469 1424 469 C1394 469 1391 462 1400 428C1403 405 1365 407 1374 433Q1384 465 1368 468 C1312 474 1300 480 1302 501L1305 594Q1278 587 1273 614L1254 614L1096 614V603 Q1068 600 1040 603V615H995Q1000 603 1001 589Q962 587 924 589Q926 604 934 615 H640V607H637V578H632V606H608V584H602L602 521 C602 478 592 443 574 443C555 443 546 480 547 516V543L559 544V514 C559 484 566 456 574 456C582 456 590 483 590 516L591 584H586V615H156 L141 561L213 558L149 484H104L39 560L114 561L100 615H0Z')
  },
  kids: {
    label: 'Детская', file: 'studio-kids', light: .75, lamp: [231, 518],
    wall: new Path2D('M0 0H1536V780H1519L1518 659Q1516 556 1489 549L1455 539Q1485 484 1465 488 Q1367 507 1302 489Q1286 483 1268 535H1241Q1250 525 1253 509 C1283 498 1266 452 1236 469Q1209 454 1185 466C1167 440 1133 480 1160 498Q1157 522 1170 535 H536L511 550Q489 559 489 687V780H474V592H438C435 490 296 490 291 592H258V567H248 C304 546 292 465 231 464C170 463 155 544 212 567H205V592H165L145 480L131 481L130 468L116 469 L115 455H101V440H84V437H79V433H32V458H22L23 596L0 601Z')
  }
};

const photos = new Map();

function loadPhoto(name) {
  if (!photos.has(name)) {
    const photo = new Image();
    photo.src = 'assets/' + name + '.webp';
    photos.set(name, photo.decode().then(() => photo).catch(error => {
      photos.delete(name);
      throw error;
    }));
  }
  return photos.get(name);
}

function drawInterior(canvas, photo, sample, view) {
  const { room, light, tone, surface } = view;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(canvas.width / 1536, canvas.height / 1024);
  ctx.drawImage(photo, 0, 0, 1536, 1024);
  ctx.clip(room.wall);
  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, 1536, 1024);
  if (sample) {
    // Maps encode a normalized relief around mid-grey. Keep the same scale
    // across the full room and thumbnails, preserving shadows from the shot.
    ctx.save();
    ctx.globalCompositeOperation = 'hard-light';
    ctx.globalAlpha = surface.strength;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sample, 0, 0, 1536, 922);
    ctx.restore();
  }
  const night = light === 'night';
  ctx.globalCompositeOperation = 'hard-light';
  ctx.filter = 'brightness(' + (night ? .76 : room.light) + ')';
  ctx.drawImage(photo, 0, 0, 1536, 1024);
  ctx.filter = 'none';
  if (surface?.shine) {
    const [x,y] = night ? room.lamp : [room === ROOM_SCENES.kitchen ? 1250 : 220, 210];
    const glow = ctx.createRadialGradient(x, y, 0, x, y, night ? 330 : 675);
    glow.addColorStop(0, 'rgba(255,235,207,' + surface.shine + ')');
    glow.addColorStop(1, 'rgba(255,242,219,0)');
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1536, 1024);
  }
  ctx.restore();
}

function createScene(canvas, previous) {
  let sequence = 0;
  let lastView;
  let lastRoom;
  let transition;
  return async function render(view, animate) {
    const ticket = ++sequence;
    const { room, light, key } = view;
    const compact = matchMedia('(max-width:760px)').matches && !document.querySelector('#scene:is(.expanded,.zoomed)') && !photos.has('wall-' + key);
    const map = key && (compact ? 'mobile-wall-' : 'wall-') + key;
    const renderKey = [room.file, light, map, view.tone].join('/');
    if (renderKey === lastView) {
      canvas.setAttribute('aria-label', view.description);
      return;
    }
    try {
      const [photo, sample] = await Promise.all([
        loadPhoto(room.file + '-' + light),
        map && loadPhoto(map)
      ]);
      if (ticket !== sequence) return;
      transition?.cancel();
      if (lastView && lastView.replace('mobile-wall-', 'wall-') === renderKey) animate = false;
      if (lastView && animate) previous.getContext('2d').drawImage(canvas, 0, 0);
      document.getElementById('original').getContext('2d').drawImage(photo, 0, 0, 1536, 1024);
      drawInterior(canvas, photo, sample, view);
      if (!lastView && animate) {
        canvas.animate([{ opacity: .5 }, { opacity: 1 }], {
          duration: 440, easing: 'cubic-bezier(.2,.72,.24,1)'
        });
      }
      if (lastView && animate) {
        const changeWall = room === lastRoom && lastView.split('/')[1] === light;
        const frames = changeWall ? [
          { opacity: 1, clipPath: 'polygon(0 0, 112% 0, 100% 100%, 0 100%)' },
          { opacity: 0, clipPath: 'polygon(0 0, 0 0, -12% 100%, 0 100%)' }
        ] : [{ opacity: 1 }, { opacity: 0 }];
        transition = previous.animate(frames, {
          duration: changeWall ? 440 : 330, easing: 'cubic-bezier(.22,.7,.2,1)'
        });
      }
      lastView = renderKey;
      lastRoom = room;
      canvas.setAttribute('aria-label', view.description);
      document.getElementById('scene-error').hidden = true;
      for (const thumb of document.querySelectorAll('.rooms canvas')) {
        const profile = ROOM_SCENES[thumb.dataset.thumb];
        const src = profile === room ? photo : await loadPhoto(profile.file + '-' + light + '-thumb');
        if (ticket !== sequence) return;
        drawInterior(thumb, src, sample, { ...view, room: profile });
      }
    } catch (error) {
      if (ticket !== sequence) return;
      lastView = null;
      document.getElementById('scene-error').hidden = false;
    }
  };
}







