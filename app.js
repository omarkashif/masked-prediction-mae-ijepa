"use strict";
const $=id=>document.getElementById(id);
const N=14, TOTAL=N*N, SZ=280;
const photos={};
function loadImage(src){return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=src;});}
function rng(seed){let state=seed>>>0;return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};}
function square(ctx,img,size){const side=Math.min(img.naturalWidth,img.naturalHeight);ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,size,size);}
function permutation(rand){const list=Array.from({length:TOTAL},(_,i)=>i);for(let i=TOTAL-1;i>0;i--){const j=Math.floor(rand()*(i+1));[list[i],list[j]]=[list[j],list[i]];}return list;}
function maeMask(ratio,seed){const order=permutation(rng(seed));const count=Math.round(TOTAL*ratio/100);const targets=new Set(order.slice(0,count));return {target:targets,visible:new Set(order.slice(count)),blocks:[]};}
function blockMask(size,count,contextSide,seed){
 const rand=rng(seed);
 for(let attempt=0;attempt<500;attempt++){
   const blocks=[],target=new Set(),visible=new Set();
   for(let b=0;b<count;b++){const x=Math.floor(rand()*(N-size+1)),y=Math.floor(rand()*(N-size+1));blocks.push({x,y,size});for(let r=y;r<y+size;r++)for(let c=x;c<x+size;c++)target.add(r*N+c);}
   const x=Math.floor(rand()*(N-contextSide+1)),y=Math.floor(rand()*(N-contextSide+1));
   for(let r=y;r<y+contextSide;r++)for(let c=x;c<x+contextSide;c++)if(!target.has(r*N+c))visible.add(r*N+c);
   if(visible.size>=4)return {target,visible,blocks};
 }
 // Degenerate samples are rejected; this fallback preserves the same block size/count and at least some context.
 const blocks=Array.from({length:count},()=>({x:0,y:0,size}));
 const target=new Set(),visible=new Set();for(let r=0;r<N;r++)for(let c=0;c<N;c++){if(r<size&&c<size)target.add(r*N+c);else if(r<contextSide&&c<contextSide)visible.add(r*N+c);}
 return {target,visible,blocks};
}
function drawMask(canvas,img,mask,view){
 const ctx=canvas.getContext("2d");const w=canvas.width;const p=w/N;
 ctx.clearRect(0,0,w,w);square(ctx,img,w);
 for(let i=0;i<TOTAL;i++){
   const x=(i%N)*p,y=Math.floor(i/N)*p;const target=mask.target.has(i),visible=mask.visible.has(i);
   if(view==="context"&&!visible){ctx.fillStyle=target?"#294748":"#162a30";ctx.fillRect(x,y,p,p);if(target){ctx.strokeStyle="#e9b568";ctx.lineWidth=.8;ctx.strokeRect(x+.6,y+.6,p-1.2,p-1.2);}}
   if(view==="maeTarget"&&!target){ctx.fillStyle="#233b40";ctx.fillRect(x,y,p,p);}
   if(view==="jepaTarget"){ctx.fillStyle=target?"#fbba4c3b":"#10252b8c";ctx.fillRect(x,y,p,p);}
   ctx.strokeStyle=view==="context"&&visible?"#e7fff0a0":"#ffffff23";ctx.lineWidth=.55;ctx.strokeRect(x+.3,y+.3,p-.6,p-.6);
 }
 if(mask.blocks.length&&(view==="context"||view==="jepaTarget")){
  ctx.lineWidth=2;ctx.strokeStyle="#f1bc64";for(const b of mask.blocks){ctx.strokeRect(b.x*p+1,b.y*p+1,b.size*p-2,b.size*p-2);if(view==="jepaTarget"){let index=mask.blocks.indexOf(b)+1;ctx.font="bold 11px system-ui";ctx.fillStyle="#193337";ctx.fillRect(b.x*p+2,b.y*p+2,18,17);ctx.fillStyle="#ffe1a3";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(String(index),b.x*p+11,b.y*p+10);}}
 }
}
let maskSeed=3461;
function renderMask(){
 const img=photos[$("photo").value]||photos.china;if(!img)return;
 const ratio=+$("mae-ratio").value,size=+$("jepa-size").value,count=+$("jepa-blocks").value,context=+$("jepa-context").value;
 $("mae-ratio-out").textContent=ratio+"%";$("jepa-size-out").textContent=size+" × "+size+" ("+(100*size*size/TOTAL).toFixed(0)+"%)";$("jepa-blocks-out").textContent=count;$("jepa-context-out").textContent=context+" × "+context;
 const mae=maeMask(ratio,maskSeed),jepa=blockMask(size,count,context,maskSeed^0xBEEF);
 drawMask($("mae-input"),img,mae,"context");drawMask($("mae-target"),img,mae,"maeTarget");drawMask($("jepa-input"),img,jepa,"context");drawMask($("jepa-target"),img,jepa,"jepaTarget");
 $("mae-visible").textContent=mae.visible.size;$("mae-masked").textContent=mae.target.size;$("jepa-visible").textContent=jepa.visible.size;$("jepa-masked").textContent=jepa.target.size;$("jepa-unused").textContent=TOTAL-jepa.visible.size-jepa.target.size;
 $("mask-note").textContent="Simplified square-block sampling; I-JEPA uses random scales and aspect ratios. "+(count*size*size-jepa.target.size)+" overlapping target-patch memberships (counted once in unique target). Target patches are removed from context. No model is run.";
}
["mae-ratio","jepa-size","jepa-blocks","jepa-context"].forEach(id=>$(id).addEventListener("input",renderMask));
$("photo").addEventListener("change",renderMask);
$("resample").addEventListener("click",()=>{maskSeed=(maskSeed+104729)>>>0;renderMask();});
$("reset").addEventListener("click",()=>{Object.entries({"mae-ratio":75,"jepa-size":6,"jepa-blocks":4,"jepa-context":13}).forEach(([id,value])=>$(id).value=value);$("photo").value="china";maskSeed=3461;renderMask();});
$("upload").addEventListener("change",async e=>{
 const file=e.target.files[0];if(!file)return;
 if(file.size>20*1024*1024){alert("Please choose an image under 20 MB.");e.target.value="";return;}
 try{const data=await new Promise((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=reject;f.readAsDataURL(file);});photos.custom=await loadImage(data);$("photo").querySelector('[value="custom"]').hidden=false;$("photo").value="custom";renderMask();}catch(err){alert("This image could not be opened. Try a JPG, PNG or WebP.");}
 e.target.value="";
});

