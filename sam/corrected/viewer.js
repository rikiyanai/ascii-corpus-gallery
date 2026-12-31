/* Display exact reviewed fields and existing model images, without authoring labels. */
(async function(){
 'use strict';
 const $=s=>document.querySelector(s), el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const json=async p=>{const r=await fetch(p,{cache:'no-store'});if(!r.ok)throw Error(`${p}: HTTP${r.status}`);return r.json();};
 const index=await json('index.json');
 let rows=index.records.flatMap(entry=>entry.sources||[]);
 if(index.records.some(entry=>!entry.sources))rows=(await json('../queue.json')).records;
 const sources=new Map(rows.map(r=>[r.id,r]));
 const loaded=index.records.filter(entry=>!entry.superseded_by).map(entry=>({entry,values:null}));
 let page=0,renderVersion=0;const pageSize=24;
 async function load(item){if(item.values)return;const entry=item.entry;
  const values={};for(const [role,path] of Object.entries(entry.links)){
   if(role==='view')continue;
   const r=await fetch(path);if(!r.ok)throw Error(`Reviewed ${role} unavailable`);
   values[role]=path.endsWith('.json')?await r.json():await r.text();
  }item.values=values;
 }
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
 function masks(parent,row,correction,annotation,sizeLabels,evidence){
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
      const context=new Set(instance.context||[]),regions=[...(annotation?.objects||[]),...(annotation?.passages||[])].filter(r=>context.has(r.oid||r.pid));
      const value={prompt:query.prompt,model_id:id,reviewed:instance,related_saved_regions:regions,source_level_size_evidence:sizeLabels,original_source_evidence:evidence,original_model_box:box,limit:'Original SAM proposal bounds; corrected interpretation is stored separately. Source-level evidence is not automatically linked to this mask.'};
      button.onmouseenter=()=>inspect(value,button);button.onfocus=()=>inspect(value,button);button.onclick=()=>inspect(value,button);stage.append(button);
     }
    }section.append(stage);
   }
   for(const instance of query.instances||[]){const box=el('div');box.append(el('strong',instance.disposition||instance.status||'Stored judgment'),el('p',instance.note||instance.read||''));fields(box,'Exact reviewed instance',instance);section.append(box);}
   fields(section,'Exact reviewed query',query);parent.append(section);
  }
 }
 async function render(){
  const version=++renderVersion,search=$('#search').value.toLowerCase(),kind=$('#kind').value,root=$('#cards'),panel=$('#inspector');
  const matches=loaded.filter(item=>(!kind||item.entry.kind===kind)&&(!search||JSON.stringify(item.values?item:item.entry).toLowerCase().includes(search)));
  page=Math.min(page,Math.max(0,Math.ceil(matches.length/pageSize)-1));
  const selected=matches.slice(page*pageSize,(page+1)*pageSize);
  $('#status').textContent='Loading reviewed page…';await Promise.all(selected.map(load));if(version!==renderVersion)return;
  document.body.append(panel);panel.hidden=true;root.replaceChildren();
  for(const {entry,values} of selected){
   const card=el('article');card.className='packet';card.id=entry.id;card.append(el('h2',entry.piece_ids.join(' · ')),el('p',entry.semantic_judgment));if(values.annotation?.whole_picture?.caption)card.append(el('p',values.annotation.whole_picture.caption));const limit=el('p',entry.remaining);limit.className='uncertainty';card.append(limit);
   for(const pid of entry.piece_ids){const row=sources.get(pid);if(!row)continue;art(card,row,values.annotation);if(values.corrections)masks(card,row,values.corrections,values.annotation,values.size_labels,values.evidence);}
   if(entry.links.view){const a=el('a','Exact reviewed boxed view');a.href=entry.links.view;card.append(a);}
   if(values.size_labels){card.append(el('h3','Reviewed drawing size and depicted depth'));const p=el('pre',JSON.stringify(values.size_labels,null,2));p.className='fields';card.append(p);}
   if(values.group_report){card.append(el('h3','Reviewed group comparison'));const p=el('pre',values.group_report);p.className='report';card.append(p);}
   for(const [role,path] of Object.entries(entry.links)){const a=el('a',role.replaceAll('_',' '));a.href=path;card.append(el('span',' · '),a);}
   fields(card,'Original evidence and approval limits',values.evidence);fields(card,'Exact reviewed annotation and skill links',values.annotation);fields(card,'Independent review',values.review);const h=el('p',JSON.stringify(entry.hashes));h.className='hash';card.append(h);root.append(card);
  }$('#status').textContent=matches.length+' independently reviewed packets'+(matches.length?` · ${page*pageSize+1}–${Math.min((page+1)*pageSize,matches.length)}`:'');$('#previous').disabled=page===0;$('#next').disabled=(page+1)*pageSize>=matches.length;
 }
 $('#search').value=new URLSearchParams(location.search).get('source')||'';
 const run=()=>render().catch(error=>{$('#status').textContent='Could not load reviewed page: '+error.message;});
 $('#search').oninput=()=>{page=0;run();};$('#kind').onchange=()=>{page=0;run();};$('#previous').onclick=()=>{page--;run();};$('#next').onclick=()=>{page++;run();};await render();
})().catch(error=>{document.querySelector('#status').textContent='Could not load reviewed files: '+error.message;});
