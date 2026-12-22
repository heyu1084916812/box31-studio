window.Box31.ui.sidebar = function (app) {
  'use strict';
  const { $, all } = app;
  const sidebar = document.querySelector('aside');
  const shortcuts = all('#sectionLinks button');
  let sectionTarget;
  function markSection() {
    const edge = $('sectionLinks').getBoundingClientRect().bottom + 5;
    if (sectionTarget && Math.abs(sidebar.scrollTop-sectionTarget.scroll)>1) sectionTarget=null;
    const atEnd = sidebar.scrollTop>0 && sidebar.scrollTop + sidebar.clientHeight >= sidebar.scrollHeight - 1;
    const current = sectionTarget?.button || shortcuts.slice().reverse().find((b) =>
      atEnd || $(b.dataset.section).getBoundingClientRect().top <= edge);
    for (const b of shortcuts) b.setAttribute('aria-current', b === (current || shortcuts[0]) ? 'location' : 'false');
  }
  for (const b of shortcuts) b.onclick = () => {
    sidebar.scrollTop += $(b.dataset.section).getBoundingClientRect().top -
      $('sectionLinks').getBoundingClientRect().bottom;
    sectionTarget={button:b,scroll:sidebar.scrollTop};
    markSection();
  };
  sidebar.addEventListener('focusin', e=>{
    if (e.target.closest('section')) {
      sectionTarget={button:shortcuts.slice().reverse().find(b=>$(b.dataset.section).contains(e.target))||shortcuts[0],
        scroll:sidebar.scrollTop};
      markSection();
    }
  });
  sidebar.addEventListener('scroll', markSection, {passive:true});
  // Rebuilding the form can temporarily shrink the scroll range to zero.
  // Restore the control under the pointer, even if other rows came and went.
  function rebuildSidebar(reset) {
    const active = document.activeElement;
    const id = sidebar.contains(active) && active.id;
    const y = id && active.getBoundingClientRect().top;
    const scroll = sidebar.scrollTop;
    app.parameters.form();
    const next = id && $(id);
    if (reset) { sectionTarget=null; sidebar.scrollTop = 0; }
    else if (next && next.getClientRects().length) {
      if (active !== next) next.focus({ preventScroll: true });
      sidebar.scrollTop += next.getBoundingClientRect().top - y;
    } else sidebar.scrollTop = scroll;
    markSection();
  }
  new ResizeObserver(markSection).observe(sidebar);
  function openSection(name) {
    shortcuts.find(b => b.dataset.section === name)?.click();
  }
  return {
    openSection,
    rebuildSidebar,
  };
};