const steps=[
 {name:"Mask",title:"Create the prediction problem",description:"MAE selects random hidden patches. I-JEPA selects larger target blocks and a context block, excluding all overlap with the targets. The full image also goes to I-JEPA’s target encoder.",formula:"Context C ∩ target Bᵢ = ∅"},
 {name:"Encode",title:"Encode the visible context",description:"Both primary encoders process only context patches. In I-JEPA, the parallel EMA target encoder processes the full image before we select the desired target features.",formula:"sₓ = fθ(xC)     |     sᵧ = fθ̄(x)"},
 {name:"Predict",title:"Supply the missing locations",description:"MAE's decoder takes visible embeddings and positional mask tokens, predicting missing RGB patches. I-JEPA’s predictor uses the context embeddings and positional mask tokens for each target block to predict feature vectors.",formula:"MAE: p̂ᵢ = d(sₓ, posᵢ)     |     I-JEPA: ŝᵢ = gφ(sₓ, posᵢ)"},
 {name:"Compare",title:"Compute two different losses",description:"MAE compares predicted pixels with the actual masked image patches. I-JEPA compares predicted representations with the corresponding target-encoder outputs. The target features are detached from backpropagation.",formula:"MAE: mean ‖p̂ᵢ − pᵢ‖²     |     I-JEPA: mean over blocks Σ ‖ŝᵢ − sᵢ‖²"},
 {name:"Update",title:"Learn without image labels",description:"Gradient descent updates MAE’s encoder and decoder, and I-JEPA’s context encoder and predictor. I-JEPA updates the target encoder by an EMA of the context encoder, maintaining a slowly changing prediction target.",formula:"θ̄ ← τ θ̄ + (1 − τ) θ"}
];
let step=0,mode="train",timer=null;
function node(title,sub,stage){let cls=mode==="eval"?"done":stage===step?"active":stage<step?"done":"";return '<div class="node '+cls+'"><b>'+title+'</b><small>'+sub+'</small></div>';}
const arrow='<span class="arrow" aria-hidden="true">→</span>';
function flow(nodes){return '<div class="flow-line">'+nodes.join(arrow)+'</div>';}
function row(model,content){return '<div class="arch-row '+(model==="MAE"?"mae":"jepa")+'"><span class="model-tag '+(model==="MAE"?"mae-tag":"jepa-tag")+'">'+model+'</span><div class="pipeline">'+content+'</div></div>';}
function stop(){if(timer!==null){clearInterval(timer);timer=null;}$("play").textContent="Play sequence";$("play").setAttribute("aria-label","Play walkthrough");}
function renderArch(){
 $("train-mode").classList.toggle("active",mode==="train");$("eval-mode").classList.toggle("active",mode==="eval");
 $("train-mode").setAttribute("aria-pressed",mode==="train");$("eval-mode").setAttribute("aria-pressed",mode==="eval");
 $("step-controls").hidden=mode==="eval";$("play").hidden=mode==="eval";
 if(mode==="eval"){
  $("arch-stage").innerHTML=row("MAE",flow([node("Full image","All patches",0),node("Encoder","Pretrained weights",0),node("Task head","Linear probe / fine-tune",0)]))+row("I-JEPA",flow([node("Full image","All patches",0),node("Target encoder","EMA weights",0),node("Average pool","Global image vector",0),node("Task head","Linear probe / fine-tune",0)]));
  $("step-kicker").textContent="Downstream evaluation";$("step-title").textContent="The pretraining heads are not required."; $("step-description").textContent="The MAE decoder and I-JEPA predictor are discarded for standard downstream recognition. A linear probe freezes encoder weights and trains a linear classifier; fine-tuning adapts some or all pretrained weights. The original I-JEPA paper uses its target encoder for evaluation."; $("step-formula").textContent="";return;
 }
 $("steps").innerHTML=steps.map((s,i)=>'<button class="step '+(i===step?'active':'')+'" data-step="'+i+'" aria-pressed="'+(i===step)+'">'+(i+1)+'. '+s.name+'</button>').join("");
 $("prev").disabled=step===0;$("next").disabled=step===steps.length-1;
 const mTop=flow([node("Visible patches","Random mask",0),node("Encoder","Visible tokens",1),node("Decoder","+ positional mask tokens",2),node("Predicted pixels","p̂",2)]);
 const mBottom=flow([node("Original image","Full image",0),node("Select masked pixels","Ground-truth target p",3)]);
 const jTop=flow([node("Context patches","Target overlap removed",0),node("Context encoder","fθ",1),node("Predictor","+ target positions",2),node("Predicted features","ŝ",2)]);
 const jBottom=flow([node("Full image","All patches",0),node("Target encoder","fθ̄ · stop gradient",1),node("Select target vectors","Ground-truth features s",3)]);
 function merge(top,bottom,label,sub){
   return '<div class="training-flow"><div class="branch-stack">'+top+bottom+'</div><div class="merge" aria-hidden="true"></div>'+node(label,sub,3).replace('class="node ','class="node loss-box ')+'</div>';
 }
 $("arch-stage").innerHTML=row("MAE",merge(mTop,mBottom,"Pixel loss","‖p̂ − p‖²")+'<div class="branch-note '+(step===4?'update-highlight':'')+'"><b>Update:</b> gradients update the encoder and decoder.</div>')+row("I-JEPA",merge(jTop,jBottom,"Feature loss","‖ŝ − s‖²")+'<div class="branch-note '+(step===4?'update-highlight':'')+'"><b>Update:</b> gradients update the context encoder and predictor; the target encoder is updated through EMA.</div>');
 const current=steps[step];$("step-kicker").textContent="Training · step "+(step+1)+" of "+steps.length;$("step-title").textContent=current.title;$("step-description").textContent=current.description;$("step-formula").textContent=current.formula;
}
function setStep(s,manual=true){if(manual)stop();step=Math.max(0,Math.min(steps.length-1,s));renderArch();}
$("steps").addEventListener("click",e=>{const b=e.target.closest("[data-step]");if(b)setStep(+b.dataset.step);});
$("prev").addEventListener("click",()=>setStep(step-1));$("next").addEventListener("click",()=>setStep(step+1));
$("play").addEventListener("click",()=>{if(timer!==null){stop();return;}if(step===steps.length-1)setStep(0,false);$("play").textContent="Pause sequence";$("play").setAttribute("aria-label","Pause walkthrough");timer=setInterval(()=>{if(step===steps.length-1){stop();return;}setStep(step+1,false);if(step===steps.length-1)stop();},2100);});
$("train-mode").addEventListener("click",()=>{mode="train";stop();renderArch();});$("eval-mode").addEventListener("click",()=>{mode="eval";stop();renderArch();});
renderArch();

