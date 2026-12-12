import { fetchAppBootstrap } from '../../../services/appConfigService';

// Generates a high-resolution GymSync Program Completion Certificate PNG on HTML5 Canvas

export async function generateCertificateImage({
  userName = 'Athlete',
  programTitle = 'Fitness & Transformation Program',
  completionDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }),
  statsText = 'Completed on GymSync',
}) {
  let tpl = {};
  try {
    const boot = await fetchAppBootstrap();
    tpl = boot?.certificateTemplate || {};
  } catch {
    tpl = {};
  }
  const brandHeader = tpl.brandHeader || 'GYMSYNC  •  OFFICIAL ACHIEVEMENT';
  const headingTitle = tpl.headingTitle || 'CERTIFICATE OF COMPLETION';
  const certifyLabel = tpl.certifyLabel || 'THIS CERTIFIES THAT';
  const completionLine = tpl.completionLine || 'has successfully completed the program';
  const width = 1200;
  const height = 675;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Deep athletic gradient background
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#090d16');
  bgGrad.addColorStop(0.55, '#0f172a');
  bgGrad.addColorStop(1, '#111827');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle glowing accent orbs
  const glow1 = ctx.createRadialGradient(200, 140, 20, 200, 140, 340);
  glow1.addColorStop(0, 'rgba(59, 130, 246, 0.22)');
  glow1.addColorStop(1, 'rgba(59, 130, 246, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, width, height);

  const glow2 = ctx.createRadialGradient(1000, 540, 20, 1000, 540, 360);
  glow2.addColorStop(0, 'rgba(245, 158, 11, 0.20)');
  glow2.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, width, height);

  // Outer gold-blue border
  const borderGrad = ctx.createLinearGradient(0, 0, width, height);
  borderGrad.addColorStop(0, '#3b82f6');
  borderGrad.addColorStop(0.5, '#f59e0b');
  borderGrad.addColorStop(1, '#10b981');
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = 6;
  ctx.strokeRect(28, 28, width - 56, height - 56);

  // Inner subtle frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(44, 44, width - 88, height - 88);

  // Brand header
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 24px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(brandHeader, width / 2, 108);

  // Title
  ctx.fillStyle = '#fbbf24';
  ctx.font = '800 50px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(headingTitle, width / 2, 178);

  // Divider line
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 220, 205);
  ctx.lineTo(width / 2 + 220, 205);
  ctx.stroke();

  // Presented to label
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 22px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(certifyLabel, width / 2, 260);

  // User Name
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 56px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(String(userName).slice(0, 32), width / 2, 330);

  // Program completion statement
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 24px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(completionLine, width / 2, 388);

  // Program Title pill
  const cleanProgram = String(programTitle || 'Fitness Program').slice(0, 48);
  ctx.fillStyle = 'rgba(59, 130, 246, 0.16)';
  ctx.strokeStyle = 'rgba(59, 130, 246, 0.5)';
  ctx.lineWidth = 2;
  const pillW = Math.min(920, Math.max(460, cleanProgram.length * 19 + 80));
  const pillX = (width - pillW) / 2;
  ctx.beginPath();
  ctx.roundRect(pillX, 412, pillW, 66, 33);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#60a5fa';
  ctx.font = 'bold 30px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(cleanProgram, width / 2, 455);

  // Stats line
  if (statsText) {
    ctx.fillStyle = '#10b981';
    ctx.font = '600 21px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText(String(statsText).slice(0, 72), width / 2, 520);
  }

  // Footer: Date & Verification
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 18px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Completed: ${completionDate}`, 84, 592);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 18px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('Verified by GymSync App', width - 84, 592);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const file = blob
    ? new File([blob], `gymsync-certificate-${Date.now()}.png`, { type: 'image/png' })
    : null;

  return { dataUrl, file };
}
