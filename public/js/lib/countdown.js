// عدّاد تنازلي يحدّث عنصرًا كل ثانية ويُنذر عند اقتراب النهاية
export function startCountdown(el, targetIso, { onEnd, onWarn } = {}) {
  const target = Date.parse(targetIso);
  let warned5 = false; let warned1 = false;
  const tick = () => {
    const left = Math.max(0, Math.round((target - Date.now()) / 1000));
    const h = Math.floor(left / 3600); const m = Math.floor((left % 3600) / 60); const s = left % 60;
    el.textContent = `${h ? `${h}:` : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    el.classList.toggle('warn', left <= 300 && left > 60);
    el.classList.toggle('danger', left <= 60);
    if (left <= 300 && !warned5 && left > 60) { warned5 = true; onWarn?.('تبقّى 5 دقائق على نهاية الجلسة'); }
    if (left <= 60 && !warned1 && left > 0) { warned1 = true; onWarn?.('تبقّت دقيقة واحدة!'); }
    if (left === 0) { clearInterval(id); onEnd?.(); }
  };
  const id = setInterval(tick, 1000);
  tick();
  return () => clearInterval(id);
}
