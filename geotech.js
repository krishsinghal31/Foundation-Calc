document.addEventListener('DOMContentLoaded', () => {
  // Tab switching logic
  const tabs = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');
  const geotechPlaceholder = document.getElementById('geotech-placeholder');
  const bearingResults = document.getElementById('bearing-results');
  const pressureResults = document.getElementById('pressure-results');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      // Deactivate all tabs
      tabs.forEach(t => t.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));

      // Activate clicked tab
      tab.classList.add('active');
      const targetId = `${tab.getAttribute('data-tab')}-inputs`;
      document.getElementById(targetId).classList.add('active');

      // Hide both results, show placeholder until form is submitted
      geotechPlaceholder.style.display = 'flex';
      bearingResults.style.display = 'none';
      pressureResults.style.display = 'none';
    });
  });

  // Footing shape fields toggle
  const footingShape = document.getElementById('footing-shape');
  const footingLengthGroup = document.getElementById('footing-length-group');
  const footingLengthInput = document.getElementById('footing-length');

  footingShape.addEventListener('change', () => {
    if (footingShape.value === 'Rectangular') {
      footingLengthGroup.style.display = 'flex';
      footingLengthInput.setAttribute('required', 'true');
    } else {
      footingLengthGroup.style.display = 'none';
      footingLengthInput.removeAttribute('required');
    }
  });

  // Shallow Foundation Form Submit
  const bearingForm = document.getElementById('bearing-form');
  bearingForm.addEventListener('submit', (e) => {
    e.preventDefault();

    // Inputs
    const shape = footingShape.value;
    const B = parseFloat(document.getElementById('footing-width').value);
    const Df = parseFloat(document.getElementById('footing-depth').value);
    const c = parseFloat(document.getElementById('soil-cohesion').value);
    const phiDeg = parseFloat(document.getElementById('soil-phi').value);
    const gamma = parseFloat(document.getElementById('soil-gamma').value);
    const FoS = parseFloat(document.getElementById('safety-factor').value);
    let L = B; // Default for Strip, Square, Circular

    if (shape === 'Rectangular') {
      L = parseFloat(footingLengthInput.value);
      if (L < B) {
        alert('Footing Length (L) must be greater than or equal to Width (B).');
        return;
      }
    }

    // Convert phi to radians
    const phiRad = (phiDeg * Math.PI) / 180;

    // Calculate Bearing Capacity Factors Nc, Nq, Ng (IS 6403/Prandtl/Vesic)
    let Nc = 0;
    let Nq = 0;
    let Ng = 0;

    if (phiDeg === 0) {
      Nc = 5.14;
      Nq = 1.0;
      Ng = 0.0;
    } else {
      Nq = Math.tan(Math.PI / 4 + phiRad / 2) ** 2 * Math.exp(Math.PI * Math.tan(phiRad));
      Nc = (Nq - 1) / Math.tan(phiRad);
      Ng = 2 * (Nq + 1) * Math.tan(phiRad); // Vesic formula
    }

    // Shape Factors sc, sq, sg (IS 6403)
    let sc = 1.0;
    let sq = 1.0;
    let sg = 1.0;

    if (shape === 'Square') {
      sc = 1.3;
      sq = 1.2;
      sg = 0.8;
    } else if (shape === 'Circular') {
      sc = 1.3;
      sq = 1.2;
      sg = 0.6;
    } else if (shape === 'Rectangular') {
      sc = 1 + 0.2 * (B / L);
      sq = 1 + 0.2 * (B / L);
      sg = 1 - 0.4 * (B / L);
    }

    // Depth Factors dc, dq, dg (IS 6403)
    let dc = 1.0;
    let dq = 1.0;
    let dg = 1.0;

    if (Df > 0) {
      const N_phi = Math.tan(Math.PI / 4 + phiRad / 2) ** 2;
      const sqrt_N_phi = Math.sqrt(N_phi);
      if (phiDeg < 10) {
        dc = 1 + 0.2 * (Df / B);
        dq = 1.0;
        dg = 1.0;
      } else {
        dc = 1 + 0.2 * (Df / B) * sqrt_N_phi;
        dq = 1 + 0.1 * (Df / B) * sqrt_N_phi;
        dg = dq;
      }
    }

    // Surcharge q at foundation level
    const qSurcharge = gamma * Df;

    // Ultimate Bearing Capacity qu (IS 6403)
    const qu = c * Nc * sc * dc + qSurcharge * Nq * sq * dq + 0.5 * B * gamma * Ng * sg * dg;

    // Net Ultimate Bearing Capacity qnu
    const qnu = qu - qSurcharge;

    // Safe Bearing Capacity qs
    const qs = qnu / FoS + qSurcharge;

    // Display Results
    document.getElementById('out-qsafe').innerText = `${qs.toFixed(1)} kPa`;
    document.getElementById('out-qult').innerText = `${qu.toFixed(1)} kPa`;
    document.getElementById('out-qnet').innerText = `${qnu.toFixed(1)} kPa`;

    document.getElementById('out-nc').innerText = Nc.toFixed(2);
    document.getElementById('out-nq').innerText = Nq.toFixed(2);
    document.getElementById('out-ng').innerText = Ng.toFixed(2);

    document.getElementById('out-sc').innerText = sc.toFixed(2);
    document.getElementById('out-sq').innerText = sq.toFixed(2);
    document.getElementById('out-sg').innerText = sg.toFixed(2);

    document.getElementById('out-dc').innerText = dc.toFixed(2);
    document.getElementById('out-dq').innerText = dq.toFixed(2);
    document.getElementById('out-dg').innerText = dg.toFixed(2);

    // Toggle views
    geotechPlaceholder.style.display = 'none';
    bearingResults.style.display = 'block';
  });

  // Earth Pressure Form Submit
  const pressureForm = document.getElementById('pressure-form');
  pressureForm.addEventListener('submit', (e) => {
    e.preventDefault();

    // Inputs
    const H = parseFloat(document.getElementById('wall-height').value);
    const gamma = parseFloat(document.getElementById('press-gamma').value);
    const phiDeg = parseFloat(document.getElementById('press-phi').value);
    const c = parseFloat(document.getElementById('press-cohesion').value);

    // Convert phi to radians
    const phiRad = (phiDeg * Math.PI) / 180;

    // Rankine coefficients
    const Ka = (1 - Math.sin(phiRad)) / (1 + Math.sin(phiRad));
    const Kp = (1 + Math.sin(phiRad)) / (1 - Math.sin(phiRad));

    // Active thrust calculation considering cohesion tension crack
    let Pa = 0;
    let z0 = 0; // tension crack depth
    let paH = 0; // active pressure at base

    if (c > 0) {
      z0 = (2 * c) / (gamma * Math.sqrt(Ka));
      if (z0 < H) {
        paH = Ka * gamma * H - 2 * c * Math.sqrt(Ka);
        Pa = 0.5 * paH * (H - z0);
      } else {
        z0 = H;
        paH = 0;
        Pa = 0;
      }
    } else {
      paH = Ka * gamma * H;
      Pa = 0.5 * paH * H;
    }

    // Passive thrust (trapezoid distribution)
    const pp0 = 2 * c * Math.sqrt(Kp);
    const ppH = Kp * gamma * H + pp0;
    const Pp = 0.5 * (pp0 + ppH) * H;

    // Display Results
    document.getElementById('out-pa-force').innerText = `${Pa.toFixed(1)} kN/m`;
    document.getElementById('out-pp-force').innerText = `${Pp.toFixed(1)} kN/m`;
    document.getElementById('out-ka').innerText = Ka.toFixed(3);
    document.getElementById('out-kp').innerText = Kp.toFixed(3);

    // Toggle views
    geotechPlaceholder.style.display = 'none';
    pressureResults.style.display = 'block';

    // Draw Pressure Diagrams on Canvas
    drawPressureDiagram(H, Ka, Kp, gamma, c, z0, paH, pp0, ppH);
  });

  // Canvas drawing function for Retaining Wall Pressure
  function drawPressureDiagram(H, Ka, Kp, gamma, c, z0, paH, pp0, ppH) {
    const canvas = document.getElementById('pressure-canvas');
    const ctx = canvas.getContext('2d');
    
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Layout configuration
    const padding = 30;
    const wallX = canvas.width / 2;
    const startY = padding;
    const endY = canvas.height - padding - 20;
    const wallHeightPx = endY - startY;

    // Draw Ground Levels
    ctx.strokeStyle = '#4b5563';
    ctx.lineWidth = 1.5;
    
    // Left ground level (Active side)
    ctx.beginPath();
    ctx.moveTo(padding, startY);
    ctx.lineTo(wallX, startY);
    ctx.stroke();

    // Right ground level (Passive side)
    ctx.beginPath();
    ctx.moveTo(wallX, startY);
    ctx.lineTo(canvas.width - padding, startY);
    ctx.stroke();

    // Draw Retaining Wall (Stem + Base)
    ctx.fillStyle = '#4b5563'; // Concrete gray
    ctx.fillRect(wallX - 8, startY, 16, wallHeightPx); // Stem
    ctx.fillRect(wallX - 30, endY, 60, 15); // Footing base

    // Wall label
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(`H = ${H.toFixed(1)}m`, wallX - 18, startY + wallHeightPx / 2);

    // ACTIVE SIDE DRAWING (Left side)
    // Scale active pressure to pixels
    const maxActivePres = Math.max(paH, 5); // Avoid divide by zero
    const activeWidthScale = (wallX - padding - 20) / maxActivePres;

    ctx.fillStyle = 'rgba(59, 130, 246, 0.2)'; // Blue transparent fill
    ctx.strokeStyle = '#3b82f6'; // Blue border
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(wallX, startY); // Start top-wall

    const crackY = startY + (z0 / H) * wallHeightPx;
    
    if (c > 0) {
      // Cohesion: Draw tension crack depth (pressure is zero from 0 to z0)
      ctx.lineTo(wallX, crackY);
      // Then line to maximum active pressure at base (drawn left)
      const paHPx = wallX - paH * activeWidthScale;
      ctx.lineTo(paHPx, endY);
      ctx.lineTo(wallX, endY);
    } else {
      // Cohesionless: standard triangle
      const paHPx = wallX - paH * activeWidthScale;
      ctx.lineTo(paHPx, endY);
      ctx.lineTo(wallX, endY);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Active pressure values labeling
    ctx.fillStyle = '#60a5fa';
    ctx.font = '10px sans-serif';
    if (paH > 0) {
      ctx.fillText(`${paH.toFixed(1)} kPa`, wallX - paH * activeWidthScale - 45, endY + 5);
    } else {
      ctx.fillText('0 kPa', wallX - 35, endY + 5);
    }
    if (c > 0 && z0 < H) {
      ctx.fillText(`z₀ = ${z0.toFixed(1)}m`, wallX - 50, crackY);
    }

    // PASSIVE SIDE DRAWING (Right side)
    // Scale passive pressure to pixels
    const maxPassivePres = Math.max(ppH, 15);
    const passiveWidthScale = (canvas.width - wallX - padding - 20) / maxPassivePres;

    ctx.fillStyle = 'rgba(16, 185, 129, 0.2)'; // Green transparent fill
    ctx.strokeStyle = '#10b981'; // Green border
    ctx.lineWidth = 2;

    ctx.beginPath();
    // Top passive pressure (rightward)
    const pp0Px = wallX + pp0 * passiveWidthScale;
    ctx.moveTo(wallX, startY);
    ctx.lineTo(pp0Px, startY);
    // Base passive pressure (rightward)
    const ppHPx = wallX + ppH * passiveWidthScale;
    ctx.lineTo(ppHPx, endY);
    ctx.lineTo(wallX, endY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Passive pressure values labeling
    ctx.fillStyle = '#34d399';
    ctx.font = '10px sans-serif';
    ctx.fillText(`${pp0.toFixed(1)} kPa`, pp0Px + 5, startY + 5);
    ctx.fillText(`${ppH.toFixed(1)} kPa`, ppHPx + 5, endY + 5);

    // Title / Legend
    ctx.fillStyle = '#9ca3af';
    ctx.font = '11px sans-serif';
    ctx.fillText('ACTIVE SIDE', padding, startY - 10);
    ctx.fillText('PASSIVE SIDE', canvas.width - padding - 80, startY - 10);
  }

});