const F=192, G=8;
function rawPhoto(img){const c=document.createElement("canvas");c.width=F;c.height=F;const ctx=c.getContext("2d",{willReadFrequently:true});square(ctx,img,F);return ctx.getImageData(0,0,F,F);}
function feature(data){const bins=new Float64Array(G*G),stride=F/G;for(let y=0;y<F;y++)for(let x=0;x<F;x++){const i=4*(y*F+x);bins[Math.floor(y/stride)*G+Math.floor(x/stride)]+=(.299*data[i]+.587*data[i+1]+.114*data[i+2])/(stride*stride*255);}
 const mean=bins.reduce((a,b)=>a+b,0)/bins.length;const sd=Math.sqrt(bins.reduce((s,x)=>s+(x-mean)**2,0)/bins.length);return Float64Array.from(bins,x=>sd>1e-10?(x-mean)/sd:0);}
function heat(canvas,values){const ctx=canvas.getContext("2d"),p=F/G;for(let i=0;i<values.length;i++){const t=Math.max(-1,Math.min(1,values[i]/2.5));const zero=[239,238,222],extreme=t<0?[20,111,125]:[204,92,42];ctx.fillStyle="rgb("+zero.map((x,j)=>Math.round(x+Math.abs(t)*(extreme[j]-x))).join(",")+")";ctx.fillRect(i%G*p,Math.floor(i/G)*p,p,p);ctx.strokeStyle="#ffffff55";ctx.strokeRect(i%G*p+.5,Math.floor(i/G)*p+.5,p-1,p-1);}}
function cosineDistance(a,b){let dot=0,aa=0,bb=0;for(let i=0;i<a.length;i++){dot+=a[i]*b[i];aa+=a[i]*a[i];bb+=b[i]*b[i];}if(aa<1e-10&&bb<1e-10)return 0;if(aa<1e-10||bb<1e-10)return .5;return Math.max(0,Math.min(1,(1-dot/Math.sqrt(aa*bb))/2));}
function renderFeature(){
 if(!photos.china||!photos.flower)return;
 const name=$("ref-photo").value,other=$("variation").value==="other",tone=+$("tone").value,brightness=+$("brightness").value,noise=+$("noise").value;
 ["tone","brightness","noise"].forEach(id=>$(id).disabled=other);
 $("tone-out").textContent=(tone>0?"+":"")+tone;$("brightness-out").textContent=(brightness>0?"+":"")+brightness;$("noise-out").textContent=noise;
 const a=rawPhoto(photos[name]),b=rawPhoto(photos[other?(name==="china"?"flower":"china"):name]);
 const rand=rng(60031);let sum=0;
 for(let i=0;i<b.data.length;i+=4){if(!other){const perturb=(rand()+rand()+rand()-1.5)*noise*2;b.data[i]+=.65*tone+brightness+perturb;b.data[i+1]+=brightness-.15*tone+perturb;b.data[i+2]+=-.65*tone+brightness+perturb;}for(let j=0;j<3;j++)sum+=(a.data[i+j]-b.data[i+j])**2;}
 $("ref-image").getContext("2d").putImageData(a,0,0);$("changed-image").getContext("2d").putImageData(b,0,0);
 const fa=feature(a.data),fb=feature(b.data),pixels=Math.sqrt(sum/(F*F*3))/255,features=cosineDistance(fa,fb);
 heat($("ref-feature"),fa);heat($("changed-feature"),fb);$("pixel-score").textContent=pixels.toFixed(3);$("feature-score").textContent=features.toFixed(3);$("pixel-bar").style.width=pixels*100+"%";$("feature-bar").style.width=features*100+"%";
}
["ref-photo","variation","tone","brightness","noise"].forEach(id=>$(id).addEventListener(id==="ref-photo"||id==="variation"?"change":"input",renderFeature));
$("feature-reset").addEventListener("click",()=>{Object.entries({"ref-photo":"flower",variation:"same",tone:40,brightness:20,noise:25}).forEach(([id,value])=>$(id).value=value);renderFeature();});

