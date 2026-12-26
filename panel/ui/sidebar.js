window.Box31.ui.sidebar = function (app) {
  'use strict';
  const { $, all } = app;
  const sidebar = document.querySelector('aside');
  const shortcuts = all('#sectionLinks [data-section]');
  const back=$('paramBack');
  let sectionTarget, isolated = null;
  // Dimensions share the structure shortcut. Keep the other form elements
  // searchable and validatable even when only one section is on screen.
  const sections = all('aside > section');
  const currentLink = () => shortcuts.find(b=>b.getAttribute('aria-current')==='location') || shortcuts[0];
  function showSection(button) {
    isolated = button;
    for (const section of sections) {
      const key = section.id === 'sizes' ? 'die' : section.id;
      section.classList.toggle('outsideSection', !!button && button.dataset.section !== key);
    }
    sidebar.classList.toggle('bySection',!!button);
  }
  function setSectionMode(enabled) {
    if (enabled === !!isolated) return;
    const button = currentLink(), anchor = $(button.dataset.section);
    const offset = Math.min(0,anchor.getBoundingClientRect().top - $('sectionLinks').getBoundingClientRect().bottom);
    showSection(enabled ? button : null);
    sidebar.scrollTop += anchor.getBoundingClientRect().top - $('sectionLinks').getBoundingClientRect().bottom - offset;
    sectionTarget = {button,scroll:sidebar.scrollTop};
    markSection();
  }
  function showStructure() {
    if (isolated && isolated !== shortcuts[0]) {
      showSection(shortcuts[0]);
      sidebar.scrollTop = 0;
      markSection();
    }
  }
  function markSection() {
    const edge = $('sectionLinks').getBoundingClientRect().bottom + 5;
    if (sectionTarget && Math.abs(sidebar.scrollTop-sectionTarget.scroll)>1) sectionTarget=null;
    const atEnd = sidebar.scrollTop>0 && sidebar.scrollTop + sidebar.clientHeight >= sidebar.scrollHeight - 1;
    const current = isolated || sectionTarget?.button || shortcuts.slice().reverse().find((b) =>
      atEnd || $(b.dataset.section).getBoundingClientRect().top <= edge);
    for (const b of shortcuts) b.setAttribute('aria-current', b === (current || shortcuts[0]) ? 'location' : 'false');
  }
  // A jump saves one view, never a parameter snapshot. Controls and review
  // rows can be rebuilt while editing, so locate the anchor again by id.
  function captureLocation(){
    const top=$('sectionLinks').getBoundingClientRect().bottom;
    const bottom=sidebar.getBoundingClientRect().bottom;
    const link=currentLink();
    const active=document.activeElement;
    const trigger=active.matches('#editGauge, #manualRows [id^="manualEdit-"]') &&
      active.getBoundingClientRect().bottom>top && active.getBoundingClientRect().top<bottom ? active : null;
    const anchor=trigger || all('aside section, aside section :is(button,details,input,select)[id]').find(el=>{
      // A collapsed details element may still report its children's old bounds.
      if(el.matches('details:not([open]) *'))return false;
      const rect=el.getBoundingClientRect();
      return rect.height && rect.top>=top-1 && rect.top<bottom;
    });
    const manual=!!anchor?.closest('#manualRows');
    const name=manual?'手动清单':anchor?.closest('[data-part]')?.dataset.part || link.textContent;
    return {link, name, manual, focus:!!trigger, id:anchor?.id,
      offset:anchor ? anchor.getBoundingClientRect().top-top : 0, scroll:sidebar.scrollTop};
  }
  function clearReturn(){
    back.hidden=true;
    back.onclick=null;
  }
  function offerReturn(origin, restore){
    if(!restore && (!isolated || isolated===origin.link) && Math.abs(sidebar.scrollTop-origin.scroll)<2)return;
    back.hidden=false;
    back.title='返回'+origin.name+'，保留本次修改';
    back.setAttribute('aria-label',back.title);
    back.onclick=()=>{
      clearReturn();
      if(restore)restore();
      if(isolated)showSection(origin.link);
      let anchor=origin.id && $(origin.id);
      if(!anchor && origin.manual)anchor=$('manualToggle').hidden ? $('autoSize') : $('manualToggle');
      const visible=anchor && !anchor.matches('details:not([open]) *') && anchor.getClientRects().length;
      if(visible){
        sidebar.scrollTop+=anchor.getBoundingClientRect().top-
          $('sectionLinks').getBoundingClientRect().bottom-origin.offset;
      }else sidebar.scrollTop=origin.scroll;
      if(visible && origin.focus){
        anchor.focus({preventScroll:true});
        reveal(anchor);
      }else origin.link.focus({preventScroll:true});
      sectionTarget={button:origin.link,scroll:sidebar.scrollTop};
      markSection();
    };
  }
  for (const b of shortcuts) b.onclick = () => {
    clearReturn();
    if(isolated)showSection(b);
    sidebar.scrollTop += $(b.dataset.section).getBoundingClientRect().top -
      $('sectionLinks').getBoundingClientRect().bottom;
    sectionTarget={button:b,scroll:sidebar.scrollTop};
    markSection();
  };
  // Scroll just the inspector. Allow for the sticky shortcuts and focus ring.
  function reveal(first, last=first) {
    const top=$('sectionLinks').getBoundingClientRect().bottom+3;
    const bottom=sidebar.getBoundingClientRect().bottom-4;
    const start=first.getBoundingClientRect().top, end=last.getBoundingClientRect().bottom;
    if (end>bottom) sidebar.scrollTop+=Math.ceil(end-bottom);
    else if (start<top && end-start<=bottom-top) sidebar.scrollTop+=Math.floor(start-top);
  }
  function revealGroup(group, start) {
    const controls=Array.from(group.querySelectorAll('input, select, button:not([data-part])'));
    const field=controls.find(el=>el.getClientRects().length);
    reveal(start, field || start);
  }
  for (const group of all('aside details')) {
    const summary=group.querySelector('summary');
    group.addEventListener('toggle',()=>{
      // Search and drawing shortcuts open the group and focus their own target.
      if (group.open && document.activeElement===summary) revealGroup(group,summary);
    });
  }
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
    if (reset) { clearReturn(); lastFind=null; sectionTarget=null; showStructure(); sidebar.scrollTop = 0; }
    else if (next && next.getClientRects().length) {
      if (active !== next) next.focus({ preventScroll: true });
      sidebar.scrollTop += next.getBoundingClientRect().top - y;
    } else sidebar.scrollTop = scroll;
    markSection();
  }
  new ResizeObserver(()=>{
    const active=document.activeElement;
    if (active.matches('#sizes input, #sizes select') && active.getClientRects().length) {
      reveal(active.closest('label') || active);
    }
    markSection();
  }).observe(sidebar);
  function openSection(name) {
    shortcuts.find(b => b.dataset.section === name)?.click();
  }
  // Re-index the current style when opening. A collapsed section or a
  // filtered part is searchable, an unavailable control is not.
  const finder=$('paramFinder'),query=$('paramQuery'),matches=$('paramMatches');
  const scope=$('paramScope'), clear=$('clearParamQuery'), elsewhere=$('findElsewhere');
  let fields=[],results=[],cursor=-1,lastFind=null;
  function indexField(input){
    const label=input.closest('label'),part=input.closest('[data-part]');
    const key=input.id.slice(4),manual=!!label?.classList.contains('pinned');
    const name=input.id==='bleed'?'出血线':input.id==='bleedMM'?'出血位':label.firstChild.textContent.trim();
    const group=part?.querySelector('strong').textContent ||
      input.closest('details')?.querySelector('summary span').textContent || $('sizeHeading').textContent;
    const value=input.type==='checkbox'?(input.checked?'开启':'关闭'):
      input.type==='text'?(input.value.trim() || '未填写'):app.fields.displayValue(input);
    const alias=({zsjg:'防尘翼高',hzcd2:'盒长 长度',hzkd2:'盒宽 宽度',hzgd2:'盒高 高度'})[key];
    // A shared heading like “粘口与盖舌” should not turn every glue
    // dimension into a match for “盖舌”. Only index actual part names.
    const context=part?group+' '+part.dataset.part:input.closest('#opening')?'开窗':
      input.id==='productName'?'标注':input.closest('#dims')?'尺寸':'';
    const direct=[name,app.B.labels[key],alias,manual?'手动':''].join(' ').toLowerCase();
    return {input,name,group,bucket:part?.dataset.part || group,value,manual,direct,terms:direct+' '+context};
  }
  function indexGroups(){
    fields=all('#sizes [id^="opt-"], #bleed, #bleedMM, #productName')
      .filter(input=>!input.disabled && !input.closest('[hidden]'))
      .map(indexField);
    const counts=new Map();
    for(const {bucket} of fields)counts.set(bucket,(counts.get(bucket) || 0)+1);
    scope.replaceChildren(new Option('全部参数',''));
    const manual=fields.filter(item=>item.manual).length;
    if(manual)scope.add(new Option('手动设置 ('+manual+')','manual'));
    for(const [bucket,count] of counts)scope.add(new Option(bucket+' ('+count+')',bucket));
  }
  function highlight(index){
    matches.children[cursor]?.setAttribute('aria-selected','false');
    cursor=index;
    const row=matches.children[index];
    $('findStatus').textContent=row?(index+1)+' / '+results.length+' 项　↑ ↓ 选择　Enter 定位':
      elsewhere.hidden?'当前款式没有匹配项，换个关键词试试':'当前范围没有匹配项';
    if(!row)return query.removeAttribute('aria-activedescendant');
    row.setAttribute('aria-selected','true');
    query.setAttribute('aria-activedescendant',row.id);
    if(finder.open)row.scrollIntoView({block:'nearest'});
  }
  function find(resumeId){
    const bucket=scope.value;
    const words=query.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const byGroup=bucket!=='' && bucket!=='manual';
    const hits=fields.filter(item=>words.every(word=>item.terms.includes(word)));
    results=bucket ? hits.filter(item=>byGroup ? item.bucket===bucket : item.manual) : hits;
    elsewhere.hidden=results.length>0 || !hits.length;
    if(!elsewhere.hidden)elsewhere.textContent='查看其他 '+hits.length+' 项';
    // Prefer the named part over another part's field that mentions it.
    const rank=item=>words.reduce((score,word)=>score+(item.bucket===word?2:item.direct.includes(word)?1:0),0);
    results.sort((a,b)=>rank(b)-rank(a));
    matches.replaceChildren();
    matches.classList.toggle('byGroup',byGroup);
    clear.hidden=!bucket && !query.value;
    query.placeholder=bucket?'在所选范围中查找':'输入参数名、部件或「手动」';
    cursor=-1;
    for(const [i,item] of results.entries()){
      const row=document.createElement('div'),name=document.createElement('span'),
        group=document.createElement('small'),value=document.createElement('span');
      row.id='paramMatch-'+i;
      row.setAttribute('role','option');
      row.setAttribute('aria-selected','false');
      name.textContent=item.name;
      group.textContent=byGroup?(item.manual?'手动':''):item.group+(item.manual?' · 手动':'');
      value.textContent=item.value;
      value.title=item.value;
      row.append(name,group,value);
      row.onclick=()=>go(i);
      matches.append(row);
    }
    matches.scrollTop=0;
    const index=results.findIndex(item=>item.input.id===resumeId);
    highlight(results.length?Math.max(0,index):-1);
  }
  function go(i){
    const item=results[i];
    if(!item)return;
    // Keep only the chosen search, never a stale DOM node or parameter value.
    lastFind={term:query.value.trim(),bucket:scope.value,id:item.input.id};
    finder.close();
    app.parameters.focusField(item.input);
  }
  function clearSearch(){
    lastFind=null;
    scope.value='';
    query.value='';
    find();
    query.focus();
  }
  clear.onclick=clearSearch;
  elsewhere.onclick=()=>{
    scope.value='';
    find();
    query.focus();
  };
  $('findParam').onclick=()=>{
    indexGroups();
    scope.value=lastFind?.bucket || '';
    query.value=lastFind?.term || '';
    finder.showModal();
    find(lastFind?.id);
    // A change to the structure or undo may have removed the last group.
    if(scope.selectedIndex<0 || !results.length)clearSearch();
    query.focus();
    query.select();
  };
  $('closeFinder').onclick=()=>finder.close();
  scope.onchange=()=>{find();query.focus();};
  query.oninput=()=>find();
  query.onkeydown=e=>{
    if(e.isComposing || e.keyCode===229)return;
    if(e.key==='Enter'){
      e.preventDefault();
      go(cursor);
    }else if(results.length && (e.key==='ArrowUp' || e.key==='ArrowDown')){
      e.preventDefault();
      highlight((cursor+(e.key==='ArrowUp'?-1:1)+results.length)%results.length);
    }
  };
  finder.addEventListener('close',()=>{
    if(finder.open)return;
    fields=[];
    results=[];
    matches.replaceChildren();
    query.removeAttribute('aria-activedescendant');
  });
  return {
    setSectionMode,
    showStructure,
    openSection,
    captureLocation,
    offerReturn,
    reveal,
    revealGroup,
    rebuildSidebar,
  };
};
