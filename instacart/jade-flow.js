// Case-study figure backgrounds: one flat colour per project, no motion, no gradient (10 Dec 2026).
// blue = Desk Booking, jade = Instacart, orange = SkillSwap.
(() => {
  const colours = {blue: 'rgb(224, 244, 255)', jade: 'rgb(219, 245, 236)', orange: 'rgb(253, 238, 230)'};
  document.querySelectorAll('canvas.jade-flow').forEach(canvas => {
    const box = canvas.parentElement;
    canvas.style.setProperty('display', 'none', 'important');
    if (!box) return;
    box.style.setProperty('background', colours[canvas.dataset.palette] || colours.jade, 'important');
    box.style.setProperty('filter', 'none', 'important');
  });
})();
