// Reusable form controls: tooltips, the see-through dropdown, checkboxes and sliders.

export const $=id=>document.getElementById(id);
export function el(tag,cls){const e=document.createElement(tag);if(cls)e.className=cls;return e;}
/* ---------- Tooltips: the ? button shows on hover or focus, and toggles on tap ---------- */
export function closeTips(){document.querySelectorAll('.info[aria-expanded="true"]').forEach(b=>b.setAttribute('aria-expanded','false'));}
document.addEventListener('click',e=>{if(!e.target.closest('.info'))closeTips();});
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  closeTips();
  const a=document.activeElement;if(a&&a.classList&&a.classList.contains('info'))a.blur();
});

/* ---------- Custom dropdown: replaces a <select>'s popup (which the browser draws opaque) with a see-through list.
   The real <select> stays in the DOM, hidden, and remains the source of truth (value, change events). ---------- */
export function enhanceSelect(sel){
  if(sel._dd){sel._dd();return;}
  const wrap=el('div','dd'),btn=el('button','ddBtn'),list=el('ul','ddList');
  btn.type='button';btn.setAttribute('aria-haspopup','listbox');btn.setAttribute('aria-expanded','false');
  const lab=sel.id&&document.querySelector('label[for="'+sel.id+'"]');
  if(lab){lab.id=lab.id||'lbl_'+sel.id;btn.setAttribute('aria-labelledby',lab.id);}else if(sel.getAttribute('aria-label'))btn.setAttribute('aria-label',sel.getAttribute('aria-label'));
  list.setAttribute('role','listbox');list.hidden=true;
  sel.parentNode.insertBefore(wrap,sel);wrap.append(btn,list,sel);sel.classList.add('ddNative');sel.tabIndex=-1;sel.setAttribute('aria-hidden','true');
  let hi=-1;
  const items=()=>[...list.children];
  const mark=()=>items().forEach((li,i)=>{li.setAttribute('aria-selected',i===sel.selectedIndex);li.classList.toggle('hi',i===hi);});
  const refresh=()=>{
    if(list.children.length!==sel.options.length||items().some((li,i)=>li.textContent!==sel.options[i].textContent)){
      list.textContent='';[...sel.options].forEach((o,i)=>{const li=el('li');li.setAttribute('role','option');li.textContent=o.textContent;li.dataset.i=i;list.append(li);});
    }
    const o=sel.options[sel.selectedIndex];btn.textContent=o?o.textContent:'';mark();
  };
  const isOpen=()=>!list.hidden;
  const close=()=>{list.hidden=true;btn.setAttribute('aria-expanded','false');};
  const open=()=>{
    closeDropdowns();refresh();hi=sel.selectedIndex;mark();list.hidden=false;btn.setAttribute('aria-expanded','true');
    list.classList.remove('up');if(list.getBoundingClientRect().bottom>innerHeight-8)list.classList.add('up');
    const cur=items()[hi];if(cur)cur.scrollIntoView({block:'nearest'});
  };
  const choose=i=>{close();if(i<0||i===sel.selectedIndex){btn.focus();return;}sel.selectedIndex=i;sel.dispatchEvent(new Event('change',{bubbles:true}));refresh();btn.focus();};
  btn.addEventListener('click',()=>isOpen()?close():open());
  list.addEventListener('click',e=>{const li=e.target.closest('li');if(li)choose(+li.dataset.i);});
  list.addEventListener('pointermove',e=>{const li=e.target.closest('li');if(li&&+li.dataset.i!==hi){hi=+li.dataset.i;mark();}});
  btn.addEventListener('keydown',e=>{
    const n=sel.options.length;
    if(e.key==='Escape'&&isOpen()){close();e.preventDefault();}
    else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!isOpen())open();else{hi=Math.max(0,Math.min(n-1,hi+(e.key==='ArrowDown'?1:-1)));mark();items()[hi].scrollIntoView({block:'nearest'});}}
    else if((e.key==='Enter'||e.key===' ')&&isOpen()){e.preventDefault();choose(hi);}
    else if(e.key==='Tab')close();
  });
  const d=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value');   // keep the label in step when code sets .value
  Object.defineProperty(sel,'value',{get(){return d.get.call(sel);},set(v){d.set.call(sel,v);refresh();}});
  sel.addEventListener('change',refresh);
  sel._dd=refresh;sel._ddClose=close;wrap._close=close;
  refresh();
}
export function closeDropdowns(){document.querySelectorAll('.dd').forEach(w=>w._close&&w._close());}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.dd'))closeDropdowns();});
/* ---------- Checkbox with a "?" tooltip, same look as the sliders' ---------- */
export function wireInfo(b){b.addEventListener('click',()=>{const on=b.getAttribute('aria-expanded')==='true';closeTips();b.setAttribute('aria-expanded',on?'false':'true');});}
export function addCheck(parent,o){
  const row=el('div','row'),lw=el('div','lw'),l=el('label','check'),ck=el('input');
  ck.type='checkbox';ck.id=o.id;ck.checked=!!o.checked;l.htmlFor=o.id;l.style.margin='0';l.append(ck,document.createTextNode(o.label));lw.append(l);
  if(o.tip){
    const b=el('button','info'),tp=el('span','tip');
    b.type='button';b.textContent='?';b.setAttribute('aria-label','About '+o.label);b.setAttribute('aria-expanded','false');
    tp.id='tip_'+o.id;tp.setAttribute('role','tooltip');tp.textContent=o.tip;b.setAttribute('aria-describedby',tp.id);
    wireInfo(b);lw.append(b,tp);
  }
  row.append(lw);parent.append(row);
  ck.addEventListener('change',()=>o.onChange(ck.checked));
  return {row,ck};
}
/* ---------- Slider factory ---------- */
export function addSlider(parent,o){
  const row=el('div','row'),head=el('div','rowHead'),lab=el('label'),out=el('output'),inp=el('input');
  lab.htmlFor=o.id;lab.textContent=o.label;out.htmlFor=o.id;
  inp.type='range';inp.id=o.id;
  const lr=o.log?Math.log(o.max/o.min):0;
  if(o.log){inp.min=0;inp.max=1;inp.step=.0005;}else{inp.min=o.min;inp.max=o.max;inp.step=o.step;}
  const dec=o.step?((String(o.step).split('.')[1]||'').length):0;
  let numIn=null;   // editable value box, used instead of the read-only value when o.editable is set
  const show=v=>{if(numIn){numIn.value=String(+v.toFixed(6));return;}out.textContent=(o.fmt?o.fmt(v):v.toFixed(dec))+(o.unit||'');};
  const read=()=>{let v=o.log?o.min*Math.exp(lr*(+inp.value)):+inp.value;if(o.round)v=o.round(v);return v;};
  const set=v=>{inp.value=o.log?Math.log(v/o.min)/lr:v;show(v);};
  inp.addEventListener('input',()=>{const v=read();show(v);o.onInput(v);});
  const lw=el('div','lw');let cb=null;
  if(o.tick){cb=el('input','tick');cb.type='checkbox';cb.id='tick_'+o.id;cb.checked=o.tick.checked;cb.title=o.tick.title;
    cb.setAttribute('aria-label',o.tick.title);cb.addEventListener('change',o.tick.onChange);lw.append(cb);}
  lw.append(lab);
  if(o.tip){
    const b=el('button','info'),tp=el('span','tip');
    b.type='button';b.textContent='?';b.setAttribute('aria-label','About '+o.label);b.setAttribute('aria-expanded','false');
    tp.id='tip_'+o.id;tp.setAttribute('role','tooltip');tp.textContent=o.tip;b.setAttribute('aria-describedby',tp.id);
    b.addEventListener('click',()=>{const on=b.getAttribute('aria-expanded')==='true';closeTips();b.setAttribute('aria-expanded',on?'false':'true');});
    lw.append(b,tp);
  }
  if(o.editable){
    numIn=el('input','num');numIn.type='number';numIn.id=o.id+'_num';numIn.min=o.min;numIn.max=o.max;numIn.step=o.step;
    numIn.setAttribute('aria-label',o.label+' value');
    numIn.addEventListener('change',()=>{
      let v=parseFloat(numIn.value);if(!isFinite(v)){show(read());return;}
      v=Math.min(o.max,Math.max(o.min,v));set(v);o.onInput(v);
    });
  }
  head.append(lw,numIn||out);row.append(head,inp);parent.append(row);
  set(o.value);
  return {set,cb,row};
}
