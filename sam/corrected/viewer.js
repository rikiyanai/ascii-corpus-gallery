/* Display exact reviewed fields and existing model images, without authoring labels. */
(async function(){
 'use strict';
 const $=s=>document.querySelector(s), el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const json=async p=>{const r=await fetch(p,{cache:'no-store'});if(!r.ok)throw Error(`${p}: HTTP${r.status}`);return r.json();};
 const index=await json('index.json');
 let rows=index.records.flatMap(entry=>entry.sources||[]);
 if(index.records.some(entry=>!entry.sources))rows=(await json('../queue.json')).records;
 const sources=new Map(rows.map(r=>[r.id,r]));
 const loaded=await Promise.all(index.records.map(async entry=>{
  const values={};for(const [role,path] of Object.entries(entry.links)){
   if(role==='view')continue;
   const r=await fetch(path);if(!r.ok)throw Error(`Reviewed ${role} unavailable`);
   values[role]=path.endsWith('.json')?await r.json():await r.text();
  }return {entry,values};
 }));
 function fields(parent,title,value){if(value===undefined)return;const d=el('details'),p=el('pre',typeof value==='string'?value:JSON.stringify(value,null,2));p.className='fields';d.append(el('summary',title),p);parent.append(d);}
 function inspect(value,button){const panel=$('#inspector'),stage=button?.closest('.stage')||document.querySelector('.stage:hover');document.querySelectorAll('.highlight.selected').forEach(n=>n.classList.remove('selected'));if(window.innerWidth<1000&&stage)stage.insertAdjacentElement('afterend',panel);else document.body.append(panel);panel.hidden=false;panel.replaceChildren(el('button','Close'),el('pre',JSON.stringify(value,null,2)));panel.firstChild.onclick=()=>{panel.hidden=true;button?.classList.remove('selected');};button?.classList.add('selected');}
 function fit(stage,img){stage.style.width=Math.min(850,Math.max(240,img.naturalWidth))+'px';}
 function art(parent,row,annotation){
  const result=row.results?.[0],path=result?.source||row.image;
  if(!path)return;
  const stage=el('div');stage.className='stage';const img=el('img');img.loading='lazy';img.src=new URL(path,new URL('../',location.href));img.alt=row.label+' original model input';stage.append(img);
  img.onload=()=>{fit(stage,img);for(const object of annotation?.objects||[]){
   const b=object.bbox_px;if(!Array.isArray(b)||b.length!==4)continue;
   // Object coordinates refer to the annotation's bound native view. Only
   // overlay when its dimensions agree with the displayed image.
   const stated=annotation.image_size||annotation.media?.size;
   if(!stated||stated[0]!==img.naturalWidth||stated[1]!==img.naturalHeight)continue;
   const button=el('button');button.className='highlight';button.setAttribute('aria-label',object.label||object.oid);
   button.style.cssText=`left:${100*b[0]/stated[0]}%;top:${100*b[1]/stated[1]}%;width:${100*(b[2]-b[0])/stated[0]}%;height:${100*(b[3]-b[1])/stated[1]}%`;
   const value={object,passages:(annotation.passages||[]).filter(p=>(p.depicts||[]).includes(object.oid))};
   button.onmouseenter=()=>inspect(value,button);button.onfocus=()=>inspect(value,button);button.onclick=()=>inspect(value,button);stage.append(button);
  }};parent.append(stage);
 }
 function masks(parent,row,correction){
  for(const query of correction?.queries||[]){
   const section=el('section');section.className='mask';section.append(el('h3',query.prompt||query.query||query.q));
   const result=(row.results||[]).find(r=>r.prompt===query.prompt);
   if(result?.overlay){
    const stage=el('div');stage.className='stage';const img=el('img');img.loading='lazy';img.src=new URL(result.overlay,new URL('../',location.href));img.alt=query.prompt+' original SAM mask overlay';img.onload=()=>fit(stage,img);stage.append(img);
    for(const instance of query.instances||[]){
     const ids=instance.ids||(instance.id===undefined?[]:[instance.id]);
     for(const id of ids){const box=(result.boxes||[]).find(b=>b.model_id===id);if(!box||box.empty_mask)continue;
      const [x,y,w,h]=box.xywh,button=el('button');button.className='highlight';button.style.cssText=`left:${x*100}%;top:${y*100}%;width:${w*100}%;height:${h*100}%`;
      button.setAttribute('aria-label',`${query.prompt} mask ${id}: ${instance.disposition||instance.status||'reviewed judgment'}`);
      const value={prompt:query.prompt,model_id:id,reviewed:instance,original_model_box:box,limit:'Original SAM proposal bounds; corrected interpretation is stored separately.'};
      button.onmouseenter=()=>inspect(value,button);button.onfocus=()=>inspect(value,button);button.onclick=()=>inspect(value,button);stage.append(button);
     }
    }section.append(stage);
   }
   for(const instance of query.instances||[]){const box=el('div');box.append(el('strong',instance.disposition||instance.status||'Stored judgment'),el('p',instance.note||instance.read||''));fields(box,'Exact reviewed instance',instance);section.append(box);}
   fields(section,'Exact reviewed query',query);parent.append(section);
  }
 }
 function render(){
  const search=$('#search').value.toLowerCase(),kind=$('#kind').value,root=$('#cards'),panel=$('#inspector');document.body.append(panel);panel.hidden=true;root.replaceChildren();let count=0;
  for(const {entry,values} of loaded){
   if(kind&&entry.kind!==kind)continue;
   if(search&&!JSON.stringify({entry,values}).toLowerCase().includes(search))continue;
   const card=el('article');card.className='packet';card.id=entry.id;card.append(el('h2',entry.piece_ids.join(' · ')),el('p',entry.semantic_judgment));if(values.annotation?.whole_picture?.caption)card.append(el('p',values.annotation.whole_picture.caption));const limit=el('p',entry.remaining);limit.className='uncertainty';card.append(limit);
   for(const pid of entry.piece_ids){const row=sources.get(pid);if(!row)continue;art(card,row,values.annotation);if(values.corrections)masks(card,row,values.corrections);}
   if(entry.links.view){const a=el('a','Exact reviewed boxed view');a.href=entry.links.view;card.append(a);}
   if(values.size_labels){card.append(el('h3','Reviewed drawing size and depicted depth'));const p=el('pre',JSON.stringify(values.size_labels,null,2));p.className='fields';card.append(p);}
   if(values.group_report){card.append(el('h3','Reviewed group comparison'));const p=el('pre',values.group_report);p.className='report';card.append(p);}
   for(const [role,path] of Object.entries(entry.links)){const a=el('a',role.replaceAll('_',' '));a.href=path;card.append(el('span',' · '),a);}
   fields(card,'Original evidence and approval limits',values.evidence);fields(card,'Exact reviewed annotation and skill links',values.annotation);fields(card,'Independent review',values.review);const h=el('p',JSON.stringify(entry.hashes));h.className='hash';card.append(h);root.append(card);count++;
  }$('#status').textContent=count+' independently reviewed packets';
 }
 $('#search').value=new URLSearchParams(location.search).get('source')||'';
 $('#search').oninput=render;$('#kind').onchange=render;render();
})().catch(error=>{document.querySelector('#status').textContent='Could not load reviewed files: '+error.message;});
