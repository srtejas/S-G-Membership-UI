import { ActiveMember, PlanConfig } from '../types/membership';
import {
  daysRemaining,
  formatDisplayDate,
  formatPhoneWithPlus91,
  getMemberHealthStatus,
  getSessionsLeft,
} from './dateUtils';
import { resolveDisplayPlanName } from './sheets';

const LOGO_ASSET_PATH = '/assets/aistudio/Raw_logo_1771e965.png';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

let cachedLogoDataUrl: string | null = null;

async function loadLogoImage(): Promise<HTMLImageElement | null> {
  try {
    if (!cachedLogoDataUrl) {
      const res = await fetch(LOGO_ASSET_PATH);
      if (!res.ok) return null;
      const blob = await res.blob();
      cachedLogoDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }

    return await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = cachedLogoDataUrl!;
    });
  } catch {
    return null;
  }
}

export async function renderMembershipCardBlob(
  member: ActiveMember,
  plans?: PlanConfig[]
): Promise<Blob> {
  const width = 1080;
  const height = 640;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize image canvas.');
  }

  const logoImg = await loadLogoImage();

  const health = getMemberHealthStatus(member);
  const hoursLeft = getSessionsLeft(member);
  const daysLeft = daysRemaining(member.expiryDate);
  const safePhone = formatPhoneWithPlus91(member.phone);
  const displayPlan = resolveDisplayPlanName(member.planName, member.planSlot, plans);
  const planLine = /\bmembership$/i.test(displayPlan) ? displayPlan : `${displayPlan} Membership`;

  // Outer soft ivory-lavender background matching logo backdrop
  ctx.fillStyle = '#FFF7FB';
  ctx.fillRect(0, 0, width, height);

  // Decorative subtle corner color accents matching logo splashes
  ctx.fillStyle = 'rgba(236, 28, 122, 0.08)';
  ctx.beginPath();
  ctx.arc(0, 0, 220, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(20, 184, 166, 0.10)';
  ctx.beginPath();
  ctx.arc(width, height, 240, 0, Math.PI * 2);
  ctx.fill();

  // Main card surface
  drawRoundedRect(ctx, 36, 36, width - 72, height - 72, 26);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#E6DFEF';
  ctx.stroke();

  // Top vibrant Slide & Glide brand gradient band (Magenta -> Violet -> Mint Teal)
  ctx.save();
  drawRoundedRect(ctx, 36, 36, width - 72, 160, 26);
  ctx.clip();
  const headerGrad = ctx.createLinearGradient(36, 36, width - 36, 196);
  headerGrad.addColorStop(0, '#EC1C7A');
  headerGrad.addColorStop(0.52, '#8B5CF6');
  headerGrad.addColorStop(1, '#14B8A6');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(36, 36, width - 72, 160);
  // Square off bottom edge of header band
  ctx.fillRect(36, 156, width - 72, 40);
  ctx.restore();

  // Crisp white badge holding the Slide & Glide logo on the left
  if (logoImg) {
    const badgeX = 68;
    const badgeY = 54;
    const badgeSize = 124;
    drawRoundedRect(ctx, badgeX, badgeY, badgeSize, badgeSize, 20);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.stroke();

    const pad = 8;
    const drawW = badgeSize - pad * 2;
    const drawH = badgeSize - pad * 2;
    ctx.drawImage(logoImg, badgeX + pad, badgeY + pad, drawW, drawH);
  }

  const titleStartX = logoImg ? 216 : 76;

  // Brand title + subtitle
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Slide & Glide', titleStartX, 106);

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '500 18px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Kids Play & Party Area, Nagarbhavi', titleStartX, 144);

  // Top right Member ID & status
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.fillText(member.id, width - 76, 106);

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '600 20px "DM Sans", system-ui, sans-serif';
  const statusLabel =
    health === 'Ready to Expire'
      ? 'Action Needed'
      : health === 'Low Balance'
      ? 'Expiring Soon'
      : 'Active Membership';
  ctx.fillText(statusLabel, width - 76, 144);
  ctx.textAlign = 'left';

  // Member Name & Plan
  ctx.fillStyle = '#1E1B7A';
  ctx.font = '700 42px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(member.name, 76, 260);

  ctx.fillStyle = '#554D6B';
  ctx.font = '500 24px "DM Sans", system-ui, sans-serif';
  ctx.fillText(safePhone ? `${planLine}  ·  ${safePhone}` : planLine, 76, 298);

  // Divider line
  ctx.strokeStyle = '#E6DFEF';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(76, 330);
  ctx.lineTo(width - 76, 330);
  ctx.stroke();

  // Left stat column: Hours Remaining
  ctx.fillStyle = '#736A8A';
  ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
  ctx.fillText('HOURS REMAINING', 76, 376);

  if (member.trackingMode === 'Duration') {
    ctx.fillStyle = '#0F766E';
    ctx.font = '700 44px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Unlimited', 76, 434);

    ctx.fillStyle = '#554D6B';
    ctx.font = '500 20px "DM Sans", system-ui, sans-serif';
    ctx.fillText(`${member.sessionsUsed} hrs played so far`, 76, 472);
  } else {
    ctx.fillStyle = hoursLeft <= 0 ? '#DC2626' : hoursLeft <= 2 ? '#B45309' : '#0F766E';
    ctx.font = '700 48px "JetBrains Mono", monospace';
    ctx.fillText(`${hoursLeft} hrs`, 76, 436);

    ctx.fillStyle = '#554D6B';
    ctx.font = '500 20px "DM Sans", system-ui, sans-serif';
    ctx.fillText(
      `of ${member.sessionsTotal} hrs total (${member.sessionsUsed} hrs used)`,
      76,
      472
    );
  }

  // Right stat column: Active Until
  const rightColX = 564;
  ctx.fillStyle = '#736A8A';
  ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
  ctx.fillText('ACTIVE UNTIL', rightColX, 376);

  ctx.fillStyle = '#1E1B7A';
  ctx.font = '700 40px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(formatDisplayDate(member.expiryDate), rightColX, 434);

  ctx.fillStyle =
    daysLeft !== null && daysLeft < 0
      ? '#DC2626'
      : daysLeft !== null && daysLeft <= 5
      ? '#B45309'
      : '#DB2777';
  ctx.font = '600 20px "DM Sans", system-ui, sans-serif';
  const dayText =
    daysLeft === null
      ? 'No expiry date set'
      : daysLeft < 0
      ? `Ended ${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? '' : 's'} ago`
      : `${daysLeft} day${daysLeft === 1 ? '' : 's'} remaining`;
  ctx.fillText(dayText, rightColX, 472);

  // Progress bar using logo colors (Magenta -> Violet -> Teal)
  const barX = 76;
  const barY = 510;
  const barW = width - 152;
  const barH = 14;
  drawRoundedRect(ctx, barX, barY, barW, barH, 7);
  ctx.fillStyle = '#F3EEF9';
  ctx.fill();

  let ratio = 1;
  if (member.trackingMode !== 'Duration' && member.sessionsTotal > 0) {
    ratio = Math.max(0, Math.min(1, hoursLeft / member.sessionsTotal));
  } else if (daysLeft !== null && member.startDate && member.expiryDate) {
    const startMs = new Date(`${member.startDate}T00:00:00`).getTime();
    const endMs = new Date(`${member.expiryDate}T00:00:00`).getTime();
    const totalDays = Math.max(1, Math.ceil((endMs - startMs) / (1000 * 60 * 60 * 24)));
    ratio = Math.max(0, Math.min(1, daysLeft / totalDays));
  }

  if (ratio > 0) {
    drawRoundedRect(ctx, barX, barY, Math.max(20, barW * ratio), barH, 7);
    if (health === 'Ready to Expire') {
      ctx.fillStyle = '#DC2626';
    } else {
      const barGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
      barGrad.addColorStop(0, '#EC1C7A');
      barGrad.addColorStop(0.5, '#8B5CF6');
      barGrad.addColorStop(1, '#14B8A6');
      ctx.fillStyle = barGrad;
    }
    ctx.fill();
  }

  // Footer
  ctx.fillStyle = '#736A8A';
  ctx.font = '500 18px "DM Sans", system-ui, sans-serif';
  ctx.fillText(
    `Started ${formatDisplayDate(member.startDate)}  ·  Last Session: ${formatDisplayDate(
      member.lastSessionDate
    )}`,
    76,
    568
  );

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Failed to generate PNG card.'));
        return;
      }
      resolve(blob);
    }, 'image/png');
  });
}
