document.addEventListener('DOMContentLoaded', () => {
  // Collapsible toggle for trial mix verification
  const trialHeader = document.getElementById('trial-mix-header');
  const trialCard = document.getElementById('trial-mix-card');
  
  trialHeader.addEventListener('click', () => {
    trialCard.classList.toggle('open');
  });

  // Global variables to store target strength for trial validation
  let computedTargetStrength = 0;

  // Form submit handler
  const form = document.getElementById('mix-design-form');
  const outputPlaceholder = document.getElementById('output-placeholder');
  const outputResults = document.getElementById('output-results');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    
    // Read input values
    const grade = document.getElementById('concrete-grade').value;
    const gradeNum = parseInt(grade.substring(1), 10);
    const concreteType = document.getElementById('concrete-type').value;
    const exposure = document.getElementById('exposure-condition').value;
    const slump = parseFloat(document.getElementById('target-slump').value);
    const pumpable = document.getElementById('pumpable').checked;
    
    const cementGrade = document.getElementById('cement-grade').value;
    const aggregateSize = parseInt(document.getElementById('max-aggregate-size').value, 10);
    const shape = document.getElementById('aggregate-shape').value;
    const sandZone = document.getElementById('sand-zone').value;

    const sgCement = parseFloat(document.getElementById('sg-cement').value);
    const sgFA = parseFloat(document.getElementById('sg-fa').value);
    const sgCA = parseFloat(document.getElementById('sg-ca').value);
    const admixturePercent = parseFloat(document.getElementById('admixture-percent').value);
    const sgAdmixture = parseFloat(document.getElementById('sg-admixture').value);
    const admixtureWaterReduction = parseFloat(document.getElementById('admixture-water-reduction').value);

    const faMoisture = parseFloat(document.getElementById('fa-moisture').value);
    const faAbsorption = parseFloat(document.getElementById('fa-absorption').value);
    const caMoisture = parseFloat(document.getElementById('ca-moisture').value);
    const caAbsorption = parseFloat(document.getElementById('ca-absorption').value);

    // Step 1: Target Mean Strength
    const targetStrength = getTargetStrength(gradeNum);
    computedTargetStrength = targetStrength;

    // Step 2: Water-Cement Ratio
    const durabilityLimits = {
      PCC: {
        Mild: { maxWC: 0.60, minCement: 220 },
        Moderate: { maxWC: 0.60, minCement: 240 },
        Severe: { maxWC: 0.50, minCement: 250 },
        "Very Severe": { maxWC: 0.45, minCement: 260 },
        Extreme: { maxWC: 0.40, minCement: 280 }
      },
      RCC: {
        Mild: { maxWC: 0.55, minCement: 300 },
        Moderate: { maxWC: 0.50, minCement: 300 },
        Severe: { maxWC: 0.45, minCement: 320 },
        "Very Severe": { maxWC: 0.45, minCement: 340 },
        Extreme: { maxWC: 0.40, minCement: 360 }
      }
    };
    
    const limits = durabilityLimits[concreteType][exposure];
    const wcStrength = getWCFromCurve(targetStrength, cementGrade);
    const wcAdopted = Math.min(wcStrength, limits.maxWC);

    // Step 3: Water Content
    const baseWater = { 10: 208, 20: 186, 40: 165 }[aggregateSize] || 186;
    const slumpDiff = slump - 50;
    const waterSlumpAdjusted = baseWater * (1 + (slumpDiff / 25) * 0.03);
    
    const shapeDeductions = { Angular: 0, SubAngular: 10, GravelCrushed: 15, Rounded: 20 };
    const shapeDeduction = shapeDeductions[shape] || 0;
    const waterShapeAdjusted = waterSlumpAdjusted - shapeDeduction;
    const waterFinal = waterShapeAdjusted * (1 - (admixtureWaterReduction / 100));

    // Step 4: Cement Content
    let cementMass = waterFinal / wcAdopted;
    const minCement = limits.minCement;
    let durabilityStatus = "Pass (Optimal)";
    
    if (cementMass < minCement) {
      cementMass = minCement;
      durabilityStatus = `Pass (Capped: Cement increased to Min ${minCement} kg)`;
    } else if (wcStrength > limits.maxWC) {
      durabilityStatus = `Pass (Capped: W/C reduced to Max ${limits.maxWC})`;
    }

    // Step 5: Aggregate Volume Ratio
    const baseCAVolumeTable = {
      10: { I: 0.48, II: 0.50, III: 0.52, IV: 0.54 },
      20: { I: 0.60, II: 0.62, III: 0.64, IV: 0.66 },
      40: { I: 0.69, II: 0.71, III: 0.72, IV: 0.73 }
    };
    const baseCA = baseCAVolumeTable[aggregateSize][sandZone] || 0.62;
    let adjustedCA = baseCA + (0.50 - wcAdopted) / 0.05 * 0.01;
    if (pumpable) {
      adjustedCA *= 0.90;
    }
    const adjustedFA = 1.0 - adjustedCA;

    // Step 6: Absolute Volume Calculations
    const airVolumes = { 10: 0.015, 20: 0.010, 40: 0.008 };
    const vAir = airVolumes[aggregateSize] || 0.010;

    const vCement = cementMass / (sgCement * 1000);
    const vWater = waterFinal / 1000;
    
    const admixtureMass = cementMass * (admixturePercent / 100);
    const vAdmixture = admixtureMass > 0 ? admixtureMass / (sgAdmixture * 1000) : 0;

    const vTotalAggregates = 1.0 - vAir - vCement - vWater - vAdmixture;

    const vCA = vTotalAggregates * adjustedCA;
    const vFA = vTotalAggregates * adjustedFA;

    // Step 7: Volumes to SSD Mass
    const caMassSSD = vCA * sgCA * 1000;
    const faMassSSD = vFA * sgFA * 1000;

    // Step 8: Moisture Correction
    const faMassWet = faMassSSD * (1 + faMoisture / 100);
    const caMassWet = caMassSSD * (1 + caMoisture / 100);

    const faFreeWater = faMassSSD * (faMoisture - faAbsorption) / 100;
    const caFreeWater = caMassSSD * (caMoisture - caAbsorption) / 100;
    const totalFreeWater = faFreeWater + caFreeWater;

    const correctedWater = waterFinal - totalFreeWater;

    // Calculate proportions ratio
    const faRatio = faMassSSD / cementMass;
    const caRatio = caMassSSD / cementMass;

    // Update outputs UI
    document.getElementById('out-target-strength').innerText = `${targetStrength.toFixed(1)} MPa`;
    document.getElementById('out-wc-ratio').innerText = wcAdopted.toFixed(2);
    document.getElementById('out-mix-ratio').innerText = `1 : ${faRatio.toFixed(2)} : ${caRatio.toFixed(2)}`;

    // Update Durability Badge
    const badge = document.getElementById('durability-badge');
    badge.innerText = durabilityStatus;
    badge.className = 'badge badge-success';

    // Populate Table
    const tableBody = document.getElementById('quantities-table-body');
    tableBody.innerHTML = `
      <tr>
        <td><strong>Cement</strong></td>
        <td>${cementMass.toFixed(1)}</td>
        <td>0.0 (Nil)</td>
        <td><strong>${cementMass.toFixed(1)}</strong></td>
      </tr>
      <tr>
        <td><strong>Water</strong></td>
        <td>${waterFinal.toFixed(1)}</td>
        <td>-${totalFreeWater.toFixed(1)}</td>
        <td><strong>${correctedWater.toFixed(1)}</strong></td>
      </tr>
      <tr>
        <td><strong>Fine Aggregate (Sand)</strong></td>
        <td>${faMassSSD.toFixed(1)}</td>
        <td>+${faFreeWater.toFixed(1)}</td>
        <td><strong>${faMassWet.toFixed(1)}</strong></td>
      </tr>
      <tr>
        <td><strong>Coarse Aggregate</strong></td>
        <td>${caMassSSD.toFixed(1)}</td>
        <td>+${caFreeWater.toFixed(1)}</td>
        <td><strong>${caMassWet.toFixed(1)}</strong></td>
      </tr>
      <tr>
        <td><strong>Chemical Admixture</strong></td>
        <td>${admixtureMass.toFixed(1)}</td>
        <td>0.0 (Nil)</td>
        <td><strong>${admixtureMass.toFixed(1)}</strong></td>
      </tr>
    `;

    // Toggle views
    outputPlaceholder.style.display = 'none';
    outputResults.style.display = 'block';

    // Clear trial mix fields & feedback
    document.getElementById('trial-7day').value = '';
    document.getElementById('trial-28day').value = '';
    document.getElementById('trial-feedback').style.display = 'none';
  });

  // Step 1 helper: target strength S and X values
  function getTargetStrength(gradeNum) {
    const S_table = {
      10: 3.5, 15: 3.5,
      20: 4.0, 25: 4.0,
      30: 5.0, 35: 5.0, 40: 5.0, 45: 5.0, 50: 5.0, 55: 5.0, 60: 5.0,
      65: 6.0, 70: 6.0, 75: 6.0, 80: 6.0
    };
    const X_table = {
      10: 5.0, 15: 5.0,
      20: 5.5, 25: 5.5,
      30: 6.5, 35: 6.5, 40: 6.5, 45: 6.5, 50: 6.5, 55: 6.5, 60: 6.5,
      65: 6.5, 70: 6.5, 75: 6.5, 80: 6.5
    };
    const S = S_table[gradeNum] || 5.0;
    const X = X_table[gradeNum] || 6.5;
    
    return Math.max(gradeNum + 1.65 * S, gradeNum + X);
  }

  // Step 2 helper: strength curves interpolation
  function getWCFromCurve(targetStrength, curveName) {
    const curves = {
      Curve1: [
        { wc: 0.35, strength: 38 },
        { wc: 0.40, strength: 32 },
        { wc: 0.45, strength: 27 },
        { wc: 0.50, strength: 22 },
        { wc: 0.55, strength: 17 },
        { wc: 0.60, strength: 12 }
      ],
      Curve2: [
        { wc: 0.35, strength: 43 },
        { wc: 0.40, strength: 37 },
        { wc: 0.45, strength: 32 },
        { wc: 0.50, strength: 27 },
        { wc: 0.55, strength: 22 },
        { wc: 0.60, strength: 17 }
      ],
      Curve3: [
        { wc: 0.35, strength: 48 },
        { wc: 0.40, strength: 43 },
        { wc: 0.45, strength: 38 },
        { wc: 0.50, strength: 33 },
        { wc: 0.55, strength: 28 },
        { wc: 0.60, strength: 23 }
      ]
    };

    const points = curves[curveName] || curves.Curve2;
    
    if (targetStrength >= points[0].strength) {
      return points[0].wc;
    }
    if (targetStrength <= points[points.length - 1].strength) {
      return points[points.length - 1].wc;
    }
    
    for (let i = 0; i < points.length - 1; i++) {
      const p1 = points[i];
      const p2 = points[i+1];
      if (targetStrength <= p1.strength && targetStrength >= p2.strength) {
        const wcRange = p2.wc - p1.wc;
        const strengthRange = p2.strength - p1.strength;
        return p1.wc + (targetStrength - p1.strength) * (wcRange / strengthRange);
      }
    }
    return 0.50;
  }

  // Trial Mix Verification Handler
  const verifyBtn = document.getElementById('btn-verify-trial');
  const trialFeedback = document.getElementById('trial-feedback');

  verifyBtn.addEventListener('click', () => {
    const val7 = parseFloat(document.getElementById('trial-7day').value);
    const val28 = parseFloat(document.getElementById('trial-28day').value);

    if (isNaN(val7) && isNaN(val28)) {
      trialFeedback.style.display = 'block';
      trialFeedback.style.backgroundColor = 'rgba(239, 68, 68, 0.1)';
      trialFeedback.style.border = '1px solid rgba(239, 68, 68, 0.2)';
      trialFeedback.style.color = '#ef4444';
      trialFeedback.innerHTML = '<strong>Error:</strong> Please enter at least one trial strength value (7-day or 28-day).';
      return;
    }

    let msg = '';
    let success = true;

    if (!isNaN(val28)) {
      const pct = (val28 / computedTargetStrength) * 100;
      if (pct >= 100) {
        msg = `<strong>28-Day Strength: ${val28.toFixed(1)} MPa (${pct.toFixed(0)}% of target)</strong>. <br>Design is satisfactory! The trial mix exceeds the target mean strength of ${computedTargetStrength.toFixed(1)} MPa.`;
      } else {
        success = false;
        msg = `<strong>28-Day Strength: ${val28.toFixed(1)} MPa (${pct.toFixed(0)}% of target)</strong>. <br>Warning: The trial mix did not achieve the target strength of ${computedTargetStrength.toFixed(1)} MPa. Consider increasing cement or using a higher superplasticizer dosage.`;
      }
    } else if (!isNaN(val7)) {
      const pct = (val7 / computedTargetStrength) * 100;
      if (pct >= 65) {
        msg = `<strong>7-Day Strength: ${val7.toFixed(1)} MPa (${pct.toFixed(0)}% of target)</strong>. <br>On track! Reaching ${pct.toFixed(0)}% of target strength at 7 days is typical (expected ~65-70%). The mix is highly likely to meet the 28-day requirements.`;
      } else {
        success = false;
        msg = `<strong>7-Day Strength: ${val7.toFixed(1)} MPa (${pct.toFixed(0)}% of target)</strong>. <br>Caution: Strength is only ${pct.toFixed(0)}% of the target. Expected 28-day strength may fall short. Monitor closely or evaluate curing conditions.`;
      }
    }

    trialFeedback.style.display = 'block';
    if (success) {
      trialFeedback.style.backgroundColor = 'rgba(16, 185, 129, 0.1)';
      trialFeedback.style.border = '1px solid rgba(16, 185, 129, 0.2)';
      trialFeedback.style.color = '#10b981';
    } else {
      trialFeedback.style.backgroundColor = 'rgba(245, 158, 11, 0.1)';
      trialFeedback.style.border = '1px solid rgba(245, 158, 11, 0.2)';
      trialFeedback.style.color = '#f59e0b';
    }
    trialFeedback.innerHTML = msg;
  });

});