const benches={
 linear:{title:"Frozen encoder · linear classification",desc:"Train only a linear classifier on all ImageNet-1K training labels.",values:{"ViT-B/16":[68.0,72.9,1600,600],"ViT-L/16":[76.0,77.5,1600,600],"ViT-H/14":[77.2,79.3,1600,300]},note:"I-JEPA has higher reported linear-probe accuracy for this backbone, with fewer pretraining epochs. Schedules differ, so this is not a fully controlled target-space ablation."},
 lowshot:{title:"Limited supervision · 1% of labels",desc:"Each method uses its better reported adaptation protocol: fine-tuning or linear probing.",values:{"ViT-L/16":[67.1,69.4,1600,600],"ViT-H/14":[71.5,73.3,1600,300]},note:"I-JEPA improves reported top-1 accuracy in this limited-label setting. The methods may use different downstream adaptation procedures and pretraining schedules."},
 ablation:{title:"Changing the prediction target · ViT-L/16",desc:"I-JEPA architecture variants, evaluated by linear probe on 1% of ImageNet-1K labels.",values:{"ViT-L/16":[40.7,66.9,800,500]},note:"The pixel-target variant is an I-JEPA ablation, not the MAE baseline. The original study reports a strong advantage for learned target-encoder features, despite fewer pretraining epochs in this comparison."}
};
let benchmark="linear";
function renderResults(){
 const b=benches[benchmark],scale=$("scale").value,row=b.values[scale];if(!row)return;
 $("result-title").textContent=b.title;$("result-desc").textContent=b.desc;
 const labels=benchmark==="ablation"?["Pixel targets","Latent targets"]:["MAE","I-JEPA"];
 $("chart").innerHTML=labels.map((label,i)=>'<div class="chart-row"><div class="chart-label">'+label+'<small>'+row[i+2]+' pretraining epochs</small></div><div class="bar-track" aria-label="'+label+': '+row[i].toFixed(1)+' percent"><div class="bar-fill '+(i?"jepa-fill":"mae-fill")+'" style="width:'+row[i]+'%">'+row[i].toFixed(1)+'%</div></div></div>').join("")+'<div class="chart-row"><div></div><div class="axis"><span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></div></div>';
 $("delta").textContent="+"+(row[1]-row[0]).toFixed(1)+" pp";$("result-note").textContent=b.note;
}
function selectBenchmark(name){
 benchmark=name;document.querySelectorAll("[data-bench]").forEach(b=>{b.classList.toggle("active",b.dataset.bench===name);b.setAttribute("aria-pressed",b.dataset.bench===name);});
 $("scale").innerHTML=Object.keys(benches[name].values).map(v=>'<option>'+v+'</option>').join("");$("scale").selectedIndex=$("scale").options.length-1;$("scale").disabled=$("scale").options.length===1;renderResults();
}
document.querySelectorAll("[data-bench]").forEach(b=>b.addEventListener("click",()=>selectBenchmark(b.dataset.bench)));$("scale").addEventListener("change",renderResults);selectBenchmark("linear");
(async()=>{
 try{await Promise.all(Object.entries(window.DEMO_PHOTOS).map(async([name,src])=>photos[name]=await loadImage(src)));
 renderMask();renderFeature();}
 catch(error){console.error("Image loading failed",error);$("mask-note").textContent="The sample images could not be loaded. Check that assets/photos.js is included in the repository.";}
})();
